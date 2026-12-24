import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { levantarBase } from '../../scripts/base-local.mjs';
import { haySesion } from '@/lib/sesion';
import { entrar, salir } from './acciones';

const navegador = vi.hoisted(() => ({ ip: '', galletas: new Map<string, string>() }));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-real-ip': navegador.ip }),
  cookies: async () => ({
    get: (n: string) => (navegador.galletas.has(n) ? { value: navegador.galletas.get(n)! } : undefined),
    set: (n: string, v: string) => void navegador.galletas.set(n, v),
    delete: (n: string) => void navegador.galletas.delete(n),
  }),
}));

let base: Awaited<ReturnType<typeof levantarBase>>;
let serie = 0;

beforeEach(async () => {
  base = await levantarBase();
  navegador.ip = '200.10.20.30';
  navegador.galletas.clear();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', base.url);
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'local');
  vi.stubEnv('MW_PEDIDOS_CLAVE', 'Chapa Buena');
  // El freno en memoria dura más que cada prueba: con otro secreto, cada una arranca de cero.
  vi.stubEnv('MW_PEDIDOS_SECRETO', `secreto-${++serie}`);
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await base.cerrar();
});

const probar = (veces: number) => Promise.all(Array.from({ length: veces }, (_, i) => entrar(`mal ${i}`)));

describe('entrar', () => {
  it('con la clave entra, sin importar mayúsculas ni espacios, y al salir se cierra', async () => {
    expect(await entrar('otra')).toEqual({ ok: false });
    expect(await haySesion()).toBe(false);
    expect(await entrar(' chapa buena ')).toEqual({ ok: true });
    expect(await haySesion()).toBe(true);
    await salir();
    expect(await haySesion()).toBe(false);
  });

  it('a las 10 pruebas de la misma conexión hay que esperar, aunque después venga la buena', async () => {
    expect(await probar(10)).toEqual(Array(10).fill({ ok: false }));
    expect(await entrar('Chapa Buena')).toEqual({ ok: false, espera: true });
    expect(await haySesion()).toBe(false);
    expect(JSON.stringify(base.tablas)).not.toContain('200.10.20.30');

    navegador.ip = '200.10.20.31';
    expect(await entrar('Chapa Buena')).toEqual({ ok: true });

    navegador.ip = '200.10.20.30';
    for (const v of base.tablas.mw_wa_vistos) v.at = new Date(Date.now() - 16 * 60_000).toISOString();
    expect(await entrar('Chapa Buena')).toEqual({ ok: true });
  });

  it('las que llegan todas juntas también se cuentan', async () => {
    const r = await probar(100);
    expect(r.filter((x) => !x.espera).length).toBeLessThanOrEqual(10);
    expect(base.tablas.mw_wa_vistos.length).toBeLessThanOrEqual(20);
  });

  it('entrar bien borra las equivocadas de antes', async () => {
    await probar(9);
    expect(await entrar('Chapa Buena')).toEqual({ ok: true });
    expect(base.tablas.mw_wa_vistos).toEqual([]);
  });

  it('si la base no contesta, el taller entra igual y el log no dice qué se probó ni desde dónde', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', async () => {
      throw new Error('se cortó');
    });
    expect(await entrar('Chapa Buena')).toEqual({ ok: true });
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/chapa|200\.10/i);
  });
});

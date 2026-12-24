import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirSesion, cerrarSesion, haySesion } from './sesion';

const galletas = vi.hoisted(() => new Map<string, string>());
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (galletas.has(n) ? { value: galletas.get(n)! } : undefined),
    set: (n: string, v: string) => void galletas.set(n, v),
    delete: (n: string) => void galletas.delete(n),
  }),
}));

const DIA = 86_400_000;
const pasan = (dias: number) => vi.setSystemTime(Date.now() + dias * DIA);

beforeEach(() => {
  galletas.clear();
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-24T12:00:00Z') });
  vi.stubEnv('MW_PEDIDOS_CLAVE', 'chapa');
  vi.stubEnv('MW_PEDIDOS_SECRETO', 'secreto');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('la sesión', () => {
  it('dura un mes aunque alguien siga mandando la cookie', async () => {
    expect(await haySesion()).toBe(false);
    await abrirSesion();
    expect(await haySesion()).toBe(true);
    pasan(29);
    expect(await haySesion()).toBe(true);
    pasan(2);
    expect(galletas.size).toBe(1);
    expect(await haySesion()).toBe(false);
  });

  it('no se puede estirar cambiando el vencimiento', async () => {
    await abrirSesion();
    const [vence, sello] = galletas.get('mw_pedidos')!.split('.');
    galletas.set('mw_pedidos', `${Number(vence) + 365 * DIA}.${sello}`);
    expect(await haySesion()).toBe(false);
    for (const v of ['', '.', `${vence}.`, `.${sello}`, vence, sello, `Infinity.${sello}`, `${vence}.${sello}x`]) {
      galletas.set('mw_pedidos', v);
      expect(await haySesion(), v).toBe(false);
    }
  });

  it('se corta para todos al cambiar la clave o el secreto, y al salir', async () => {
    await abrirSesion();
    vi.stubEnv('MW_PEDIDOS_CLAVE', 'otra');
    expect(await haySesion()).toBe(false);
    vi.stubEnv('MW_PEDIDOS_CLAVE', 'chapa');
    vi.stubEnv('MW_PEDIDOS_SECRETO', 'otro');
    expect(await haySesion()).toBe(false);
    vi.stubEnv('MW_PEDIDOS_SECRETO', 'secreto');
    expect(await haySesion()).toBe(true);
    await cerrarSesion();
    expect(await haySesion()).toBe(false);
  });

  it('al que ya estaba adentro no lo saca, pero la cookie vieja también termina', async () => {
    galletas.set('mw_pedidos', createHmac('sha256', 'secreto').update('chapa').digest('hex'));
    expect(await haySesion()).toBe(true);
    pasan(30);
    expect(await haySesion()).toBe(true);
    pasan(5);
    expect(await haySesion()).toBe(false);
  });
});

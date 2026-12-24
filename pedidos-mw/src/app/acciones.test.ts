import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { levantarBase } from '../../scripts/base-local.mjs';
import { traerPedidos } from '@/lib/base';
import { cambiarEstado, LLEGO, type Pedido } from '@/lib/pedidos';
import { guardar } from './acciones';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/sesion', () => ({ haySesion: async () => true }));

const CHAT = '5491155550101';
const AHORA = '2026-12-23T15:00:00.000Z';
let base: Awaited<ReturnType<typeof levantarBase>>;

beforeEach(async () => {
  base = await levantarBase();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', base.url);
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'local');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await base.cerrar();
});

async function conPedido(extra: object): Promise<Pedido> {
  await base.cerrar();
  base = await levantarBase({ datos: { mw_pedidos: [{ cliente: 'Marcelo Ruiz', telefono: `+${CHAT}`, chat: CHAT, estado: 'por_confirmar', descripcion: '12 ménsulas.', historial: [{ at: AHORA, que: LLEGO.web }], ...extra }] } });
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', base.url);
  return (await traerPedidos()).pedidos[0];
}
const fila = () => base.tablas.mw_pedidos[0];

describe('un pedido que llegó desde la web', () => {
  it('se muestra como de la web y lo sigue siendo después de confirmarlo, sin que "web" viaje a la base', async () => {
    const p = await conPedido({});
    expect(p.origen).toBe('web');
    expect(await guardar(cambiarEstado(p, 'pendiente', AHORA))).toEqual({ ok: true });
    expect(fila()).toMatchObject({ origen: 'manual', estado: 'pendiente', chat: CHAT });
    expect((await traerPedidos()).pedidos[0].origen).toBe('web');
  });

  it('"No es un pedido" lo vacía pero no deja su WhatsApp como personal, y deshacer lo trae entero', async () => {
    const p = await conPedido({});
    expect(await guardar({ ...p, archivado: true })).toEqual({ ok: true });
    expect(base.tablas.mw_wa_chats).toEqual([]);
    expect(fila()).toMatchObject({ archivado: true, descripcion: '', historial: [] });
    expect(await guardar(p)).toEqual({ ok: true });
    expect((await traerPedidos()).pedidos[0]).toMatchObject({ origen: 'web', estado: 'por_confirmar', descripcion: '12 ménsulas.' });
  });

  it('si es de un contacto excluido (sin chat) también se vacía', async () => {
    const p = await conPedido({ chat: null });
    await guardar({ ...p, archivado: true });
    expect(fila()).toMatchObject({ archivado: true, descripcion: '', historial: [] });
  });
});

describe('un pedido que llegó por WhatsApp', () => {
  it('"No es un pedido" deja el chat como personal, y deshacer lo vuelve a escuchar', async () => {
    const p = await conPedido({ origen: 'whatsapp', historial: [{ at: AHORA, que: LLEGO.whatsapp }] });
    expect(p.origen).toBe('whatsapp');
    await guardar({ ...p, archivado: true });
    expect(base.tablas.mw_wa_chats).toMatchObject([{ chat: CHAT, motivo: 'descartado' }]);
    expect(fila()).toMatchObject({ archivado: true, descripcion: '', historial: [] });
    await guardar(p);
    expect(base.tablas.mw_wa_chats).toEqual([]);
    expect(fila()).toMatchObject({ archivado: false, origen: 'whatsapp', descripcion: '12 ménsulas.' });
  });
});

describe('un pedido cargado a mano', () => {
  it('borrarlo no toca nada más', async () => {
    const p = await conPedido({ chat: null, estado: 'pendiente', historial: [{ at: AHORA, que: LLEGO.manual }] });
    expect(p.origen).toBe('manual');
    await guardar({ ...p, archivado: true });
    expect(fila()).toMatchObject({ archivado: true, descripcion: '12 ménsulas.', origen: 'manual' });
  });
});

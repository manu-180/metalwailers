import { afterEach, expect, it, vi } from 'vitest';
import { levantarBase } from '../../scripts/base-local.mjs';
import { traerPedidos } from './base';

vi.mock('server-only', () => ({}));

let base: Awaited<ReturnType<typeof levantarBase>>;
async function con(...filas: object[]) {
  base = await levantarBase({ datos: { mw_pedidos: filas } });
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', base.url);
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'local');
  return (await traerPedidos()).pedidos;
}
afterEach(async () => {
  vi.unstubAllEnvs();
  await base.cerrar();
});

const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();

it('una tanda de consultas falsas no tapa los pedidos en curso', { timeout: 30_000 }, async () => {
  const falsas = Array.from({ length: 450 }, (_, i) => ({ cliente: `Falsa ${i}`, estado: 'por_confirmar', created_at: hace(1 + i / 1000) }));
  const pedidos = await con({ cliente: 'Agro Don Mario', estado: 'en_proceso', created_at: hace(20) }, ...falsas);
  expect(pedidos.filter((p) => p.estado !== 'por_confirmar').map((p) => p.cliente)).toEqual(['Agro Don Mario']);
  expect(pedidos.filter((p) => p.estado === 'por_confirmar')).toHaveLength(100);
  expect(pedidos[0].cliente).toBe('Falsa 0');
});

it('trae los vivos del más nuevo al más viejo, y los entregados de hace poco', async () => {
  const pedidos = await con(
    { cliente: 'Viejo sin terminar', estado: 'frenado', motivo: 'Falta material', created_at: hace(200), updated_at: hace(200) },
    { cliente: 'Nuevo', estado: 'por_confirmar', created_at: hace(1) },
    { cliente: 'Entregado recién', estado: 'entregado', created_at: hace(60), updated_at: hace(2) },
    { cliente: 'Entregado hace mucho', estado: 'entregado', created_at: hace(90), updated_at: hace(80) },
    { cliente: 'Archivado', estado: 'pendiente', archivado: true, created_at: hace(1) },
    { cliente: 'De la semana', estado: 'pendiente', created_at: hace(5) },
  );
  expect(pedidos.map((p) => p.cliente)).toEqual(['Nuevo', 'De la semana', 'Entregado recién', 'Viejo sin terminar']);
});

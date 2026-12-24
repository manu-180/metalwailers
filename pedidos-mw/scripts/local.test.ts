import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, expect, it, vi } from 'vitest';
import { traerPedidos } from '@/lib/base';
import { claveDeTexto } from '@/lib/entrada';
import { desvincularWhatsApp, estadoWhatsApp, vincularWhatsApp } from '@/lib/whatsapp';
import { levantarBase } from './base-local.mjs';
import { datosLocales } from './pedidos-demo.mjs';
import { levantarWhatsApp } from './whatsapp-local.mjs';

vi.mock('server-only', () => ({}));

const prendidos: { cerrar: () => Promise<void> }[] = [];
async function conBase(datos: object) {
  const base = await levantarBase({ datos });
  prendidos.push(base);
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', base.url);
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'local');
  return base;
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(prendidos.splice(0).map((x) => x.cerrar()));
});

it('demo.mjs vuelve a sembrar los mismos, ninguno con chat, y --borrar no toca los de verdad', async () => {
  const base = await conBase({ mw_pedidos: [{ cliente: 'Uno de verdad' }] });
  const demo = (...args: string[]) => promisify(execFile)(process.execPath, [path.join(import.meta.dirname, 'demo.mjs'), ...args], { env: process.env });
  await demo();
  await demo();
  expect(base.tablas.mw_pedidos.filter((f) => f.es_demo)).toHaveLength(19);
  expect(base.tablas.mw_pedidos.filter((f) => f.chat || f.pagos_por_confirmar.length)).toEqual([]);
  await demo('--borrar');
  expect(base.tablas.mw_pedidos.map((f) => f.cliente)).toEqual(['Uno de verdad']);
}, 60_000);

it('en local además hay pedidos de WhatsApp y de la web, y un comprobante por confirmar', async () => {
  const base = await conBase(datosLocales());
  const { pedidos, demo } = await traerPedidos();
  expect(demo).toBe(true);
  expect(pedidos).toHaveLength(24);
  expect(pedidos.filter((p) => p.origen === 'web').map((p) => p.estado)).toEqual(['por_confirmar', 'por_confirmar']);
  expect(pedidos.filter((p) => p.pagosPorConfirmar.length > 0)).toHaveLength(1);
  const conChat = base.tablas.mw_pedidos.filter((f) => f.chat);
  expect(conChat.map((f) => f.origen)).toEqual(['whatsapp', 'whatsapp', 'whatsapp']);
  for (const f of conChat) expect(claveDeTexto(f.telefono)).toBe(f.chat);
  expect(base.tablas.mw_pedidos.every((f) => /5555/.test(f.telefono))).toBe(true);
});

it('el WhatsApp de mentira pasa por los mismos estados que el de verdad', async () => {
  await conBase(datosLocales());
  const wa = await levantarWhatsApp({ demora: 300 });
  prendidos.push(wa);
  vi.stubEnv('MW_WA_URL', wa.url);
  vi.stubEnv('MW_WA_KEY', 'local');
  expect(await estadoWhatsApp()).toMatchObject({ estado: 'conectado', numero: '+5491155550100' });
  await desvincularWhatsApp();
  expect(await estadoWhatsApp()).toMatchObject({ estado: 'sin_vincular' });
  expect(await vincularWhatsApp()).toMatchObject({ estado: 'conectando', codigo: null, qr: expect.stringMatching(/^data:image\/svg\+xml;base64,/) });
  expect(await vincularWhatsApp('5491155550100')).toMatchObject({ estado: 'conectando', codigo: expect.stringMatching(/^[A-Z0-9]{8}$/) });
  await vi.waitFor(async () => expect(await estadoWhatsApp()).toMatchObject({ estado: 'conectado' }), 3000);
});

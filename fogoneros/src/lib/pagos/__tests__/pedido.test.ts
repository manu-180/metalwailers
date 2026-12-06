import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearDoble, type Doble } from '@/lib/bot/__tests__/doble-supabase';

const h = vi.hoisted(() => ({ doble: null as unknown, enviarAviso: vi.fn() }));
let d: Doble;

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => h.doble }));
vi.mock('@/lib/evolution', () => ({ enviarAviso: h.enviarAviso, detalleError: (e: unknown) => ({ nombre: String(e) }) }));

import { firmaValida, pedidoPagado, registrarPago, telefonoDeWhatsApp } from '../pedido';

beforeEach(() => {
  d = crearDoble();
  h.doble = d;
  h.enviarAviso.mockReset().mockResolvedValue(undefined);
  vi.stubEnv('AVISOS_LEADS_A', '5491134272488');
  vi.stubEnv('AVISOS_VENTAS_A', '');
});

describe('firmaValida', () => {
  const cuerpo = '{"id":6964}';
  const firma = createHmac('sha256', 'secreto').update(cuerpo).digest('base64');

  it('acepta la firma de WooCommerce', () => expect(firmaValida(cuerpo, firma, 'secreto')).toBe(true));
  it('rechaza otra firma, sin firma o sin secreto', () => {
    expect(firmaValida(cuerpo, firma, 'otro')).toBe(false);
    expect(firmaValida(cuerpo, null, 'secreto')).toBe(false);
    expect(firmaValida(cuerpo, firma, undefined)).toBe(false);
  });
});

describe('telefonoDeWhatsApp', () => {
  it.each([
    ['+5491134230847', '5491134230847'],
    ['54 11 3423-0847', '5491134230847'],
    ['011 15 3423-0847', '5491134230847'],
    ['1134230847', '5491134230847'],
    ['0221 15 456-7890', '5492214567890'],
  ])('%s → %s', (crudo, esperado) => expect(telefonoDeWhatsApp(crudo)).toBe(esperado));

  it('lo que no es un celular argentino queda afuera', () => {
    expect(telefonoDeWhatsApp('123')).toBeNull();
    expect(telefonoDeWhatsApp(null)).toBeNull();
  });
});

describe('pedidoPagado', () => {
  const base = { id: 6964, payment_method: 'woo-mercado-pago-basic', status: 'processing', date_paid: '2026-12-06T01:10:00', total: '622800.00', billing: { phone: '+5491134230847' } };

  it('un pedido acreditado es una venta', () => {
    expect(pedidoPagado(base)).toEqual({ id: 6964, total: 622800, telefono: '5491134230847', chatId: null });
  });
  it('lee el id de la charla que ponemos al armar el link', () => {
    const id = '7a7106c3-ee7e-48a8-bd8d-f942f93450c7';
    expect(pedidoPagado({ ...base, meta_data: [{ key: 'fg_chat_id', value: id }] })?.chatId).toBe(id);
    expect(pedidoPagado({ ...base, meta_data: [{ key: 'fg_chat_id', value: 'x' }] })?.chatId).toBeNull();
  });
  it('un pago que no es de Mercado Pago lo marca Claudia', () => {
    expect(pedidoPagado({ ...base, payment_method: 'bacs' })).toBeNull();
  });
  it('pendiente, cancelado o sin fecha de pago no', () => {
    expect(pedidoPagado({ ...base, status: 'pending' })).toBeNull();
    expect(pedidoPagado({ ...base, status: 'cancelled' })).toBeNull();
    expect(pedidoPagado({ ...base, date_paid: null })).toBeNull();
  });
});

describe('registrarPago', () => {
  const pedido = { id: 6964, total: 622800, telefono: '5491134230847', chatId: null };

  it('con el id de la charla no depende del teléfono que escribió el comprador', async () => {
    const otro = d.chat({ telefono: '5491134230847', venta_at: null });
    const renzo = d.chat({ telefono: '5491100000000', venta_at: null });
    expect(await registrarPago({ ...pedido, chatId: renzo.id as string })).toBe('vendido');
    expect(d.tablas.fg_chats.find((f) => f.id === otro.id)!.venta_at).toBeNull();
  });

  it('marca Vendido con el monto y avisa una sola vez', async () => {
    const chat = d.chat({ telefono: '5491134230847', venta_at: null });
    expect(await registrarPago(pedido)).toBe('vendido');
    expect(await registrarPago(pedido)).toBe('ya_vendido');
    const fila = d.tablas.fg_chats.find((f) => f.id === chat.id)!;
    expect(fila.etiqueta).toBe('vendido');
    expect(fila.venta_monto).toBe(622800);
    expect(fila.venta_por).toBe('Mercado Pago (pedido 6964)');
    expect(h.enviarAviso).toHaveBeenCalledTimes(1);
  });

  it('si ya la habían marcado a mano no la pisa', async () => {
    d.chat({ telefono: '5491134230847', venta_at: '2026-12-05T20:00:00Z', venta_monto: 600000, venta_por: 'Claudia' });
    expect(await registrarPago(pedido)).toBe('ya_vendido');
    expect(d.tablas.fg_chats[0].venta_por).toBe('Claudia');
  });

  it('sin charla con ese teléfono no toca nada', async () => {
    d.chat({ telefono: '5491100000000', venta_at: null });
    expect(await registrarPago(pedido)).toBe('sin_chat');
    expect(h.enviarAviso).not.toHaveBeenCalled();
  });
});

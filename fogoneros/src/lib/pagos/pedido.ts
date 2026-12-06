import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { avisarVenta } from '@/lib/bot/ventas';

export type PedidoPagado = { id: number; total: number; telefono: string | null; chatId: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// WooCommerce firma el cuerpo crudo con HMAC-SHA256 en base64 (X-WC-Webhook-Signature).
export function firmaValida(cuerpo: string, firma: string | null, secreto: string | undefined): boolean {
  if (!secreto || !firma) return false;
  const esperada = Buffer.from(createHmac('sha256', secreto).update(cuerpo, 'utf8').digest('base64'));
  const recibida = Buffer.from(firma);
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

// Mercado Pago pasa el pedido a "processing" y pone date_paid cuando acredita. Un pedido
// pendiente, cancelado o reembolsado no es una venta, y uno de transferencia lo marca Claudia.
// fg_chat_id lo ponemos nosotros al armar el link: manda sobre el teléfono, que en la web
// lo escribe el comprador.
export function pedidoPagado(json: unknown): PedidoPagado | null {
  if (!json || typeof json !== 'object') return null;
  const p = json as {
    id?: unknown;
    status?: unknown;
    date_paid?: unknown;
    total?: unknown;
    payment_method?: unknown;
    billing?: { phone?: unknown };
    meta_data?: { key?: unknown; value?: unknown }[];
  };
  if (typeof p.id !== 'number') return null;
  if (typeof p.payment_method !== 'string' || !p.payment_method.startsWith('woo-mercado-pago')) return null;
  const meta = Array.isArray(p.meta_data) ? p.meta_data.find((m) => m?.key === 'fg_chat_id')?.value : null;
  if (p.status !== 'processing' && p.status !== 'completed') return null;
  if (!p.date_paid) return null;
  const total = Number(p.total);
  return {
    id: p.id,
    total: Number.isFinite(total) && total > 0 ? total : 0,
    telefono: telefonoDeWhatsApp(typeof p.billing?.phone === 'string' ? p.billing.phone : null),
    chatId: typeof meta === 'string' && UUID.test(meta) ? meta : null,
  };
}

// fg_chats.telefono guarda el número como lo manda WhatsApp: 549 + característica + número.
// En la web la gente lo escribe de mil formas: con +54, sin el 9, con 0 adelante o con el 15.
export function telefonoDeWhatsApp(crudo: string | null): string | null {
  if (!crudo) return null;
  let d = crudo.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('54')) d = d.slice(2);
  if (d.startsWith('9')) d = d.slice(1);
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 12) {
    // El 15 va después de la característica, que tiene 2, 3 o 4 cifras.
    const corte = [2, 3, 4].find((i) => d.slice(i, i + 2) === '15');
    if (corte !== undefined) d = d.slice(0, corte) + d.slice(corte + 2);
  }
  return d.length === 10 ? `549${d}` : null;
}

export type ResultadoPago = 'vendido' | 'ya_vendido' | 'sin_chat';

export async function registrarPago(pedido: PedidoPagado): Promise<ResultadoPago> {
  if (!pedido.chatId && !pedido.telefono) return 'sin_chat';
  const db = supabaseAdmin();
  const busqueda = db.from('fg_chats').select('id');
  const { data: chats, error: errorLee } = await (pedido.chatId
    ? busqueda.eq('id', pedido.chatId)
    : busqueda.eq('telefono', pedido.telefono)
  ).limit(1);
  if (errorLee) throw new Error(`No pude buscar el chat del pedido: ${errorLee.code}`);
  const chatId = (chats?.[0] as { id: string } | undefined)?.id;
  if (!chatId) return 'sin_chat';

  const { data: nueva, error } = await db
    .from('fg_chats')
    .update({
      venta_at: new Date().toISOString(),
      venta_monto: pedido.total || null,
      venta_por: `Mercado Pago (pedido ${pedido.id})`,
      venta_aviso_at: null,
      etiqueta: 'vendido',
      seguimientos: 0,
    })
    .eq('id', chatId)
    .is('venta_at', null)
    .select('id');
  if (error) throw new Error(`No pude anotar la venta del pedido: ${error.code}`);
  if (!nueva?.length) return 'ya_vendido';

  await avisarVenta(chatId);
  return 'vendido';
}

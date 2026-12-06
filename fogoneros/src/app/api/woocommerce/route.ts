import { detalleError } from '@/lib/evolution';
import { firmaValida, pedidoPagado, registrarPago } from '@/lib/pagos/pedido';

// Webhook "Pedido actualizado" de fogonerosmw.com.ar: cuando Mercado Pago acredita un pedido,
// la charla de ese teléfono queda Vendido y sale el aviso de venta.
export async function POST(request: Request) {
  const cuerpo = await request.text();
  // Al crear el webhook WooCommerce manda un ping sin firma ("webhook_id=N"): tiene que dar 200
  // o no lo activa.
  if (!request.headers.get('x-wc-webhook-signature') && /^webhook_id=\d+$/.test(cuerpo.trim())) {
    return Response.json({ ok: true });
  }
  if (!firmaValida(cuerpo, request.headers.get('x-wc-webhook-signature'), process.env.WC_WEBHOOK_SECRET)) {
    return Response.json({ error: 'no autorizado' }, { status: 401 });
  }

  let json: unknown = null;
  try {
    json = JSON.parse(cuerpo);
  } catch {
    return Response.json({ error: 'cuerpo inválido' }, { status: 400 });
  }
  const pedido = pedidoPagado(json);
  if (!pedido) return Response.json({ ok: true, ignorado: true });

  try {
    const resultado = await registrarPago(pedido);
    if (resultado === 'sin_chat') console.error('[woocommerce] pedido pagado sin charla', { pedido: pedido.id });
    return Response.json({ ok: true, resultado });
  } catch (error) {
    // Un 5xx hace que WooCommerce reintente, y anotar la venta es idempotente por venta_at.
    console.error('[woocommerce] no pude anotar el pago', { pedido: pedido.id, ...detalleError(error) });
    return Response.json({ error: 'reintentar' }, { status: 500 });
  }
}

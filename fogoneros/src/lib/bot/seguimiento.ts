import 'server-only';
import { pedirRespuesta } from '@/lib/anthropic';
import type { Chat } from '@/lib/tipos';
import { armarPedidoSeguimiento, leerDecision, pideQueNoInsistan, type Decision } from './seguimiento-pedido';
import { cargarConversacion } from './turno';

export async function decidirSeguimiento(chat: Chat, n: number): Promise<Decision | null> {
  const { mensajes, contexto, notas } = await cargarConversacion(chat.id);
  const motivo = pideQueNoInsistan(mensajes);
  if (motivo) return { accion: 'no_insistir', motivo };
  const pedido = armarPedidoSeguimiento({ n, mensajes, contexto, notas, enviados: chat.productos_enviados ?? [], ahora: new Date() });
  if (!pedido) return null;
  return leerDecision(await pedirRespuesta(pedido));
}

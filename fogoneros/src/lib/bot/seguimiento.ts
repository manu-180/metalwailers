import 'server-only';
import type Anthropic from '@anthropic-ai/sdk';
import { pedirRespuesta } from '@/lib/anthropic';
import type { Chat } from '@/lib/tipos';
import type { Producto } from './catalogo';
import { armarHistorial } from './historial';
import { armarSystem, bloqueTurno, herramientas, soloFotos } from './prompt';
import { interpretarRespuesta } from './respuesta';
import { conTextoSiFalta } from './completar';
import { cargarCatalogoSinRomper, cargarConversacion } from './turno';

export type SeguimientoEscrito = { partes: string[]; producto: Producto | null } | 'silencio';

// El historial termina en un mensaje nuestro y la API pide que el último sea del usuario:
// la nota entre corchetes es la que el prompt reconoce como anotación del sistema.
function conNotaDeSeguimiento(historial: Anthropic.Beta.BetaMessageParam[], n: number): Anthropic.Beta.BetaMessageParam[] {
  const nota = `[Seguimiento ${n + 1}: la persona no contestó. Escribile vos para retomar la venta.]`;
  return [...historial, { role: 'user', content: [{ type: 'text', text: nota }] }];
}

// Devuelve null si no se pudo escribir: quien llama manda el texto fijo de siempre.
export async function escribirSeguimiento(chat: Chat, n: number): Promise<SeguimientoEscrito | null> {
  const { mensajes, contexto, notas } = await cargarConversacion(chat.id);
  // Sin atendidoHasta: en el orden real. Con null pondría todo lo del cliente al final.
  const historial = armarHistorial(mensajes);
  if (historial.length === 0 || historial.at(-1)?.role !== 'assistant') return null;

  const catalogo = await cargarCatalogoSinRomper(chat.id);
  const enviados = chat.productos_enviados ?? [];
  const disponibles = catalogo.filter((p) => !enviados.includes(p.clave));

  const pedido = {
    system: [
      ...armarSystem(contexto, notas),
      bloqueTurno({
        ahora: new Date(),
        primerContacto: false,
        saludo: null,
        audioMandado: false,
        productosEnviados: enviados.map((c) => catalogo.find((p) => p.clave === c)?.nombre ?? c),
        seguimiento: n,
      }),
    ],
    messages: conNotaDeSeguimiento(historial, n),
    tools: soloFotos(herramientas(disponibles)),
  };
  const respuesta = await pedirRespuesta(pedido);
  const { partes, productos, pasarMotivo, perdidoMotivo, fallo } = await conTextoSiFalta(pedido, respuesta, interpretarRespuesta(respuesta));
  if (perdidoMotivo) return 'silencio';
  if (fallo || pasarMotivo) return null;
  const producto = productos.map((c) => disponibles.find((p) => p.clave === c)).find(Boolean) ?? null;
  if (partes.length === 0) return producto ? null : 'silencio';
  return { partes: partes.slice(0, 2), producto };
}

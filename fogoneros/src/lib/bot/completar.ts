import 'server-only';
import type Anthropic from '@anthropic-ai/sdk';
import { pedirRespuesta } from '@/lib/anthropic';
import { interpretarRespuesta, type RespuestaInterpretada } from './respuesta';

type Pedido = Parameters<typeof pedirRespuesta>[0];
type Respuesta = Awaited<ReturnType<typeof pedirRespuesta>>;

const AVISO_HERRAMIENTA = 'Listo: lo que pediste sale después de tu mensaje. Ahora escribí el mensaje para la persona, sin volver a llamar herramientas.';

// Haiku a veces llama a mandar_fotos sin escribir nada y la persona recibiría fotos mudas.
// Se le devuelve el resultado de la herramienta y se queda con el texto de esa segunda vuelta;
// las herramientas de la primera siguen valiendo.
export async function conTextoSiFalta(pedido: Pedido, respuesta: Respuesta, leida: RespuestaInterpretada): Promise<RespuestaInterpretada> {
  if (leida.fallo || leida.partes.length > 0 || (leida.productos.length === 0 && !leida.cuotasProducto)) return leida;
  const llamadas = respuesta.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
  if (llamadas.length === 0) return leida;

  try {
    const segunda = await pedirRespuesta({
      ...pedido,
      messages: [
        ...pedido.messages,
        { role: 'assistant', content: respuesta.content as Anthropic.Beta.BetaContentBlockParam[] },
        { role: 'user', content: llamadas.map((l) => ({ type: 'tool_result' as const, tool_use_id: l.id, content: AVISO_HERRAMIENTA })) },
      ],
    });
    const texto = interpretarRespuesta({ stop_reason: segunda.stop_reason, content: segunda.content.filter((b) => b.type === 'text') });
    return texto.fallo ? leida : { ...leida, partes: texto.partes };
  } catch {
    return leida;
  }
}

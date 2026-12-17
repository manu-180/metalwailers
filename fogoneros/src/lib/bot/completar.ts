// Lo comparten el turno y los scripts/eval-*.mts: sin server-only, el modelo llega por parámetro.
import type Anthropic from '@anthropic-ai/sdk';
import { enHorarioDeClaudia } from './horario';
import { soloPideInfo, soloSaludaOPideInfo } from './pide-info';
import { fraseDePase, PREGUNTA_DE_BIENVENIDA, PREGUNTA_SIN_FLYERS } from './prompt';
import { sinPrometerYa } from './pulir';
import { interpretarRespuesta, type RespuestaInterpretada } from './respuesta';

export type Pedido = {
  system: Anthropic.Beta.BetaTextBlockParam[];
  messages: Anthropic.Beta.BetaMessageParam[];
  tools: Anthropic.Beta.BetaTool[];
};
type Respuesta = { stop_reason: string | null; content: Anthropic.Beta.BetaContentBlock[] };
export type Pedir = (pedido: Pedido) => Promise<Respuesta>;

export type Situacion = {
  ahora: Date;
  primerContacto: boolean;
  flyersMandados: boolean;
  // Lo que escribió la persona y todavía no se atendió; null si mandó algo que no es texto.
  escrito: string[] | null;
};

const AVISO_HERRAMIENTA = 'Listo: lo que pediste sale después de tu mensaje. Ahora escribí el mensaje para la persona, sin volver a llamar herramientas.';
const AVISO_PASE_SIN_TEXTO =
  'Listo: tu compañera ya tiene la charla. Ahora escribí el mensaje para la persona, sin volver a llamar herramientas: si algo de lo que preguntó está en el CONTEXTO, contestalo, y cerrá con la frase de pase de ESTE TURNO. Si no preguntó nada, respondé cálido y corto a lo que dijo.';
const AVISO_PASE_DE_MAS =
  'No la pasé: la persona sólo pidió información y eso está en el CONTEXTO. Contestale vos ahora con los precios y medidas del CONTEXTO y cerrá con una pregunta para ayudarla a elegir.';

async function otraVuelta(pedir: Pedir, pedido: Pedido, respuesta: Respuesta, aviso: string): Promise<Respuesta | null> {
  const llamadas = respuesta.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
  if (llamadas.length === 0) return null;
  try {
    return await pedir({
      ...pedido,
      messages: [
        ...pedido.messages,
        { role: 'assistant', content: respuesta.content as Anthropic.Beta.BetaContentBlockParam[] },
        { role: 'user', content: llamadas.map((l) => ({ type: 'tool_result' as const, tool_use_id: l.id, content: aviso })) },
      ],
    });
  } catch {
    return null;
  }
}

const pideMedidaOZona = (parte: string) => /persona|medida|zona/i.test(parte) && /\?|contame|decime/i.test(parte);

// En el primer contacto, quien sólo saluda o pide info nunca pasa a Claudia ni queda sin la
// pregunta de bienvenida. Haiku a veces llama a pasar_a_claudia sin escribir nada y el cliente
// recibía "Eso te lo confirma Claudia" sin haber preguntado nada (16/12, escribió "Info").
function cerrarBienvenida(leida: RespuestaInterpretada, flyersMandados: boolean): RespuestaInterpretada {
  const pregunta = flyersMandados ? PREGUNTA_DE_BIENVENIDA : PREGUNTA_SIN_FLYERS;
  if (leida.pasarMotivo || leida.fallo || leida.partes.length === 0) return { ...leida, partes: [pregunta], pasarMotivo: null, fallo: null };
  return leida.partes.some(pideMedidaOZona) ? leida : { ...leida, partes: [...leida.partes, pregunta] };
}

export async function completarRespuesta(pedir: Pedir, pedido: Pedido, respuesta: Respuesta, situacion: Situacion): Promise<RespuestaInterpretada> {
  const { escrito, primerContacto, flyersMandados, ahora } = situacion;
  let leida = interpretarRespuesta(respuesta);

  if (primerContacto && escrito && soloSaludaOPideInfo(escrito)) return cerrarBienvenida(leida, flyersMandados);
  if (leida.fallo) return leida;

  let yaInsistio = false;
  if (leida.pasarMotivo && escrito && soloPideInfo(escrito)) {
    const segunda = await otraVuelta(pedir, pedido, respuesta, AVISO_PASE_DE_MAS);
    const releida = segunda && interpretarRespuesta(segunda);
    if (releida && !releida.fallo && (releida.partes.length > 0 || releida.pasarMotivo)) {
      leida = releida;
      yaInsistio = true;
    }
  }

  // Con una herramienta y sin texto, la persona recibiría fotos mudas o una frase fija que no
  // tiene que ver con lo que dijo: se le pide el mensaje en otra vuelta. Las herramientas de
  // la primera siguen valiendo.
  const usoHerramienta = leida.productos.length > 0 || leida.cuotasProducto || leida.pasarMotivo;
  if (leida.partes.length === 0 && usoHerramienta && !yaInsistio) {
    const segunda = await otraVuelta(pedir, pedido, respuesta, leida.pasarMotivo ? AVISO_PASE_SIN_TEXTO : AVISO_HERRAMIENTA);
    const texto = segunda && interpretarRespuesta({ stop_reason: segunda.stop_reason, content: segunda.content.filter((b) => b.type === 'text') });
    if (texto && !texto.fallo) leida = { ...leida, partes: texto.partes };
  }

  if (!leida.pasarMotivo) return leida;
  const partes = leida.partes.length > 0 ? leida.partes : [fraseDePase(ahora)];
  return { ...leida, partes: enHorarioDeClaudia(ahora) ? partes : partes.map(sinPrometerYa) };
}

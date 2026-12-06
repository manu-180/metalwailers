import { esSilencio, limpiarSalida } from './salida';

type BloqueRespuesta = { type: string; text?: string; name?: string; input?: unknown };

export type RespuestaModelo = {
  stop_reason: string | null;
  content: BloqueRespuesta[];
};

export type RespuestaInterpretada = {
  partes: string[];
  pasarMotivo: string | null;
  productos: string[];
  cuotasProducto: string | null;
  perdidoMotivo: string | null;
  fallo: 'rechazo' | 'cortada' | null;
};

type ParaPerder = { atencion: boolean; bot_activo: boolean; etiqueta: string | null; interes: string | null };

// Marcar perdido es una conclusión cara de deshacer a ojo: si Claudia ya tiene la charla, o hubo
// presupuesto, coordinación o interés, un "no" suelto del cliente es de una pregunta, no de la compra.
export function puedeMarcarPerdido(chat: ParaPerder): boolean {
  if (chat.atencion || !chat.bot_activo) return false;
  if (chat.interes) return false;
  return !chat.etiqueta || chat.etiqueta === 'interesado' || chat.etiqueta === 'no_responde';
}

const MOTIVO_POR_DEFECTO = 'El asistente pidió que siga Claudia';
const MOTIVO_PERDIDO = 'Dijo que no le interesa';
const MOTIVO_TEXTO_INVALIDO = 'El asistente escribió algo que no se podía mandar';

function motivoDe(input: unknown, porDefecto = MOTIVO_POR_DEFECTO): string {
  const motivo = (input as { motivo?: unknown } | null)?.motivo;
  const limpio = typeof motivo === 'string' ? motivo.trim().slice(0, 300) : '';
  return limpio || porDefecto;
}

const MAX_PRODUCTOS_POR_TURNO = 2;

function productosDe(content: BloqueRespuesta[]): string[] {
  const claves = content
    .filter((b) => b.type === 'tool_use' && b.name === 'mandar_fotos')
    .map((b) => (b.input as { producto?: unknown } | null)?.producto)
    .filter((c): c is string => typeof c === 'string' && /^[a-z0-9-]{2,40}$/.test(c));
  return [...new Set(claves)].slice(0, MAX_PRODUCTOS_POR_TURNO);
}

function cuotasDe(content: BloqueRespuesta[]): string | null {
  const clave = content
    .filter((b) => b.type === 'tool_use' && b.name === 'links_de_cuotas')
    .map((b) => (b.input as { producto?: unknown } | null)?.producto)
    .find((c): c is string => typeof c === 'string' && /^[a-z0-9-]{2,40}$/.test(c));
  return clave ?? null;
}

export function interpretarRespuesta(respuesta: RespuestaModelo): RespuestaInterpretada {
  if (respuesta.stop_reason === 'refusal') return { partes: [], pasarMotivo: null, productos: [], cuotasProducto: null, perdidoMotivo: null, fallo: 'rechazo' };
  if (respuesta.stop_reason === 'max_tokens' || respuesta.stop_reason === 'model_context_window_exceeded') {
    return { partes: [], pasarMotivo: null, productos: [], cuotasProducto: null, perdidoMotivo: null, fallo: 'cortada' };
  }

  const texto = respuesta.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('\n\n');
  const pasar = respuesta.content.find((b) => b.type === 'tool_use' && b.name === 'pasar_a_claudia');

  const productos = productosDe(respuesta.content);
  const perdido = respuesta.content.find((b) => b.type === 'tool_use' && b.name === 'marcar_perdido');
  const perdidoMotivo = perdido ? motivoDe(perdido.input, MOTIVO_PERDIDO) : null;

  const cuotasProducto = cuotasDe(respuesta.content);
  const partes = limpiarSalida(texto);
  if (pasar) return { partes, pasarMotivo: motivoDe(pasar.input), productos, cuotasProducto, perdidoMotivo, fallo: null };
  // Texto que el filtro dejó en nada no es silencio: la persona quedaría sin respuesta sin que nadie se entere.
  const invalido = partes.length === 0 && productos.length === 0 && !cuotasProducto && texto.trim() !== '' && !esSilencio(texto);
  return { partes, pasarMotivo: invalido ? MOTIVO_TEXTO_INVALIDO : null, productos, cuotasProducto, perdidoMotivo, fallo: null };
}

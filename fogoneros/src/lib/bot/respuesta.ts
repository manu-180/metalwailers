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
  fallo: 'rechazo' | 'cortada' | null;
};

const MOTIVO_POR_DEFECTO = 'El asistente pidió que siga Claudia';
const MOTIVO_TEXTO_INVALIDO = 'El asistente escribió algo que no se podía mandar';

function motivoDe(input: unknown): string {
  const motivo = (input as { motivo?: unknown } | null)?.motivo;
  const limpio = typeof motivo === 'string' ? motivo.trim().slice(0, 300) : '';
  return limpio || MOTIVO_POR_DEFECTO;
}

const MAX_PRODUCTOS_POR_TURNO = 2;

function productosDe(content: BloqueRespuesta[]): string[] {
  const claves = content
    .filter((b) => b.type === 'tool_use' && b.name === 'mandar_fotos')
    .map((b) => (b.input as { producto?: unknown } | null)?.producto)
    .filter((c): c is string => typeof c === 'string' && /^[a-z0-9-]{2,40}$/.test(c));
  return [...new Set(claves)].slice(0, MAX_PRODUCTOS_POR_TURNO);
}

export function interpretarRespuesta(respuesta: RespuestaModelo): RespuestaInterpretada {
  if (respuesta.stop_reason === 'refusal') return { partes: [], pasarMotivo: null, productos: [], fallo: 'rechazo' };
  if (respuesta.stop_reason === 'max_tokens' || respuesta.stop_reason === 'model_context_window_exceeded') {
    return { partes: [], pasarMotivo: null, productos: [], fallo: 'cortada' };
  }

  const texto = respuesta.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('\n\n');
  const pasar = respuesta.content.find((b) => b.type === 'tool_use' && b.name === 'pasar_a_claudia');

  const productos = productosDe(respuesta.content);

  const partes = limpiarSalida(texto);
  if (pasar) return { partes, pasarMotivo: motivoDe(pasar.input), productos, fallo: null };
  // Texto que el filtro dejó en nada no es silencio: la persona quedaría sin respuesta sin que nadie se entere.
  const perdido = partes.length === 0 && productos.length === 0 && texto.trim() !== '' && !esSilencio(texto);
  return { partes, pasarMotivo: perdido ? MOTIVO_TEXTO_INVALIDO : null, productos, fallo: null };
}

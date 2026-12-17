// Lo comparten el cron y scripts/eval-seguimiento.mts: sin server-only ni imports de Next.
import type Anthropic from '@anthropic-ai/sdk';
import type { EntradaContexto, Mensaje, Nota } from '../tipos';
import { armarHistorial } from './historial';
import { armarSystem, bloqueTurno } from './prompt';
import { limpiarSalida } from './salida';

export { pideQueNoInsistan } from './no-insistir';

export const MAX_SEGUIMIENTOS = 3;
export const HERRAMIENTA_SEGUIMIENTO = 'decidir_seguimiento';
// Haiku escribía todos parecidos y copiaba horarios viejos de la charla (08/12).
const MODELO_SEGUIMIENTO = 'claude-sonnet-5-5';

const PIEZAS = {
  cuotas: 'las cuotas fijas del producto que está mirando (requiere producto)',
  fuego: 'foto de un asado real con el fogonero prendido, para que se imagine usándolo',
  durar: 'por qué dura: chapa 3,2 mm, pintura 650°, parrilla de barrote 8 mm, 3 años de garantía',
  showroom: 'el showroom de Benavídez (horario en el CONTEXTO)',
  envio: 'cómo le llega: envío propio cerca de Benavídez y Andreani a todo el país',
} as const;
type Pieza = keyof typeof PIEZAS;

// La parrilla móvil y los accesorios no tienen pieza de cuotas.
export const CON_CUOTAS = [
  'clasico-60', 'clasico-80', 'clasico-100', 'clasico-120', 'full-60', 'full-80', 'full-100', 'full-120',
  'ranchada-80', 'campero-100', 'carreton-100',
];

export type Decision =
  | { accion: 'enviar'; mensaje: string; clave: string; path: string }
  | { accion: 'no_quiere'; motivo: string }
  | { accion: 'no_insistir'; motivo: string }
  | { accion: 'ahora_no'; motivo: string };

const clavePieza = (pieza: Pieza, producto: string) => (pieza === 'cuotas' ? `seg-cuotas-${producto}` : `seg-${pieza}`);

const ANGULOS = [
  'Primer mensaje: retomá lo que estaba mirando y sumale algo para que se lo imagine en su casa (suele ir fuego).',
  'Segundo mensaje: resolvé la duda o el freno que se lee en la charla (precio: cuotas; calidad: durar; distancia: envio; verlo: showroom).',
  'Tercer mensaje y último: una o dos líneas cortas y cálidas, sin pregunta y sin vender: que cuando quiera lo retoma por acá y que no le escribís más para no molestar (no digas "más seguido": suena a que le vas a seguir escribiendo).',
];

function bloqueSeguimiento(n: number, libres: Pieza[]): string {
  return `# SEGUIMIENTO ${n + 1} de ${MAX_SEGUIMIENTOS}
La persona no contestó. En este turno no conversás: decidís si le escribís hoy y qué, llamando siempre a ${HERRAMIENTA_SEGUIMIENTO}: sin esa llamada no sale nada.

accion:
- no_insistir: dijo que avisa ella, que lo piensa, que lo consulta o que espera algo suyo (cobrar, mudarse), o se quejó de que le escribimos mucho. No se le escribe más hasta que escriba ella.
- no_quiere: dijo en sus palabras que no quiere comprar, que no le interesa, que ya compró en otro lado o que no le escriban. Sólo si fue claro y lo dijo la persona, no nosotros. "Es caro", "más adelante" o el silencio NO son no_quiere.
- ahora_no: hoy no corresponde (quedó en escribir en una fecha que no llegó, ya compró con nosotros, está coordinando o esperando una respuesta nuestra, o no es un cliente: proveedor, conocido o equipo).
- enviar: en todos los demás casos.

Si es enviar, escribí mensaje y elegí pieza. El mensaje va como pie de la imagen:
- Que se note que leíste la charla: nombrá la medida o el modelo que miraba, para cuántos es, su zona o lo que preguntó. Si no contó nada, no inventes: hablá de lo que sí vio.
- De dos a tres líneas, con la voz de Santi: cálido, seguro y con UN solo dato que le sirva, no la lista de características. El material (chapa, barrote) sólo si su duda es la calidad.
- Los horarios, precios y direcciones salen del CONTEXTO de hoy, aunque en la charla se haya dicho otra cosa.
- El nombre sólo si es claramente un nombre de pila; un apellido o un usuario no se usa.
- La imagen tiene que acompañar lo que decís. Hablale a la persona de lo suyo, no le repitas un texto de envíos o de medidas que serviría para cualquiera.
- Que la oración se entienda sola y suene hablada. Sumá algo nuevo, no repitas mensajes anteriores ni aperturas anteriores.
- Cada seguimiento con información distinta. Lo que ya le ofrecimos (cuotas, envío, showroom, fotos de asados) y no contestó no se vuelve a ofrecer, y no le preguntes por algo que no le interesó: así se siente perseguido.
- Prohibido: "te quedó alguna duda", "te escribo para", "cómo va? te escribo por los fogoneros", "quedó pendiente", "te quedó dando vueltas", "te quedó buenísimo", "mirá cómo se ve", reclamar que no contestó, urgencias, descuentos o cualquier dato que no esté en el CONTEXTO.
- Pasaron días desde el último mensaje: no hables como si la charla hubiera sido ayer ni digas qué día fue.
- Salvo el tercero, cerrá con una sola pregunta concreta que se conteste en dos palabras.
- ${ANGULOS[Math.min(n, ANGULOS.length - 1)]} Es una guía: manda lo que pide la charla.

Piezas disponibles hoy:
${libres.map((p) => `- ${p}: ${PIEZAS[p]}`).join('\n')}
En producto poné la clave del producto que le interesa, o ninguno. cuotas sólo si ese producto está claro.`;
}

function herramienta(libres: Pieza[]): Anthropic.Beta.BetaTool {
  return {
    name: HERRAMIENTA_SEGUIMIENTO,
    description: 'Decide si hoy se le escribe a la persona y con qué mensaje e imagen.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        accion: { type: 'string', enum: ['enviar', 'no_insistir', 'no_quiere', 'ahora_no'] },
        motivo: { type: 'string', description: 'Una línea: en qué parte de la charla se basa la decisión.' },
        mensaje: { type: 'string', description: 'El mensaje para la persona. Vacío si no es enviar.' },
        pieza: { type: 'string', enum: libres },
        producto: { type: 'string', enum: [...CON_CUOTAS, 'ninguno'] },
      },
      required: ['accion', 'motivo', 'mensaje', 'pieza', 'producto'],
      additionalProperties: false,
    },
  };
}

export type DatosSeguimiento = {
  n: number;
  mensajes: Mensaje[];
  contexto: Pick<EntradaContexto, 'titulo' | 'contenido'>[];
  notas: Pick<Nota, 'por_que' | 'como'>[];
  enviados: string[];
  ahora: Date;
};

// null si no hay charla nuestra que retomar.
export function armarPedidoSeguimiento({ n, mensajes, contexto, notas, enviados, ahora }: DatosSeguimiento) {
  // Sin atendidoHasta: en el orden real. Con null pondría todo lo del cliente al final.
  const historial = armarHistorial(mensajes);
  if (historial.length === 0 || historial.at(-1)?.role !== 'assistant') return null;

  const todas = Object.keys(PIEZAS) as Pieza[];
  const nuevas = todas.filter((p) => p === 'cuotas' ? !enviados.some((c) => c.startsWith('seg-cuotas-')) : !enviados.includes(`seg-${p}`));
  const libres = nuevas.length ? nuevas : todas;
  // El historial termina en un mensaje nuestro y la API pide que el último sea del usuario.
  const dias = Math.floor((ahora.getTime() - Date.parse(mensajes.at(-1)!.creado)) / 86_400_000);
  const nota = `[Seguimiento ${n + 1}: la persona no contestó.${dias > 0 ? ` El último mensaje fue hace ${dias} ${dias === 1 ? 'día' : 'días'}.` : ''}]`;
  return {
    system: [
      ...armarSystem(contexto, notas),
      bloqueTurno({ ahora, primerContacto: false, saludo: null, audioMandado: false }),
      { type: 'text' as const, text: bloqueSeguimiento(n, libres) },
    ],
    messages: [...historial, { role: 'user' as const, content: [{ type: 'text' as const, text: nota }] }],
    tools: [herramienta(libres)],
    // Sonnet no admite herramienta forzada: la obliga el texto del turno.
    modelo: MODELO_SEGUIMIENTO,
    esfuerzo: 'low' as const,
  };
}

type Respuesta = { stop_reason: string | null; content: { type: string; name?: string; input?: unknown }[] };

export function leerDecision(respuesta: Respuesta): Decision | null {
  if (respuesta.stop_reason === 'refusal' || respuesta.stop_reason === 'max_tokens') return null;
  const llamada = respuesta.content.find((b) => b.type === 'tool_use' && b.name === HERRAMIENTA_SEGUIMIENTO);
  const dato = (llamada?.input ?? {}) as Record<string, unknown>;
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const motivo = texto(dato.motivo).slice(0, 200) || 'Sin motivo';
  if (dato.accion === 'no_quiere' || dato.accion === 'no_insistir' || dato.accion === 'ahora_no') return { accion: dato.accion, motivo };
  if (dato.accion !== 'enviar') return null;

  const mensaje = limpiarSalida(texto(dato.mensaje)).join('\n\n');
  if (!mensaje) return null;
  const producto = texto(dato.producto);
  let pieza = texto(dato.pieza) as Pieza;
  if (!(pieza in PIEZAS) || (pieza === 'cuotas' && !CON_CUOTAS.includes(producto))) pieza = 'fuego';
  const clave = clavePieza(pieza, producto);
  return { accion: 'enviar', mensaje, clave, path: `catalogo/${clave}.jpg` };
}

// Retomar: Claudia agenda un día y, si quiere, qué decirle. El bot escribe ese día un solo mensaje.
export const HERRAMIENTA_RETOMAR = 'decidir_retomar';

export type DecisionRetomar = { accion: 'enviar'; mensaje: string } | { accion: 'ahora_no'; motivo: string };

function bloqueRetomar(nota: string | null): string {
  return `# RETOMAR LA CHARLA
Tu compañera agendó retomar hoy esta charla. ${nota ? `Lo que pidió que le digas: "${nota}".` : 'No dejó indicaciones: retomá desde donde quedó.'}
En este turno no conversás: decidís y escribís un solo mensaje, llamando siempre a ${HERRAMIENTA_RETOMAR}: sin esa llamada no sale nada.

accion:
- ahora_no: la charla ya siguió por otro lado después de que se agendó (la persona escribió y se está atendiendo) o lo que pidió tu compañera ya no tiene sentido.
- enviar: en todos los demás casos.

El mensaje:
- Retomá lo último que quedó hablado y lo que pidió tu compañera, con sus datos (medida, para cuántos, zona, la fecha que dijo la persona). Si dijo "después de las fiestas" o "a fin de mes", nombralo.
- De una a tres líneas, con la voz de Santi: cálido, sin presión, sin reclamar que no contestó.
- Precios, horarios y promociones sólo si están en el CONTEXTO de hoy o en lo que pidió tu compañera. Nada inventado.
- El nombre sólo si es claramente un nombre de pila.
- Sumá algo nuevo: no repitas lo último que ya le dijimos ni le vuelvas a preguntar lo que no contestó.
- Prohibido: "te escribo para", "te escribo por", "retomar", "te quedó alguna duda", "quedó pendiente", "cómo va? te escribo", urgencias o descuentos que no estén en el CONTEXTO.
- Cerrá con una sola pregunta concreta que se conteste fácil.`;
}

function herramientaRetomar(): Anthropic.Beta.BetaTool {
  return {
    name: HERRAMIENTA_RETOMAR,
    description: 'Decide si hoy se retoma la charla y con qué mensaje.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        accion: { type: 'string', enum: ['enviar', 'ahora_no'] },
        motivo: { type: 'string', description: 'Una línea: en qué se basa la decisión.' },
        mensaje: { type: 'string', description: 'El mensaje para la persona. Vacío si es ahora_no.' },
      },
      required: ['accion', 'motivo', 'mensaje'],
      additionalProperties: false,
    },
  };
}

export type DatosRetomar = Omit<DatosSeguimiento, 'n' | 'enviados'> & { nota: string | null };

// A diferencia del seguimiento, el último mensaje puede ser de la persona ("te escribo en enero").
export function armarPedidoRetomar({ mensajes, contexto, notas, ahora, nota }: DatosRetomar) {
  const historial = armarHistorial(mensajes);
  if (historial.length === 0) return null;
  const aviso = { type: 'text' as const, text: '[Retomar: hoy es el día que agendó tu compañera.]' };
  const ultimo = historial.at(-1)!;
  const previo = typeof ultimo.content === 'string' ? [{ type: 'text' as const, text: ultimo.content }] : (ultimo.content ?? []);
  const messages =
    ultimo.role === 'user'
      ? [...historial.slice(0, -1), { role: 'user' as const, content: [...previo, aviso] }]
      : [...historial, { role: 'user' as const, content: [aviso] }];
  return {
    system: [
      ...armarSystem(contexto, notas),
      bloqueTurno({ ahora, primerContacto: false, saludo: null, audioMandado: false }),
      { type: 'text' as const, text: bloqueRetomar(nota) },
    ],
    messages,
    tools: [herramientaRetomar()],
    modelo: MODELO_SEGUIMIENTO,
    esfuerzo: 'low' as const,
  };
}

export function leerDecisionRetomar(respuesta: Respuesta): DecisionRetomar | null {
  if (respuesta.stop_reason === 'refusal' || respuesta.stop_reason === 'max_tokens') return null;
  const llamada = respuesta.content.find((b) => b.type === 'tool_use' && b.name === HERRAMIENTA_RETOMAR);
  const dato = (llamada?.input ?? {}) as Record<string, unknown>;
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  if (dato.accion === 'ahora_no') return { accion: 'ahora_no', motivo: texto(dato.motivo).slice(0, 200) || 'Sin motivo' };
  if (dato.accion !== 'enviar') return null;
  const mensaje = limpiarSalida(texto(dato.mensaje)).join('\n\n');
  return mensaje ? { accion: 'enviar', mensaje } : null;
}

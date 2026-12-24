import { z } from 'zod';
import { LLEGO, TRABAJOS, enTope, etapasDe, ordenarTipos, recortar, sumarAlHistorial, vinoDeLaWeb, type Etapa, type Movimiento, type PagoPendiente } from './pedidos';

// Todo lo de acá es puro (sin red ni base) para poder probarlo con mensajes reales.

export type Entrante = {
  id: string;
  chat: string;
  telefono: string;
  nombre: string;
  deSanti: boolean;
  tipo: 'texto' | 'imagen' | 'documento' | 'audio' | 'ignorar';
  texto: string;
  mimetype: string;
  archivo: string;
  segundos: number;
  at: string;
  crudo: unknown;
};

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const cad = (x: unknown): string => (typeof x === 'string' ? x : '');
const SOBRES = ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'documentWithCaptionMessage'];
const digitos = (jid: string) => jid.split('@')[0].split(':')[0].replace(/\D/g, '');

// WhatsApp usa para un mismo celular argentino 54 + área + número o 549 + ...: se guarda siempre con el 9,
// así la lista de excluidos y el chat de un pedido coinciden pase lo que pase.
export function claveChat(d: string): string {
  return /^54(?!9)\d{9,11}$/.test(d) ? `549${d.slice(2)}` : d;
}

function desenvolver(m: Obj): Obj {
  let actual = m;
  for (let i = 0; i < 4; i++) {
    const sobre = SOBRES.find((k) => actual[k]);
    if (!sobre) break;
    actual = obj(obj(actual[sobre]).message);
  }
  return actual;
}

function segundos(ts: unknown): number {
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string' && /^\d+$/.test(ts)) return Number(ts);
  const low = obj(ts).low;
  return typeof low === 'number' ? low : 0;
}

export function mensajesDe(cuerpo: unknown): unknown[] {
  const data = obj(cuerpo).data;
  if (Array.isArray(data)) return data;
  const dentro = obj(data).messages;
  return Array.isArray(dentro) ? dentro : data ? [data] : [];
}

export function evento(cuerpo: unknown): string {
  return cad(obj(cuerpo).event).toLowerCase().replace(/_/g, '.');
}

export function leerMensaje(data: unknown, ahora: Date = new Date()): Entrante | null {
  const d = obj(data);
  const key = obj(d.key);
  const id = cad(key.id);
  const jid = cad(key.remoteJid);
  if (!id || !jid) return null;
  const vacio = { id, chat: '', telefono: '', nombre: '', deSanti: key.fromMe === true, tipo: 'ignorar' as const, texto: '', mimetype: '', archivo: '', segundos: 0, at: ahora.toISOString(), crudo: data };
  if (jid.endsWith('@g.us') || jid.includes('broadcast') || jid.endsWith('@newsletter')) return vacio;

  let real = jid;
  if (jid.endsWith('@lid')) {
    const alt = [key.remoteJidAlt, key.senderPn, key.participantPn, key.participantAlt].map(cad).find((x) => x.endsWith('@s.whatsapp.net'));
    if (alt) real = alt;
  }
  const esTelefono = real.endsWith('@s.whatsapp.net');
  // Un LID sin su teléfono no se puede cotejar con los excluidos ni sirve para el panel: se ignora.
  if (!esTelefono) return vacio;
  const chat = claveChat(digitos(real));
  if (chat === '') return vacio;

  const m = desenvolver(obj(d.message));
  const ts = segundos(d.messageTimestamp);
  const base = {
    ...vacio,
    chat,
    telefono: chat,
    nombre: key.fromMe === true ? '' : cad(d.pushName).trim(),
    at: ts > 0 ? new Date(ts * 1000).toISOString() : ahora.toISOString(),
  };

  const conversation = cad(m.conversation);
  const extendido = cad(obj(m.extendedTextMessage).text);
  if (conversation || extendido) return { ...base, tipo: 'texto', texto: (conversation || extendido).trim() };
  const imagen = obj(m.imageMessage);
  if (m.imageMessage) return { ...base, tipo: 'imagen', texto: cad(imagen.caption).trim(), mimetype: cad(imagen.mimetype) || 'image/jpeg' };
  const doc = obj(m.documentMessage);
  if (m.documentMessage) return { ...base, tipo: 'documento', texto: cad(doc.caption).trim(), mimetype: cad(doc.mimetype), archivo: cad(doc.fileName) };
  const audio = obj(m.audioMessage);
  if (m.audioMessage) return { ...base, tipo: 'audio', mimetype: cad(audio.mimetype), segundos: Number(audio.seconds) || 0 };
  const video = obj(m.videoMessage);
  if (m.videoMessage && cad(video.caption).trim()) return { ...base, tipo: 'texto', texto: `[video] ${cad(video.caption).trim()}` };
  return base;
}

// Lo que Santi tipea para excluir a alguien ("11 6291-3437", "+54 9 11 ...") termina en la misma clave que usa el chat.
export function claveDeTexto(texto: string): string | null {
  const t = texto.trim();
  const internacional = t.startsWith('+') || t.startsWith('00');
  const d = t.replace(/\D/g, '').replace(/^00/, '');
  if (d.length < 8) return null;
  if (d.startsWith('54') && (internacional || d.length >= 12)) return claveChat(d);
  if (internacional) return d;
  const local = d.replace(/^0|^9(?=\d{10}$)/, '').replace(/^(11|\d{3,4})15(?=\d{6,8}$)/, '$1');
  return `549${local}`;
}

// La web termina el mensaje que deja armado con "Pedido web 7F3A91C2", el principio del id del pedido. Si la persona
// nombró otro en el detalle, el suyo es el último.
export function codigoWeb(texto: string): string | null {
  return [...texto.matchAll(/\bpedido web\s{0,5}[:#]?\s{0,5}([0-9a-f]{8})\b/gi)].at(-1)?.[1].toLowerCase() ?? null;
}

export type Contexto = { bloqueado: boolean; abierto: boolean };
export type Accion = 'ignorar' | 'clasificar' | 'directo' | 'registrar';

const SOLO_RUIDO = /^[\p{Extended_Pictographic}\p{P}\p{S}\s‍️]*$/u;
const RISA = /^(?:j+[aeiou]+j*[aeiou]*|ja+|je+|ji+|jo+|a?ha+|ok+|oka+|dale|listo|si|no|ya|bueno|gracias|grac|joya|perfecto|genial|barbaro|buenisimo)[\s!.?]*$/;
const SALUDO = new Set(['hola', 'holaa', 'buenas', 'buen', 'buena', 'buenos', 'dia', 'dias', 'tarde', 'tardes', 'noche', 'noches', 'como', 'estas', 'andas', 'va', 'que', 'tal', 'santi', 'santiago', 'gracias', 'ok', 'dale', 'jaja', 'jajaja', 'perfecto', 'genial', 'bien', 'todo', 'y', 'vos', 'un', 'abrazo', 'saludos', 'feliz', 'navidad', 'año', 'nuevo', 'como', 'te', 'va', 'hey', 'che']);
const CAD = /\.(dxf|dwg|step|stp|iges|igs|sldprt|sldasm|ipt|3dm)$/i;

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function esSaludoVacio(texto: string): boolean {
  const t = sinTildes(texto);
  // El tope no es estético: RISA prueba cada corte posible, y un "jaaa…" de miles de letras traba el webhook.
  if (SOLO_RUIDO.test(t) || (t.length < 300 && RISA.test(t))) return true;
  if (t.length > 45 || /\d/.test(t)) return false;
  const palabras = t.split(/[^a-zñ]+/).filter(Boolean);
  return palabras.length > 0 && palabras.every((p) => SALUDO.has(p));
}

// Filtro barato, antes de gastar un modelo: lo que no pasa acá no se guarda ni se manda a la IA.
export function prefiltro(m: Entrante, c: Contexto): Accion {
  if (m.tipo === 'ignorar' || c.bloqueado) return 'ignorar';
  if (m.deSanti && !c.abierto) return 'ignorar';
  if (m.tipo === 'audio') return c.abierto ? 'registrar' : 'ignorar';
  if (m.tipo === 'documento' && CAD.test(m.archivo)) return c.abierto || !m.deSanti ? 'directo' : 'ignorar';
  if (m.tipo === 'texto' && (m.texto === '' || SOLO_RUIDO.test(sinTildes(m.texto)))) return 'ignorar';
  if (m.tipo === 'texto' && !c.abierto && esSaludoVacio(m.texto)) return 'ignorar';
  return 'clasificar';
}

export const IDS_TRABAJO = TRABAJOS.map((t) => t.id) as string[];

const fechaIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const Clasificacion = z.object({
  trabajo: z.boolean(),
  nota: z.string().trim().max(300).catch(''),
  resumen: z.string().trim().max(600).catch(''),
  cliente: z.string().trim().max(100).nullable().catch(null),
  tipos: z.array(z.string()).catch([]),
  presupuesto: z.number().finite().min(0).max(1e11).nullable().catch(null),
  entrega: fechaIso.nullable().catch(null),
  comprobante: z
    .object({
      monto: z.number().finite().min(0).max(1e11).nullable().catch(null),
      fecha: fechaIso.nullable().catch(null),
      banco: z.string().trim().max(60).nullable().catch(null),
    })
    .nullable()
    .catch(null),
});
export type Clasificacion = z.infer<typeof Clasificacion>;

export function leerRespuestaIA(texto: string): Clasificacion {
  const ini = texto.indexOf('{');
  const fin = texto.lastIndexOf('}');
  if (ini < 0 || fin < ini) throw new Error('La IA no devolvió un JSON');
  return Clasificacion.parse(JSON.parse(texto.slice(ini, fin + 1)));
}

export function trabajoDirecto(m: Entrante): Clasificacion {
  const nota = `Mandó el archivo ${m.archivo}`;
  return { trabajo: true, nota, resumen: nota, cliente: null, tipos: [], presupuesto: null, entrega: null, comprobante: null };
}

export type PedidoWa = {
  id: string;
  chat: string;
  estado: string;
  cliente: string;
  telefono: string;
  descripcion: string;
  tipos: string[];
  etapas: Etapa[];
  presupuesto: number | null;
  entrega: string | null;
  historial: Movimiento[];
  pagosPorConfirmar: PagoPendiente[];
};

export type NuevoWa = Omit<PedidoWa, 'id' | 'estado'>;
export type MensajeWa = { id: string; chat: string; deSanti: boolean; tipo: string; texto: string; at: string };

function telefonoLegible(tel: string): string {
  return tel ? `+${tel}` : '';
}

function pagoDe(c: Clasificacion, hoy: string, nuevoId: () => string): PagoPendiente | null {
  const cp = c.comprobante;
  if (!cp || cp.monto == null || cp.monto <= 0) return null;
  return { id: nuevoId(), monto: cp.monto, fecha: cp.fecha ?? hoy, banco: cp.banco };
}

export function pedidoNuevo(m: Entrante, c: Clasificacion, hoy: string, nuevoId: () => string): NuevoWa {
  const tipos = ordenarTipos(c.tipos);
  const pago = pagoDe(c, hoy, nuevoId);
  const cliente = recortar(c.cliente || m.nombre || telefonoLegible(m.telefono) || 'Sin nombre', 120);
  const historial: Movimiento[] = [{ at: m.at, que: LLEGO.whatsapp }];
  if (c.comprobante && !pago) historial.push({ at: m.at, que: 'Mandó un comprobante, no se pudo leer el monto' });
  return {
    chat: m.chat,
    telefono: telefonoLegible(m.telefono),
    cliente,
    descripcion: c.resumen || c.nota,
    tipos,
    etapas: etapasDe(tipos, nuevoId),
    presupuesto: null,
    entrega: c.entrega,
    historial,
    pagosPorConfirmar: pago ? [pago] : [],
  };
}

export type CambiosWa = Partial<Pick<PedidoWa, 'descripcion' | 'tipos' | 'etapas' | 'presupuesto' | 'entrega' | 'historial' | 'pagosPorConfirmar'>>;

const SIN_NOMBRE = /^(\+?\d[\d\s-]*|sin nombre)$/i;
const POR_WHATSAPP = 'Por WhatsApp: ';
const plano = (t: string) => sinTildes(t).replace(/[^\p{L}\d]+/gu, ' ').trim();

// Lo que la persona escribió en el formulario de la web no lo reemplaza el resumen de la IA: va abajo, en un renglón
// que se va actualizando. El mensaje que la web deja armado repite el formulario, así que no agrega nada.
function conResumen(p: PedidoWa, m: Entrante, resumen: string): string {
  if (!vinoDeLaWeb(p.historial)) return resumen;
  const escrito = p.descripcion.split('\n').filter((l) => !l.startsWith(POR_WHATSAPP));
  const dice = plano(m.texto);
  if (m.tipo === 'texto' && escrito.map(plano).some((l) => l.length > 12 && dice.includes(l))) return p.descripcion;
  return enTope([...escrito, `${POR_WHATSAPP}${resumen.replace(/\s+/g, ' ')}`].join('\n').trim());
}

// El mensaje se suma al pedido abierto del chat. Lo que Santi o Clau ya confirmaron o escribieron no se pisa:
// la descripción sólo la reescribe la IA mientras el pedido sigue por confirmar, y precio y fecha sólo se completan si
// estaban vacíos. El precio lo pone el taller: el que escribe el cliente queda en el historial y no en el pedido.
export function sumarAlPedido(p: PedidoWa, m: Entrante, c: Clasificacion, hoy: string, nuevoId: () => string): CambiosWa {
  const cambios: CambiosWa = {};
  const porConfirmar = p.estado === 'por_confirmar';
  const descripcion = porConfirmar && c.resumen ? conResumen(p, m, c.resumen) : p.descripcion;
  if (descripcion !== p.descripcion) cambios.descripcion = descripcion;
  const tipos = ordenarTipos([...p.tipos, ...c.tipos]);
  if (porConfirmar && tipos.join() !== ordenarTipos(p.tipos).join()) {
    cambios.tipos = tipos;
    cambios.etapas = etapasDe(tipos, nuevoId, p.etapas);
  }
  if (m.deSanti && p.presupuesto == null && c.presupuesto != null) cambios.presupuesto = c.presupuesto;
  if (p.entrega == null && c.entrega != null) cambios.entrega = c.entrega;
  const pago = pagoDe(c, hoy, nuevoId);
  if (pago) cambios.pagosPorConfirmar = [...p.pagosPorConfirmar, pago];
  const quien = m.deSanti ? 'Santi' : 'Escribió';
  const que = pago ? `Comprobante de $ ${Math.round(pago.monto).toLocaleString('es-AR')} por confirmar` : c.nota ? `${quien}: ${c.nota}` : `${quien} por WhatsApp`;
  cambios.historial = sumarAlHistorial(p.historial, m.at, que);
  return cambios;
}

// Mandar el código prueba que quien escribe es quien completó el formulario: su número vale más que el que puso ahí.
export type Vinculo = Pick<PedidoWa, 'chat' | 'telefono' | 'historial'>;
export function alVincular(p: PedidoWa, m: Entrante): Vinculo {
  const elMismo = claveDeTexto(p.telefono) === m.chat;
  const que = elMismo ? 'Escribió por WhatsApp' : `Escribió por WhatsApp desde otro número. En la web puso ${p.telefono}`;
  return { chat: m.chat, telefono: elMismo ? p.telefono : telefonoLegible(m.telefono), historial: sumarAlHistorial(p.historial, m.at, que) };
}

export function sumarAudio(p: PedidoWa, m: Entrante): CambiosWa {
  return { historial: sumarAlHistorial(p.historial, m.at, `Mandó un audio de ${m.segundos || '?'} s`) };
}

export function clienteConNombre(p: Pick<PedidoWa, 'cliente'>, m: Entrante, c: Clasificacion): string | null {
  const nuevo = (c.cliente || m.nombre).trim();
  return nuevo && SIN_NOMBRE.test(p.cliente) && nuevo !== p.cliente ? recortar(nuevo, 120) : null;
}

export function mensajeParaGuardar(m: Entrante, c: Clasificacion): MensajeWa {
  const cuerpo = m.texto || c.nota;
  const marca = m.tipo === 'imagen' ? '[foto] ' : m.tipo === 'documento' ? `[archivo ${m.archivo}] ` : m.tipo === 'audio' ? '[audio] ' : '';
  return { id: m.id, chat: m.chat, deSanti: m.deSanti, tipo: m.tipo, texto: recortar(`${marca}${cuerpo}`.trim(), 2000), at: m.at };
}

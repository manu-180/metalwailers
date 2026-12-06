import 'server-only';
import { SOLO_ESCUCHAR } from '@/lib/bot/modo';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { enviarTextoDelBot } from '@/lib/enviar';
import { detalleError, enviarAviso } from '@/lib/evolution';
import type { Chat, Config, Etiqueta } from '@/lib/tipos';
import { delayHumano, primerNombre } from './salida';
import type { SeguimientoEscrito } from './seguimiento';

const ZONA = 'America/Argentina/Buenos_Aires';
export const PANEL_URL = 'https://app.metalwailers.com';

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;

// El webhook avisa apenas el bot respondió; si no pudo, el cron avisa pasados 3 minutos.
const AVISO_TARDIO_MS = 3 * MIN;
// Más viejo que esto no se avisa: un aviso de un lead de ayer ya no sirve.
const AVISO_VENTANA_MS = 6 * HORA;
const AVISOS_POR_CORRIDA = 10;

// Espera desde nuestro último mensaje para el seguimiento n (0, 1, 2) y, después del
// tercero, para darlo por perdido.
const ESPERAS_MS = [18 * HORA, 2 * DIA, 4 * DIA];
const ESPERA_PERDIDO_MS = 3 * DIA;
const SEGUIMIENTO_VENTANA_MS = 30 * DIA;
// El modelo y las fotos llevan ~30 s por chat y el cron muere a los 120 s, después de los
// turnos pendientes: dos por corrida (24 por hora) y ninguno nuevo pasados 45 s.
const SEGUIMIENTOS_POR_CORRIDA = 2;
const PLAZO_SEGUIMIENTOS_MS = 45_000;
const MEDIOS_EN_SEGUIMIENTO = 3;
const HORA_DESDE = 10;
const HORA_HASTA = 20;
const CLAUDIA_DESDE = 9;
const CLAUDIA_HASTA = 18;
const SIN_SEGUIMIENTO: Etiqueta[] = ['coordinando', 'vendido', 'no_responde', 'descartado'];

export const MOTIVO_SEGUIMIENTO_FALLIDO = 'No salió el mensaje de seguimiento';

const fHora = new Intl.DateTimeFormat('en-US', { timeZone: ZONA, hour: 'numeric', hour12: false });
const fDia = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' });

export function telefonoLegible(telefono: string | null): string | null {
  const digitos = (telefono ?? '').replace(/\D/g, '');
  if (!digitos) return null;
  const amba = /^5491(1\d{4})(\d{4})$/.exec(digitos);
  if (amba) return `+54 9 11 ${amba[1].slice(1)}-${amba[2]}`;
  if (digitos.startsWith('549') && digitos.length === 13) return `+54 9 ${digitos.slice(3, 6)} ${digitos.slice(6, 9)}-${digitos.slice(9)}`;
  return `+${digitos}`;
}

export type EstadoDelBot = { estado: 'respondiendo' } | { estado: 'pasado'; motivo: string | null } | { estado: 'sin_tomar' };

export function estadoDelBot(chat: Pick<Chat, 'bot_activo' | 'atencion_motivo'>, botRespondio: boolean): EstadoDelBot {
  if (!botRespondio) return { estado: 'sin_tomar' };
  return chat.bot_activo ? { estado: 'respondiendo' } : { estado: 'pasado', motivo: chat.atencion_motivo };
}

// El nombre lo elige el cliente y el motivo sale del modelo: una sola línea, sin formato
// de WhatsApp ni links, para que no puedan armar un aviso falso. Lista de lo permitido y
// sin puntos: cualquier punto, también los de ancho completo, deja armar un dominio.
const NO_PERMITIDO = /[^\p{L}\p{M}\p{N} ,:;()?!$%'’-]+/gu;

export function enLinea(texto: string | null | undefined, max: number): string | null {
  const limpio = (texto ?? '')
    .normalize('NFKC')
    .replace(NO_PERMITIDO, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
  if (!limpio) return null;
  return [...limpio].length > max ? `${[...limpio].slice(0, max - 1).join('')}…` : limpio;
}

export function armarAviso(chat: Pick<Chat, 'id' | 'nombre' | 'telefono' | 'origen' | 'desde_web'>, bot: EstadoDelBot): string {
  const titulo = chat.origen
    ? '👤 *Contacto nuevo desde la campaña del Supermanu* 🍻'
    : chat.desde_web
      ? '👤 *Contacto nuevo desde la web* 🍻'
      : '👤 *Contacto nuevo por WhatsApp* 🍻';
  const motivo = bot.estado === 'pasado' ? enLinea(bot.motivo, 160) : null;
  const quien = [enLinea(chat.nombre, 60), telefonoLegible(chat.telefono)].filter(Boolean).join('\n') || 'Sin nombre ni teléfono';
  const lineaBot =
    bot.estado === 'respondiendo'
      ? '🤖 El bot ya tomó la charla y le está respondiendo'
      : bot.estado === 'pasado'
        ? `🤖 El bot lo atendió y se lo pasó a Claudia${motivo ? `: ${motivo}` : ''}`
        : '⚠️ El bot no pudo tomar la charla, hay que escribirle a mano';
  return `${titulo}\n${quien}\n\n${lineaBot}\n\n${PANEL_URL}/chats/${chat.id}`;
}

export function numerosDe(variable: string | undefined): string[] {
  return (variable ?? '')
    .split(',')
    .map((n) => n.replace(/\D/g, ''))
    .filter(Boolean);
}

export function destinosDelAviso(): string[] {
  return numerosDe(process.env.AVISOS_LEADS_A);
}

// Sólo el link al panel, no un wa.me: desde el panel Claudia contesta por el número de
// Fogoneros y el bot se entera; desde su WhatsApp personal el cliente vería otro número.
export function armarAvisoClaudia(chat: Pick<Chat, 'id' | 'nombre' | 'telefono'>, motivo: string | null): string {
  const quien = [enLinea(chat.nombre, 60), telefonoLegible(chat.telefono)].filter(Boolean).join(' · ') || 'Sin nombre ni teléfono';
  const porQue = enLinea(motivo, 200) ?? 'El bot no supo cómo seguir';
  return `🙋‍♀️ *Clau, un cliente necesita tu ayuda*\n👤 ${quien}\n\n📝 ${porQue}\n\n💬 Abrí la charla y respondele desde ahí:\n${PANEL_URL}/chats/${chat.id}`;
}

// Fuera de su horario Claudia no recibe el WhatsApp: la charla igual queda marcada en el panel.
export function enHorarioDeClaudia(ahora: Date): boolean {
  const hora = Number(fHora.format(ahora)) % 24;
  return hora >= CLAUDIA_DESDE && hora < CLAUDIA_HASTA;
}

export async function avisarAClaudiaPorWhatsApp(chat: Pick<Chat, 'id' | 'nombre' | 'telefono'>, motivo: string | null, ahora = new Date()): Promise<void> {
  if (!enHorarioDeClaudia(ahora)) return;
  const destinos = numerosDe(process.env.AVISOS_CLAUDIA_A);
  if (destinos.length === 0) return;
  const texto = armarAvisoClaudia(chat, motivo);
  const resultados = await Promise.allSettled(destinos.map((numero) => enviarAviso(numero, texto)));
  resultados.forEach((r) => {
    if (r.status === 'rejected') console.error('[leads] no salió el aviso a Claudia', { chatId: chat.id, ...detalleError(r.reason) });
  });
}

// Santi recibe todo lo que necesita una mano, a cualquier hora: si el bot se traba, mejor
// enterarse en el momento y arreglar la causa que descubrirlo al día siguiente en el panel.
export function armarAvisoSanti(chat: Pick<Chat, 'id' | 'nombre' | 'telefono'>, motivo: string | null): string {
  const quien = [enLinea(chat.nombre, 60), telefonoLegible(chat.telefono)].filter(Boolean).join(' · ') || 'Sin nombre ni teléfono';
  const porQue = enLinea(motivo, 200) ?? 'El bot no supo cómo seguir';
  return `🛠️ *Santi, el bot necesita ayuda*\n👤 ${quien}\n\n📝 ${porQue}\n\n💬 La charla:\n${PANEL_URL}/chats/${chat.id}`;
}

export async function avisarASantiPorWhatsApp(chat: Pick<Chat, 'id' | 'nombre' | 'telefono'>, motivo: string | null): Promise<void> {
  const destinos = numerosDe(process.env.AVISOS_ATENCION_A);
  if (destinos.length === 0) return;
  const texto = armarAvisoSanti(chat, motivo);
  const resultados = await Promise.allSettled(destinos.map((numero) => enviarAviso(numero, texto)));
  resultados.forEach((r) => {
    if (r.status === 'rejected') console.error('[leads] no salió el aviso de atención', { chatId: chat.id, ...detalleError(r.reason) });
  });
}

// Marca la charla como "necesita atención" y avisa a Santi sólo si recién se marcó: el motivo
// de una charla que ya estaba marcada no se pisa y el aviso no se repite.
export async function marcarAtencionYAvisar(chatId: string, motivo: string, soloBotActivo = false): Promise<void> {
  const db = supabaseAdmin();
  let nueva = db.from('fg_chats').update({ atencion: true, atencion_motivo: motivo }).eq('id', chatId).eq('atencion', false);
  if (soloBotActivo) nueva = nueva.eq('bot_activo', true);
  const { data, error } = await nueva.select('id,nombre,telefono');
  if (error) {
    console.error('[leads] no pude marcar la atención', { chatId, codigo: error.code });
    return;
  }
  const chat = data?.[0] as Pick<Chat, 'id' | 'nombre' | 'telefono'> | undefined;
  if (chat) {
    await avisarASantiPorWhatsApp(chat, motivo);
    return;
  }
  let vieja = db.from('fg_chats').update({ atencion_motivo: motivo }).eq('id', chatId).eq('atencion', true);
  if (soloBotActivo) vieja = vieja.eq('bot_activo', true);
  const { error: errorVieja } = await vieja;
  if (errorVieja) console.error('[leads] no pude actualizar el motivo', { chatId, codigo: errorVieja.code });
}

async function hayMensaje(chatId: string, autor: 'cliente' | 'bot'): Promise<boolean> {
  let consulta = supabaseAdmin().from('fg_mensajes').select('id').eq('chat_id', chatId).eq('autor', autor);
  if (autor === 'bot') consulta = consulta.eq('estado', 'ok');
  const { data, error } = await consulta.limit(1);
  if (error) throw new Error(`No pude leer los mensajes del lead: ${error.code}`);
  return (data?.length ?? 0) > 0;
}

async function marcarAvisado(chatId: string): Promise<boolean> {
  const { data, error } = await supabaseAdmin()
    .from('fg_chats')
    .update({ aviso_lead_at: new Date().toISOString() })
    .eq('id', chatId)
    .is('aviso_lead_at', null)
    .select('id');
  if (error) throw new Error(`No pude marcar el aviso: ${error.code}`);
  return (data?.length ?? 0) > 0;
}

// `tardio` lo pasa el cron: avisa aunque el bot no haya respondido, porque ya tuvo tiempo.
export async function avisarLead(chatId: string, tardio: boolean): Promise<void> {
  const destinos = destinosDelAviso();
  if (destinos.length === 0) return;

  const db = supabaseAdmin();
  const [chatR, configR] = await Promise.all([
    db.from('fg_chats').select('*').eq('id', chatId).maybeSingle(),
    db.from('fg_config').select('wa_numero').eq('id', 1).maybeSingle(),
  ]);
  if (chatR.error) throw new Error(`No pude leer el lead: ${chatR.error.code}`);
  const chat = chatR.data as Chat | null;
  if (!chat || chat.aviso_lead_at) return;

  const propio = (configR.data as Pick<Config, 'wa_numero'> | null)?.wa_numero?.replace(/\D/g, '');
  const esPropio = !!propio && chat.telefono?.replace(/\D/g, '') === propio;
  // Un chat que abrió Claudia o el propio número no es un lead.
  if (esPropio || !(await hayMensaje(chat.id, 'cliente'))) {
    await marcarAvisado(chat.id);
    return;
  }

  const botRespondio = await hayMensaje(chat.id, 'bot');
  if (!tardio && !botRespondio && chat.pendiente) return;
  if (!(await marcarAvisado(chat.id))) return;

  const texto = armarAviso(chat, estadoDelBot(chat, botRespondio));
  const resultados = await Promise.allSettled(destinos.map((numero) => enviarAviso(numero, texto)));
  const fallas = resultados.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
  fallas.forEach((f) => console.error('[leads] no salió un aviso', detalleError(f.reason)));
  if (fallas.length === resultados.length) {
    // Que lo reintente el cron mientras siga dentro de la ventana.
    const { error } = await db.from('fg_chats').update({ aviso_lead_at: null }).eq('id', chat.id);
    if (error) console.error('[leads] no pude liberar el aviso', { chatId, codigo: error.code });
  }
}

export async function avisarLeadsAtrasados(): Promise<void> {
  const ahora = Date.now();
  const { data, error } = await supabaseAdmin()
    .from('fg_chats')
    .select('id')
    .is('aviso_lead_at', null)
    .lt('creado', new Date(ahora - AVISO_TARDIO_MS).toISOString())
    .gte('creado', new Date(ahora - AVISO_VENTANA_MS).toISOString())
    .order('creado', { ascending: true })
    .limit(AVISOS_POR_CORRIDA);
  if (error) {
    console.error('[leads] no pude leer los avisos pendientes', { codigo: error.code });
    return;
  }
  for (const { id } of data ?? []) {
    await avisarLead(id, true).catch((falla) => console.error('[leads] falló un aviso', { chatId: id, ...detalleError(falla) }));
  }
}

export function textoSeguimiento(n: number, pushName: string | null): string {
  const nombre = primerNombre(pushName);
  const hola = nombre ? `Hola ${nombre}` : 'Hola';
  if (n === 0) return `${hola}, cómo va? Te escribo por los fogoneros. Si te quedó alguna duda con las medidas o los precios decime y lo vemos`;
  if (n === 1) return `${nombre ? `${nombre}, s` : 'S'}eguís buscando fogonero? Si me contás dónde lo vas a usar te digo qué medida te conviene`;
  return `${hola}, no te quiero llenar de mensajes. Si más adelante te interesa escribime por acá y lo retomamos`;
}

export function enHorario(ahora: Date): boolean {
  const hora = Number(fHora.format(ahora)) % 24;
  return hora >= HORA_DESDE && hora < HORA_HASTA;
}

type ParaSeguir = Pick<Chat, 'ultimo_at' | 'ultimo_autor' | 'pendiente' | 'atencion' | 'origen' | 'etiqueta' | 'seguimientos'> &
  Partial<Pick<Chat, 'desde_web' | 'interes'>>;

// Un lead es quien vino de la campaña o de la web, o mostró interés en la charla: así no se
// le escribe a un proveedor o a un conocido que habla con el número de Fogoneros.
function esLead(chat: ParaSeguir): boolean {
  return Boolean(chat.origen || chat.desde_web || chat.interes);
}

export function queSeguimiento(chat: ParaSeguir, ahora: Date): 'mandar' | 'perdido' | null {
  if (!esLead(chat) || chat.pendiente || chat.atencion || !chat.ultimo_at) return null;
  if (chat.ultimo_autor !== 'bot' && chat.ultimo_autor !== 'humano') return null;
  if (chat.etiqueta && SIN_SEGUIMIENTO.includes(chat.etiqueta)) return null;

  const ultimo = new Date(chat.ultimo_at);
  const pasado = ahora.getTime() - ultimo.getTime();
  if (chat.seguimientos >= ESPERAS_MS.length) return pasado >= ESPERA_PERDIDO_MS ? 'perdido' : null;
  if (pasado < ESPERAS_MS[chat.seguimientos]) return null;
  // "Al día siguiente": el primero nunca sale el mismo día de la charla.
  if (chat.seguimientos === 0 && fDia.format(ultimo) === fDia.format(ahora)) return null;
  return enHorario(ahora) ? 'mandar' : null;
}

async function marcarPerdido(chat: Chat): Promise<void> {
  const { error } = await supabaseAdmin()
    .from('fg_chats')
    .update({ etiqueta: 'no_responde' })
    .eq('id', chat.id)
    .eq('seguimientos', chat.seguimientos);
  if (error) console.error('[leads] no pude marcar el perdido', { chatId: chat.id, codigo: error.code });
}

async function seguimientoConIA(chat: Chat): Promise<SeguimientoEscrito | null> {
  if (!chat.bot_activo) return null;
  try {
    const { escribirSeguimiento } = await import('./seguimiento');
    return await escribirSeguimiento(chat, chat.seguimientos);
  } catch (falla) {
    console.error('[leads] no pude escribir el seguimiento, va el fijo', { chatId: chat.id, ...detalleError(falla) });
    return null;
  }
}

// Con el bot prendido lo escribe el modelo leyendo la charla y puede sumar fotos de algo que
// no vio; en un chat que tomó Claudia, o si el modelo falla, sale el texto fijo de siempre.
async function enviarSeguimiento(chat: Chat): Promise<{ ok: boolean }> {
  const escrito = await seguimientoConIA(chat);
  if (escrito === 'silencio') return { ok: true };
  if (!escrito) {
    const texto = textoSeguimiento(chat.seguimientos, chat.nombre);
    return enviarTextoDelBot(chat, texto, delayHumano(texto));
  }
  for (const parte of escrito.partes) {
    const envio = await enviarTextoDelBot(chat, parte, delayHumano(parte));
    if (!envio.ok) return envio;
  }
  if (escrito.producto) {
    const { mandarProducto } = await import('./catalogo');
    const resultado = await mandarProducto(chat, escrito.producto, async () => {}, MEDIOS_EN_SEGUIMIENTO);
    if (resultado === 'fallo') return { ok: false };
  }
  return { ok: true };
}

async function mandarSeguimiento(chat: Chat): Promise<boolean> {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from('fg_chats')
    .update({ seguimientos: chat.seguimientos + 1 })
    .eq('id', chat.id)
    .eq('seguimientos', chat.seguimientos)
    .select('id');
  if (error) throw new Error(`No pude reclamar el seguimiento: ${error.code}`);
  if (!data?.length) return false;

  const envio = await enviarSeguimiento(chat);
  if (!envio.ok) {
    await marcarAtencionYAvisar(chat.id, MOTIVO_SEGUIMIENTO_FALLIDO);
  }
  return true;
}

export async function seguirLeads(ahora = new Date()): Promise<number> {
  if (SOLO_ESCUCHAR) return 0;
  const db = supabaseAdmin();
  const { data: config, error: errorConfig } = await db.from('fg_config').select('bot_activo, wa_estado').eq('id', 1).single();
  if (errorConfig || !config) throw new Error(`No pude leer la config: ${errorConfig?.code}`);
  if (!config.bot_activo || config.wa_estado !== 'conectado') return 0;

  const { data, error } = await db
    .from('fg_chats')
    .select('*')
    .eq('pendiente', false)
    .eq('atencion', false)
    .in('ultimo_autor', ['bot', 'humano'])
    .lt('ultimo_at', new Date(ahora.getTime() - ESPERAS_MS[0]).toISOString())
    .gte('ultimo_at', new Date(ahora.getTime() - SEGUIMIENTO_VENTANA_MS).toISOString())
    .order('ultimo_at', { ascending: true })
    .limit(200);
  if (error) throw new Error(`No pude leer los leads para seguir: ${error.code}`);

  const inicio = Date.now();
  let mandados = 0;
  for (const chat of (data ?? []) as Chat[]) {
    if (mandados >= SEGUIMIENTOS_POR_CORRIDA || Date.now() - inicio > PLAZO_SEGUIMIENTOS_MS) break;
    const accion = queSeguimiento(chat, ahora);
    if (accion === 'perdido') await marcarPerdido(chat);
    if (accion === 'mandar' && (await mandarSeguimiento(chat))) mandados++;
  }
  return mandados;
}

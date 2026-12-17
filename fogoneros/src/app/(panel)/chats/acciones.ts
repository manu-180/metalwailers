'use server';

import { after } from 'next/server';
import { z } from 'zod';
import { SOLO_ESCUCHAR } from '@/lib/bot/modo';
import { hoyEnArgentina } from '@/lib/bot/dia';
import { avisarCorreccion, avisarVenta } from '@/lib/bot/ventas';
import { enviarArchivoComoHumano, enviarAudioComoHumano, enviarComoHumano, MAX_AUDIO_BYTES, prepararSubidasComoHumano } from '@/lib/enviar';
import { MAX_ADJUNTO_BYTES, MAX_ADJUNTOS } from '@/lib/adjuntos';
import { detalleError } from '@/lib/evolution';
import { ESPERA_DESHACER_MS, VENTANA_BORRADO_MS, revocarBorrados } from '@/lib/borrar';
import { buscarChatsPorTexto, firmarMedia, leerChats, leerMensajes, type ChatVista, type MensajeVista, type NotaVista, type UrlsFirmadas } from '@/lib/queries';
import { exigirEquipo } from '@/lib/sesion';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { ETIQUETAS, etiquetaPrincipal, type Etiqueta } from '@/lib/tipos';
import type { Resultado } from '../acciones';

const Id = z.uuid();
const Fecha = z.iso.datetime({ offset: true });

const MAL_ID = { ok: false as const, error: 'No encontramos ese chat.' };

export async function masChats(antesDe: string, soloAtencion: boolean): Promise<Resultado<{ chats: ChatVista[] }>> {
  const fecha = Fecha.safeParse(antesDe);
  if (!fecha.success) return { ok: false, error: 'No pudimos traer más chats.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  try {
    return { ok: true, chats: await leerChats(fecha.data, soloAtencion === true) };
  } catch {
    return { ok: false, error: 'No pudimos traer más chats. Probá de nuevo.' };
  }
}

export async function buscarChats(texto: string): Promise<Resultado<{ chats: ChatVista[] }>> {
  const valido = z.string().max(60).safeParse(texto);
  if (!valido.success) return { ok: false, error: 'No pudimos buscar.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  try {
    return { ok: true, chats: await buscarChatsPorTexto(valido.data) };
  } catch {
    return { ok: false, error: 'No pudimos buscar. Probá de nuevo.' };
  }
}

export async function chatsRecientes(): Promise<Resultado<{ chats: ChatVista[] }>> {
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  try {
    const [todos, atencion] = await Promise.all([leerChats(), leerChats(null, true)]);
    return { ok: true, chats: [...todos, ...atencion] };
  } catch {
    return { ok: false, error: 'No pudimos actualizar los chats.' };
  }
}

export async function mensajesDelChat(
  chatId: string,
  antesDe: string | null,
): Promise<Resultado<{ mensajes: MensajeVista[]; urls: UrlsFirmadas }>> {
  const id = Id.safeParse(chatId);
  const fecha = Fecha.nullable().safeParse(antesDe);
  if (!id.success || !fecha.success) return MAL_ID;
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  try {
    const mensajes = await leerMensajes(id.data, fecha.data);
    return { ok: true, mensajes, urls: await firmarMedia(mensajes) };
  } catch {
    return { ok: false, error: 'No pudimos traer los mensajes. Probá de nuevo.' };
  }
}

export async function urlsDeMensajes(ids: string[]): Promise<Resultado<{ urls: UrlsFirmadas }>> {
  const validos = z.array(Id).max(60).safeParse(ids);
  if (!validos.success) return { ok: false, error: 'No pudimos abrir el archivo.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { data, error } = await sesion.supabase.from('fg_mensajes').select('media_path, tipo').in('id', validos.data);
  if (error) return { ok: false, error: 'No pudimos abrir el archivo.' };
  return { ok: true, urls: await firmarMedia(data ?? []) };
}

async function actualizarChat(chatId: string, campos: Record<string, unknown>): Promise<Resultado> {
  const id = Id.safeParse(chatId);
  if (!id.success) return MAL_ID;
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { error } = await sesion.supabase.from('fg_chats').update(campos).eq('id', id.data);
  if (error) return { ok: false, error: 'No pudimos guardar el cambio. Probá de nuevo.' };
  return { ok: true };
}

export async function marcarLeido(chatId: string) {
  return actualizarChat(chatId, { no_leidos: 0 });
}

export async function cambiarBotDelChat(chatId: string, activo: boolean) {
  const valor = z.boolean().safeParse(activo);
  if (!valor.success) return { ok: false as const, error: 'No entendimos el pedido.' };
  if (valor.data && SOLO_ESCUCHAR) return { ok: false as const, error: 'Las respuestas automáticas todavía no están activadas.' };
  return actualizarChat(chatId, { bot_activo: valor.data });
}

export async function marcarAtendido(chatId: string) {
  return actualizarChat(chatId, { atencion: false, atencion_motivo: null });
}

// "Todavía no" en la sugerencia de venta; deshacerlo la vuelve a mostrar.
export async function responderVentaSugerida(chatId: string, todaviaNo: boolean) {
  return actualizarChat(chatId, { venta_sugerida_no_at: todaviaNo ? new Date().toISOString() : null });
}

const EtiquetaEntrada = z.enum(ETIQUETAS.map((e) => e.valor) as [string, ...string[]]).nullable();

// Una etiqueta puesta a mano corre el plazo del próximo seguimiento, pero nunca vuelve la
// cuenta a 0: serían más de los 3 que pidió Santi. Eso sólo pasa cuando escribe el cliente.
export async function cambiarEtiqueta(chatId: string, etiqueta: string | null) {
  const valor = EtiquetaEntrada.safeParse(etiqueta);
  if (!valor.success) return { ok: false as const, error: 'No entendimos el pedido.' };
  return actualizarChat(chatId, { etiqueta: valor.data, seguimiento_at: new Date().toISOString() });
}

const EtiquetasEntrada = z.array(z.enum(ETIQUETAS.map((e) => e.valor) as [string, ...string[]])).max(ETIQUETAS.length);

export async function cambiarEtiquetas(chatId: string, etiquetas: string[]) {
  const valor = EtiquetasEntrada.safeParse(etiquetas);
  if (!valor.success) return { ok: false as const, error: 'No entendimos el pedido.' };
  const lista = [...new Set(valor.data)] as Etiqueta[];
  return actualizarChat(chatId, { etiquetas: lista, etiqueta: etiquetaPrincipal(lista), seguimiento_at: new Date().toISOString() });
}

const Dia = z.iso.date();

const Monto = z.number().finite().positive().max(100_000_000_000).nullable();
// El aviso a Santi espera a que se vaya el "Deshacer" de la pantalla (8 s).
const ESPERA_AVISO_MS = 12_000;

// La venta queda con quién la anotó y deja la charla como Vendido. Si ya estaba anotada,
// sólo corrige el monto: la fecha y el aviso que ya salió no se tocan.
export async function marcarVenta(chatId: string, monto: number | null, fecha: string | null = null): Promise<Resultado> {
  const datos = z.object({ chatId: Id, monto: Monto, fecha: Dia.nullable() }).safeParse({ chatId, monto, fecha });
  if (!datos.success) return { ok: false, error: 'Revisá el monto: tiene que ser un número mayor a cero.' };
  if (datos.data.fecha && datos.data.fecha > hoyEnArgentina(new Date())) return { ok: false, error: 'La fecha de la venta no puede ser de un día que no pasó.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { supabase, nombre } = sesion;

  const { data: nueva, error } = await supabase
    .from('fg_chats')
    .update({
      venta_at: new Date().toISOString(),
      venta_monto: datos.data.monto,
      venta_por: nombre.slice(0, 80),
      venta_el: datos.data.fecha,
      venta_aviso_at: null,
      etiqueta: 'vendido',
    })
    .eq('id', datos.data.chatId)
    .is('venta_at', null)
    .select('id');
  if (error) return { ok: false, error: 'No pudimos anotar la venta. Probá de nuevo.' };

  if (!nueva?.length) {
    const { error: errorMonto } = await supabase.from('fg_chats').update({ venta_monto: datos.data.monto, venta_el: datos.data.fecha }).eq('id', datos.data.chatId);
    if (errorMonto) return { ok: false, error: 'No pudimos corregir el monto. Probá de nuevo.' };
    return { ok: true };
  }

  const id = datos.data.chatId;
  after(async () => {
    await new Promise((listo) => setTimeout(listo, ESPERA_AVISO_MS));
    await avisarVenta(id).catch((falla) => console.error('[ventas] falló el aviso de venta', { chatId: id, ...detalleError(falla) }));
  });
  return { ok: true };
}

export async function desmarcarVenta(chatId: string): Promise<Resultado> {
  const id = Id.safeParse(chatId);
  if (!id.success) return MAL_ID;
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { data: previo, error: errorLee } = await sesion.supabase
    .from('fg_chats')
    .select('id, nombre, telefono, venta_aviso_at')
    .eq('id', id.data)
    .maybeSingle();
  if (errorLee || !previo) return MAL_ID;

  const { error } = await sesion.supabase
    .from('fg_chats')
    .update({ venta_at: null, venta_monto: null, venta_por: null, venta_el: null, venta_aviso_at: null, etiqueta: null })
    .eq('id', id.data);
  if (error) return { ok: false, error: 'No pudimos sacar la venta. Probá de nuevo.' };

  // Si Santi ya recibió el aviso, se entera también de que fue un error.
  if (previo.venta_aviso_at) {
    after(() => avisarCorreccion(previo).catch((falla) => console.error('[ventas] falló la corrección', { chatId: id.data, ...detalleError(falla) })));
  }
  return { ok: true };
}

export async function enviarMensaje(chatId: string, texto: string): Promise<Resultado> {
  const datos = z
    .object({ chatId: Id, texto: z.string().trim().min(1).max(4000) })
    .safeParse({ chatId, texto });
  if (!datos.success) return { ok: false, error: 'Escribí un mensaje de hasta 4000 letras.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  try {
    const r = await enviarComoHumano(datos.data.chatId, datos.data.texto);
    return r.ok ? { ok: true } : { ok: false, error: r.error };
  } catch {
    return { ok: false, error: 'No se pudo enviar. Revisá que el WhatsApp esté conectado.' };
  }
}

export async function enviarAudio(formulario: FormData): Promise<{ ok: true; id: string } | { ok: false; error: string; id?: string }> {
  const chatId = Id.safeParse(formulario.get('chatId'));
  const archivo = formulario.get('audio');
  if (!chatId.success || !(archivo instanceof Blob) || archivo.size === 0) return { ok: false, error: 'No se pudo leer el audio.' };
  if (archivo.size > MAX_AUDIO_BYTES) return { ok: false, error: 'El audio es demasiado largo.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  try {
    return await enviarAudioComoHumano(chatId.data, Buffer.from(await archivo.arrayBuffer()), archivo.type);
  } catch (falla) {
    console.error('[chats] falló el envío de audio', detalleError(falla));
    return { ok: false, error: 'No se pudo enviar. Revisá que el WhatsApp esté conectado.' };
  }
}

const FallaMicrofono = z.object({ error: z.string().max(80), falta: z.string().max(20), navegador: z.string().max(160) });

// Sin esto, un micrófono que no graba en el teléfono de Santi no deja ningún rastro en el servidor.
export async function reportarFallaMicrofono(entrada: unknown): Promise<void> {
  const datos = FallaMicrofono.safeParse(entrada);
  const sesion = await exigirEquipo();
  if (!datos.success || !sesion.ok) return;
  console.error('[chats] el micrófono no grabó', datos.data);
}

const ArchivosEntrada = z
  .array(z.object({ nombre: z.string().max(255), tamano: z.number().int().positive().max(MAX_ADJUNTO_BYTES) }))
  .min(1)
  .max(MAX_ADJUNTOS);

export async function prepararSubidas(
  chatId: string,
  archivos: { nombre: string; tamano: number }[],
): Promise<Resultado<{ subidas: { path: string; url: string }[] }>> {
  const id = Id.safeParse(chatId);
  if (!id.success) return MAL_ID;
  const lista = ArchivosEntrada.safeParse(archivos);
  if (!lista.success) return { ok: false, error: `Podés mandar hasta ${MAX_ADJUNTOS} archivos de 25 MB cada uno.` };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  try {
    return await prepararSubidasComoHumano(id.data, lista.data);
  } catch (falla) {
    console.error('[chats] falló la preparación de subidas', detalleError(falla));
    return { ok: false, error: 'No se pudo preparar el envío. Probá de nuevo.' };
  }
}

const ArchivoEntrada = z.object({
  chatId: Id,
  path: z.string().max(200),
  mime: z.string().max(120),
  nombre: z.string().max(255),
  tamano: z.number().int().positive().max(MAX_ADJUNTO_BYTES),
  caption: z.string().max(4000).nullable(),
});

export async function enviarArchivo(
  datos: z.input<typeof ArchivoEntrada>,
): Promise<{ ok: true; id: string } | { ok: false; error: string; id?: string }> {
  const valido = ArchivoEntrada.safeParse(datos);
  if (!valido.success) return { ok: false, error: 'No se pudo leer el archivo.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { chatId, ...archivo } = valido.data;
  try {
    return await enviarArchivoComoHumano(chatId, archivo);
  } catch (falla) {
    console.error('[chats] falló el envío de un archivo', detalleError(falla));
    return { ok: false, error: 'No se pudo enviar. Revisá que el WhatsApp esté conectado.' };
  }
}

const NotaEntrada = z.object({
  mensajeId: Id,
  porQue: z
    .string()
    .trim()
    .min(1, 'Contale qué no te gustó de la respuesta.')
    .max(1500, 'Dejalo en menos de 1500 letras.'),
  como: z.string().trim().max(2000, 'Dejalo en menos de 2000 letras.'),
});

export async function guardarNota(mensajeId: string, porQue: string, como: string): Promise<Resultado<{ nota: NotaVista }>> {
  const datos = NotaEntrada.safeParse({ mensajeId, porQue, como });
  if (!datos.success) return { ok: false, error: datos.error.issues[0]?.message ?? 'Revisá lo que escribiste.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { supabase, nombre } = sesion;

  // La copia de la respuesta y el chat salen de la base: si vinieran del navegador,
  // una nota podría enseñarle al bot algo que nunca dijo.
  const { data: mensaje, error: errorMensaje } = await supabase
    .from('fg_mensajes')
    .select('id,chat_id,autor,texto,transcripcion')
    .eq('id', datos.data.mensajeId)
    .maybeSingle();
  if (errorMensaje || !mensaje) return { ok: false, error: 'No encontramos ese mensaje.' };
  if (mensaje.autor !== 'bot') return { ok: false, error: 'Sólo se pueden corregir respuestas del bot.' };
  const respuesta = ((mensaje.texto ?? mensaje.transcripcion ?? '') as string).trim().slice(0, 4000);
  if (!respuesta) return { ok: false, error: 'Ese mensaje no tiene texto para corregir.' };

  const { data: nota, error } = await supabase
    .from('fg_notas')
    .insert({
      mensaje_id: mensaje.id,
      chat_id: mensaje.chat_id,
      respuesta,
      por_que: datos.data.porQue,
      como: datos.data.como || null,
      autor: nombre,
    })
    .select('id,mensaje_id,chat_id,respuesta,por_que,como,activa,autor,creado')
    .single();
  if (error || !nota) return { ok: false, error: 'No pudimos guardar la nota. Probá de nuevo.' };

  return { ok: true, nota: nota as NotaVista };
}

export async function desactivarNota(notaId: string): Promise<Resultado> {
  const id = Id.safeParse(notaId);
  if (!id.success) return { ok: false, error: 'No encontramos esa nota.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { error } = await sesion.supabase
    .from('fg_notas')
    .update({ activa: false, desactivada: new Date().toISOString() })
    .eq('id', id.data);
  if (error) return { ok: false, error: 'No pudimos sacarla. Probá de nuevo.' };
  return { ok: true };
}

const NotaRetomar = z.string().trim().max(500);

// Una fecha por chat: ese día, entre las 10 y las 20, el bot le escribe con lo que pidió Claudia.
export async function agendarRetomar(chatId: string, fecha: string | null, nota: string | null): Promise<Resultado> {
  const datos = z.object({ fecha: Dia.nullable(), nota: NotaRetomar.nullable() }).safeParse({ fecha, nota });
  if (!datos.success) return { ok: false, error: 'Revisá la fecha y el mensaje.' };
  if (datos.data.fecha && datos.data.fecha <= hoyEnArgentina(new Date())) return { ok: false, error: 'Elegí un día a partir de mañana.' };
  return actualizarChat(chatId, {
    retomar_el: datos.data.fecha,
    retomar_nota: datos.data.fecha ? datos.data.nota || null : null,
  });
}

export async function eliminarMensaje(mensajeId: string): Promise<Resultado> {
  const id = Id.safeParse(mensajeId);
  if (!id.success) return { ok: false, error: 'No encontramos ese mensaje.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { data, error } = await supabaseAdmin()
    .from('fg_mensajes')
    .update({ borrado_at: new Date().toISOString() })
    .eq('id', id.data)
    .neq('autor', 'cliente')
    .eq('estado', 'ok')
    .not('wa_id', 'is', null)
    .is('borrado_at', null)
    .gt('creado', new Date(Date.now() - VENTANA_BORRADO_MS).toISOString())
    .select('id');
  if (error) return { ok: false, error: 'No pudimos eliminar el mensaje. Probá de nuevo.' };
  if (!data?.length) return { ok: false, error: 'Este mensaje ya no se puede eliminar.' };
  after(async () => {
    await new Promise((listo) => setTimeout(listo, ESPERA_DESHACER_MS));
    await revocarBorrados(id.data).catch((falla) => console.error('[borrar] falló la revocación', { mensajeId: id.data, ...detalleError(falla) }));
  });
  return { ok: true };
}

export async function recuperarMensaje(mensajeId: string): Promise<Resultado> {
  const id = Id.safeParse(mensajeId);
  if (!id.success) return { ok: false, error: 'No encontramos ese mensaje.' };
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  const { data, error } = await supabaseAdmin()
    .from('fg_mensajes')
    .update({ borrado_at: null })
    .eq('id', id.data)
    .is('borrado_wa_at', null)
    .select('id');
  if (error || !data?.length) return { ok: false, error: 'Ya se eliminó en WhatsApp, no se puede deshacer.' };
  return { ok: true };
}

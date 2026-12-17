import 'server-only';
import { SOLO_ESCUCHAR } from '@/lib/bot/modo';
import { pulir } from '@/lib/bot/pulir';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { tipoParaBucket } from '@/lib/media';
import { formatoDeAudio, MAX_AUDIO_BYTES } from '@/lib/audio-formato';
export { MAX_AUDIO_BYTES };
import { MAX_ADJUNTO_BYTES, extensionDe, mimeBase, nombreLimpio, rutaDelChat, tipoDeAdjunto } from '@/lib/adjuntos';
import { BUCKET } from '@/lib/tipos';
import type { Autor, Chat, TipoMensaje } from '@/lib/tipos';
import { detalleError, enviarAudio, enviarMedia, enviarTexto, mensajeDeEnvio } from '@/lib/evolution';

const MAX_TEXTO = 4000;

type Destino = Pick<Chat, 'id' | 'jid' | 'telefono'> & Partial<Pick<Chat, 'nombre'>>;

type Saliente = {
  autor: Exclude<Autor, 'cliente'>;
  tipo: TipoMensaje;
  texto?: string;
  media?: { path: string; mime: string | null; nombre: string | null };
  mandar: (numero: string) => Promise<string | null>;
};

export type ResultadoEnvio = { ok: true; id: string } | { ok: false; error: string; id?: string };

// Se guarda antes de enviar: cuando vuelve el eco por el webhook, la fila ya existe y
// un mensaje propio no se puede confundir con Claudia escribiendo desde el teléfono.
export async function registrarYEnviar(chat: Destino, saliente: Saliente): Promise<ResultadoEnvio> {
  if (saliente.autor === 'bot' && SOLO_ESCUCHAR) {
    console.error('[enviar] se frenó un envío del bot: el número está en solo escuchar', { chatId: chat.id });
    return { ok: false, error: 'El bot está en solo escuchar' };
  }
  const db = supabaseAdmin();
  const { data, error } = await db
    .from('fg_mensajes')
    .insert({
      chat_id: chat.id,
      autor: saliente.autor,
      tipo: saliente.tipo,
      texto: saliente.texto ?? null,
      media_path: saliente.media?.path ?? null,
      media_mime: saliente.media?.mime ?? null,
      media_nombre: saliente.media?.nombre ?? null,
      estado: 'enviando',
    })
    .select('id')
    .single();
  if (error || !data) {
    console.error('[enviar] no pude guardar el saliente', { chatId: chat.id, codigo: error?.code });
    return { ok: false, error: 'No se pudo guardar el mensaje' };
  }

  try {
    const waId = await saliente.mandar(chat.telefono ?? chat.jid);
    const { error: errorUpdate } = await db.from('fg_mensajes').update({ wa_id: waId, estado: 'ok', error: null }).eq('id', data.id);
    if (errorUpdate) console.error('[enviar] no pude confirmar el saliente', { mensajeId: data.id, codigo: errorUpdate.code });
    return { ok: true, id: data.id };
  } catch (falla) {
    const legible = mensajeDeEnvio(falla);
    console.error('[enviar] falló el envío', { chatId: chat.id, mensajeId: data.id, ...detalleError(falla) });
    await db.from('fg_mensajes').update({ estado: 'error', error: legible }).eq('id', data.id);
    return { ok: false, error: legible, id: data.id };
  }
}

export function enviarTextoDelBot(chat: Destino, texto: string, delayMs: number): Promise<ResultadoEnvio> {
  const limpio = pulir(texto, chat.nombre);
  return registrarYEnviar(chat, {
    autor: 'bot',
    tipo: 'texto',
    texto: limpio,
    mandar: (numero) => enviarTexto(numero, limpio, delayMs),
  });
}

export function enviarAudioDelBot(
  chat: Destino,
  audio: { base64: string; path: string; mime: string | null; nombre: string | null },
  delayMs: number,
): Promise<ResultadoEnvio> {
  return registrarYEnviar(chat, {
    autor: 'bot',
    tipo: 'audio',
    media: { path: audio.path, mime: audio.mime, nombre: audio.nombre },
    mandar: (numero) => enviarAudio(numero, audio.base64, delayMs),
  });
}

export function enviarMediaDelBot(
  chat: Destino,
  medio: { tipo: 'imagen' | 'video'; path: string; mime: string; caption: string | null },
  urlFirmada: () => Promise<string>,
  delayMs: number,
): Promise<ResultadoEnvio> {
  const nombre = medio.path.split('/').pop() ?? medio.path;
  const caption = medio.caption ? pulir(medio.caption, chat.nombre) : undefined;
  return registrarYEnviar(chat, {
    autor: 'bot',
    tipo: medio.tipo,
    texto: caption,
    media: { path: medio.path, mime: medio.mime, nombre },
    mandar: async (numero) =>
      enviarMedia(
        numero,
        { tipo: medio.tipo === 'imagen' ? 'image' : 'video', url: await urlFirmada(), mime: medio.mime, nombre, ...(caption ? { caption } : {}) },
        delayMs,
      ),
  });
}

export function apagarBotPorHumano() {
  return {
    bot_activo: false,
    atencion: false,
    atencion_motivo: null,
    saludo_enviado: true,
    pendiente: false,
    pendiente_desde: null,
    atendido_hasta: new Date().toISOString(),
  };
}

export async function enviarComoHumano(chatId: string, texto: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const limpio = texto.trim();
  if (!limpio) return { ok: false, error: 'El mensaje está vacío' };
  if (limpio.length > MAX_TEXTO) return { ok: false, error: 'El mensaje es demasiado largo' };

  const db = supabaseAdmin();
  const { data: chat, error } = await db.from('fg_chats').select('id, jid, telefono').eq('id', chatId).maybeSingle();
  if (error) {
    console.error('[enviar] no pude leer el chat', { chatId, codigo: error.code });
    return { ok: false, error: 'No se pudo leer el chat' };
  }
  if (!chat) return { ok: false, error: 'Ese chat ya no existe' };

  const { data: config } = await db.from('fg_config').select('wa_estado').eq('id', 1).maybeSingle();
  if (config?.wa_estado !== 'conectado') return { ok: false, error: 'WhatsApp no está conectado' };

  // Antes de enviar: si el bot está en medio de un turno, tiene que ver que Claudia ya entró.
  const { error: errorChat } = await db.from('fg_chats').update(apagarBotPorHumano()).eq('id', chatId);
  if (errorChat) {
    console.error('[enviar] no pude apagar el bot del chat', { chatId, codigo: errorChat.code });
    return { ok: false, error: 'No se pudo tomar la charla' };
  }

  const resultado = await registrarYEnviar(chat as Destino, {
    autor: 'humano',
    tipo: 'texto',
    texto: limpio,
    mandar: (numero) => enviarTexto(numero, limpio),
  });
  return resultado.ok ? { ok: true } : resultado;
}


// Un audio grabado en el panel: se guarda en el bucket para que el chat lo muestre igual que
// los demás, y Evolution lo convierte a nota de voz al mandarlo.
export async function enviarAudioComoHumano(
  chatId: string,
  audio: Buffer,
  mimeCrudo: string,
): Promise<{ ok: true; id: string } | { ok: false; error: string; id?: string }> {
  if (audio.length === 0) return { ok: false, error: 'El audio está vacío' };
  const formato = formatoDeAudio(audio, mimeCrudo);
  if (!formato) {
    console.error('[enviar] formato de audio desconocido', { chatId, mime: mimeCrudo.slice(0, 60), bytes: audio.length });
    return { ok: false, error: 'Ese formato de audio no se puede enviar' };
  }
  if (audio.length > MAX_AUDIO_BYTES) return { ok: false, error: 'El audio es demasiado largo' };
  const { mime, extension } = formato;

  const db = supabaseAdmin();
  const { data: chat, error } = await db.from('fg_chats').select('id, jid, telefono').eq('id', chatId).maybeSingle();
  if (error) {
    console.error('[enviar] no pude leer el chat', { chatId, codigo: error.code });
    return { ok: false, error: 'No se pudo leer el chat' };
  }
  if (!chat) return { ok: false, error: 'Ese chat ya no existe' };

  const { data: config } = await db.from('fg_config').select('wa_estado').eq('id', 1).maybeSingle();
  if (config?.wa_estado !== 'conectado') return { ok: false, error: 'WhatsApp no está conectado' };

  const nombre = `${crypto.randomUUID()}.${extension}`;
  const path = `salientes/${chatId}/${nombre}`;
  const { error: errorSubida } = await db.storage.from(BUCKET).upload(path, audio, { contentType: tipoParaBucket(mime), upsert: false });
  if (errorSubida) {
    console.error('[enviar] no pude subir el audio', { chatId, nombre: errorSubida.name });
    return { ok: false, error: 'No se pudo guardar el audio' };
  }

  const { error: errorChat } = await db.from('fg_chats').update(apagarBotPorHumano()).eq('id', chatId);
  if (errorChat) {
    console.error('[enviar] no pude apagar el bot del chat', { chatId, codigo: errorChat.code });
    return { ok: false, error: 'No se pudo tomar la charla' };
  }

  const base64 = audio.toString('base64');
  return registrarYEnviar(chat as Destino, {
    autor: 'humano',
    tipo: 'audio',
    media: { path, mime, nombre },
    mandar: (numero) => enviarAudio(numero, base64),
  });
}

type Subida = { path: string; url: string };

// El archivo va directo del navegador al bucket: por la función de Vercel no pasa más de 4,5 MB.
export async function prepararSubidasComoHumano(
  chatId: string,
  archivos: { nombre: string; tamano: number }[],
): Promise<{ ok: true; subidas: Subida[] } | { ok: false; error: string }> {
  if (archivos.some((a) => a.tamano > MAX_ADJUNTO_BYTES)) return { ok: false, error: 'Cada archivo puede pesar hasta 25 MB.' };
  const db = supabaseAdmin();
  const { data: chat } = await db.from('fg_chats').select('id').eq('id', chatId).maybeSingle();
  if (!chat) return { ok: false, error: 'Ese chat ya no existe' };

  const subidas: Subida[] = [];
  for (const archivo of archivos) {
    const path = `salientes/${chatId}/${crypto.randomUUID()}.${extensionDe(archivo.nombre)}`;
    const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data) {
      console.error('[enviar] no pude preparar la subida', { chatId, nombre: error?.name });
      return { ok: false, error: 'No se pudo preparar el envío' };
    }
    subidas.push({ path, url: data.signedUrl });
  }
  return { ok: true, subidas };
}

export async function enviarArchivoComoHumano(
  chatId: string,
  archivo: { path: string; mime: string; nombre: string; tamano: number; caption: string | null },
): Promise<{ ok: true; id: string } | { ok: false; error: string; id?: string }> {
  if (!rutaDelChat(archivo.path, chatId)) return { ok: false, error: 'No se pudo leer el archivo' };
  const db = supabaseAdmin();
  const { data: chat, error } = await db.from('fg_chats').select('id, jid, telefono').eq('id', chatId).maybeSingle();
  if (error) {
    console.error('[enviar] no pude leer el chat', { chatId, codigo: error.code });
    return { ok: false, error: 'No se pudo leer el chat' };
  }
  if (!chat) return { ok: false, error: 'Ese chat ya no existe' };

  const { data: config } = await db.from('fg_config').select('wa_estado').eq('id', 1).maybeSingle();
  if (config?.wa_estado !== 'conectado') return { ok: false, error: 'WhatsApp no está conectado' };

  // Si la subida no terminó, el objeto no existe y la firma falla: no sale un mensaje vacío.
  const { data: firmada, error: errorFirma } = await db.storage.from(BUCKET).createSignedUrl(archivo.path, 900);
  if (errorFirma || !firmada) return { ok: false, error: 'El archivo no terminó de subirse. Probá de nuevo.' };

  const { error: errorChat } = await db.from('fg_chats').update(apagarBotPorHumano()).eq('id', chatId);
  if (errorChat) {
    console.error('[enviar] no pude apagar el bot del chat', { chatId, codigo: errorChat.code });
    return { ok: false, error: 'No se pudo tomar la charla' };
  }

  const mime = mimeBase(archivo.mime) || 'application/octet-stream';
  const tipo = tipoDeAdjunto(mime, archivo.tamano);
  const nombre = nombreLimpio(archivo.nombre);
  const caption = archivo.caption?.trim().slice(0, MAX_TEXTO) || null;
  return registrarYEnviar(chat as Destino, {
    autor: 'humano',
    tipo,
    texto: caption ?? undefined,
    media: { path: archivo.path, mime, nombre },
    mandar: (numero) =>
      enviarMedia(numero, {
        tipo: tipo === 'imagen' ? 'image' : tipo === 'video' ? 'video' : 'document',
        url: firmada.signedUrl,
        mime,
        nombre,
        ...(caption ? { caption } : {}),
      }),
  });
}

// Lo comparten el panel (elegir y subir) y el servidor (validar y mandar).

export const MAX_ADJUNTO_BYTES = 26_214_400;
// WhatsApp no reproduce como video uno de más de 16 MB: pasa como documento, que sí llega.
export const MAX_VIDEO_BYTES = 16 * 1024 * 1024;
export const MAX_ADJUNTOS = 10;

export type TipoAdjunto = 'imagen' | 'video' | 'documento';

const IMAGENES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VIDEOS = new Set(['video/mp4', 'video/3gpp', 'video/quicktime']);
// Lo que el bucket acepta con su tipo real; el resto se guarda como octet-stream.
const DEL_BUCKET = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']);

export function mimeBase(mime: string): string {
  return mime.split(';')[0].trim().toLowerCase();
}

export function tipoDeAdjunto(mime: string, tamano: number): TipoAdjunto {
  const base = mimeBase(mime);
  if (IMAGENES.has(base)) return 'imagen';
  if (VIDEOS.has(base) && tamano <= MAX_VIDEO_BYTES) return 'video';
  return 'documento';
}

export function tipoParaSubir(mime: string): string {
  const base = mimeBase(mime);
  if (DEL_BUCKET.has(base) || base.startsWith('audio/') || base.startsWith('video/')) return base;
  return 'application/octet-stream';
}

export function extensionDe(nombre: string): string {
  const punto = nombre.lastIndexOf('.');
  if (punto <= 0 || punto === nombre.length - 1) return 'bin';
  const ext = nombre.slice(punto + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
  return ext.slice(0, 8) || 'bin';
}

export function nombreLimpio(nombre: string): string {
  const limpio = nombre.replace(/[\\/\u0000-\u001f]/g, '').trim();
  return (limpio || 'archivo').slice(0, 120);
}

const RUTA = /^salientes\/([0-9a-f-]{36})\/[0-9a-f-]{36}\.[a-z0-9]{1,8}$/;

export function rutaDelChat(path: string, chatId: string): boolean {
  const m = RUTA.exec(path);
  return Boolean(m && m[1] === chatId);
}

export function pesoLindo(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

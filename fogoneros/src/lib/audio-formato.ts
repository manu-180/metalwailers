// Por una función de Vercel no pasan más de 4,5 MB de cuerpo.
export const MAX_AUDIO_BYTES = 4 * 1024 * 1024;

export type FormatoAudio = { mime: string; extension: string };

const POR_MIME: Record<string, FormatoAudio> = {
  'audio/webm': { mime: 'audio/webm', extension: 'webm' },
  'audio/ogg': { mime: 'audio/ogg', extension: 'ogg' },
  'audio/opus': { mime: 'audio/ogg', extension: 'ogg' },
  'audio/mp4': { mime: 'audio/mp4', extension: 'm4a' },
  'audio/m4a': { mime: 'audio/mp4', extension: 'm4a' },
  'audio/x-m4a': { mime: 'audio/mp4', extension: 'm4a' },
  'audio/aac': { mime: 'audio/aac', extension: 'aac' },
  'audio/x-aac': { mime: 'audio/aac', extension: 'aac' },
  'audio/mpeg': { mime: 'audio/mpeg', extension: 'mp3' },
  'audio/mp3': { mime: 'audio/mpeg', extension: 'mp3' },
  'audio/3gpp': { mime: 'audio/3gpp', extension: '3gp' },
  'audio/3gpp2': { mime: 'audio/3gpp', extension: '3gp' },
  'audio/amr': { mime: 'audio/amr', extension: 'amr' },
  'audio/amr-wb': { mime: 'audio/amr', extension: 'amr' },
  'audio/wav': { mime: 'audio/wav', extension: 'wav' },
  'audio/x-wav': { mime: 'audio/wav', extension: 'wav' },
  'audio/wave': { mime: 'audio/wav', extension: 'wav' },
  'video/webm': { mime: 'audio/webm', extension: 'webm' },
  'video/mp4': { mime: 'audio/mp4', extension: 'm4a' },
};

function porContenido(b: Uint8Array): FormatoAudio | null {
  const ascii = (desde: number, largo: number) => String.fromCharCode(...b.subarray(desde, desde + largo));
  if (b.length < 12) return null;
  if (ascii(0, 4) === 'OggS') return POR_MIME['audio/ogg'];
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return POR_MIME['audio/webm'];
  if (ascii(4, 4) === 'ftyp') return ascii(8, 3) === '3gp' ? POR_MIME['audio/3gpp'] : POR_MIME['audio/mp4'];
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') return POR_MIME['audio/wav'];
  if (ascii(0, 5) === '#!AMR') return POR_MIME['audio/amr'];
  if (ascii(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) {
    return (b[1] & 0x06) === 0 ? POR_MIME['audio/aac'] : POR_MIME['audio/mpeg'];
  }
  return null;
}

// El grabador de cada teléfono declara el tipo a su manera (audio/m4a, vacío, octet-stream):
// los bytes mandan sobre lo que dice el navegador, y el mime declarado queda de respaldo.
export function formatoDeAudio(contenido: Uint8Array, mimeDeclarado: string): FormatoAudio | null {
  const base = mimeDeclarado.split(';')[0].trim().toLowerCase();
  return porContenido(contenido) ?? POR_MIME[base] ?? null;
}

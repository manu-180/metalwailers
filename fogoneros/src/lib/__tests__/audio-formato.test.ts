import { describe, expect, it } from 'vitest';
import { formatoDeAudio } from '@/lib/audio-formato';

const bytes = (cabeza: number[] | string) => {
  const b = new Uint8Array(32);
  b.set(typeof cabeza === 'string' ? [...cabeza].map((c) => c.charCodeAt(0)) : cabeza);
  return b;
};

describe('formatoDeAudio', () => {
  it('reconoce lo que graba Chrome y Safari aunque el tipo venga con codecs', () => {
    expect(formatoDeAudio(bytes([0x1a, 0x45, 0xdf, 0xa3]), 'audio/webm;codecs=opus')).toEqual({ mime: 'audio/webm', extension: 'webm' });
    expect(formatoDeAudio(bytes('\0\0\0\x1cftypM4A '), 'audio/mp4')).toEqual({ mime: 'audio/mp4', extension: 'm4a' });
  });

  it('los bytes mandan cuando el grabador del teléfono declara mal el tipo', () => {
    expect(formatoDeAudio(bytes('OggS'), '')).toEqual({ mime: 'audio/ogg', extension: 'ogg' });
    expect(formatoDeAudio(bytes('\0\0\0\x18ftypmp42'), 'application/octet-stream')).toEqual({ mime: 'audio/mp4', extension: 'm4a' });
    expect(formatoDeAudio(bytes('\0\0\0\x18ftyp3gp4'), 'audio/m4a')).toEqual({ mime: 'audio/3gpp', extension: '3gp' });
    expect(formatoDeAudio(bytes('#!AMR\n'), '')).toEqual({ mime: 'audio/amr', extension: 'amr' });
    expect(formatoDeAudio(bytes([0xff, 0xf1, 0x50]), '')).toEqual({ mime: 'audio/aac', extension: 'aac' });
    expect(formatoDeAudio(bytes([0xff, 0xfb, 0x90]), '')).toEqual({ mime: 'audio/mpeg', extension: 'mp3' });
  });

  it('acepta los alias que usan algunos Android', () => {
    expect(formatoDeAudio(bytes([1, 2, 3]), 'audio/m4a')?.extension).toBe('m4a');
    expect(formatoDeAudio(bytes([1, 2, 3]), 'audio/x-wav')?.mime).toBe('audio/wav');
  });

  it('rechaza lo que no es audio', () => {
    expect(formatoDeAudio(bytes('<html>'), 'text/html')).toBeNull();
    expect(formatoDeAudio(bytes([1, 2, 3]), '')).toBeNull();
  });
});

import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => ({ from: () => { throw new Error('no debería tocar la base'); } }) }));

import { enviarAudioComoHumano, MAX_AUDIO_BYTES } from '@/lib/enviar';

describe('enviarAudioComoHumano', () => {
  it('rechaza formatos que no son de audio', async () => {
    const r = await enviarAudioComoHumano('c', Buffer.from('x'), 'text/html');
    expect(r).toEqual({ ok: false, error: 'Ese formato de audio no se puede enviar' });
  });

  it('rechaza un audio vacío o demasiado largo antes de tocar la base', async () => {
    expect((await enviarAudioComoHumano('c', Buffer.alloc(0), 'audio/webm;codecs=opus')).ok).toBe(false);
    expect((await enviarAudioComoHumano('c', Buffer.alloc(MAX_AUDIO_BYTES + 1), 'audio/webm')).ok).toBe(false);
  });
});

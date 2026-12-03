import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => ({}) }));
const { esDeLaWeb } = await import('../chats');

describe('esDeLaWeb', () => {
  it('reconoce el mensaje armado por los botones de la web', () => {
    expect(esDeLaWeb({ fromMe: false, texto: 'Hola! Vengo de la web de Fogoneros MW y quiero consultar' })).toBe(true);
  });

  it('no marca charlas comunes ni mensajes nuestros', () => {
    expect(esDeLaWeb({ fromMe: false, texto: 'Hola, precio del full 80?' })).toBe(false);
    expect(esDeLaWeb({ fromMe: true, texto: 'Vengo de la web' })).toBe(false);
    expect(esDeLaWeb({ fromMe: false, texto: null })).toBe(false);
  });
});

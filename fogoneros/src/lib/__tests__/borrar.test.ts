import { beforeEach, describe, expect, it, vi } from 'vitest';

type Fila = { id: string; wa_id: string | null; borrado_at: string | null; borrado_wa_at: string | null; fg_chats: { jid: string } | null };

const h = vi.hoisted(() => ({ filas: [] as Fila[], borrar: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/evolution', () => ({ borrarParaTodos: h.borrar, detalleError: () => ({}) }));
vi.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: () => ({
    from: () => {
      let cambio: Partial<Fila> | null = null;
      let id: string | null = null;
      const q = {
        select: () => q,
        not: () => q,
        is: () => q,
        lt: () => q,
        limit: () => q,
        update: (c: Partial<Fila>) => ((cambio = c), q),
        eq: (_col: string, v: string) => ((id = v), q),
        then: (listo: (r: unknown) => void) => {
          if (cambio) {
            h.filas.filter((f) => f.id === id).forEach((f) => Object.assign(f, cambio));
            return listo({ error: null });
          }
          const pendientes = h.filas.filter((f) => f.borrado_at && !f.borrado_wa_at && (!id || f.id === id));
          return listo({ data: pendientes, error: null });
        },
      };
      return q;
    },
  }),
}));

import { revocarBorrados } from '../borrar';

const viejo = new Date(Date.now() - 60_000).toISOString();

beforeEach(() => {
  h.borrar.mockReset();
  h.filas = [];
});

describe('revocarBorrados', () => {
  it('le pide a WhatsApp que lo revoque y lo deja confirmado', async () => {
    h.filas = [{ id: 'a', wa_id: 'W1', borrado_at: viejo, borrado_wa_at: null, fg_chats: { jid: '549111@s.whatsapp.net' } }];
    expect(await revocarBorrados()).toBe(1);
    expect(h.borrar).toHaveBeenCalledWith('549111@s.whatsapp.net', 'W1');
    expect(h.filas[0].borrado_wa_at).not.toBeNull();
  });

  it('si WhatsApp no lo revoca, el mensaje vuelve a verse', async () => {
    h.borrar.mockRejectedValue(new Error('400'));
    h.filas = [{ id: 'a', wa_id: 'W1', borrado_at: viejo, borrado_wa_at: null, fg_chats: { jid: '549111@s.whatsapp.net' } }];
    expect(await revocarBorrados()).toBe(0);
    expect(h.filas[0].borrado_at).toBeNull();
    expect(h.filas[0].borrado_wa_at).toBeNull();
  });

  it('sin wa_id no llama a WhatsApp y lo devuelve', async () => {
    h.filas = [{ id: 'a', wa_id: null, borrado_at: viejo, borrado_wa_at: null, fg_chats: { jid: 'x@s.whatsapp.net' } }];
    await revocarBorrados();
    expect(h.borrar).not.toHaveBeenCalled();
    expect(h.filas[0].borrado_at).toBeNull();
  });
});

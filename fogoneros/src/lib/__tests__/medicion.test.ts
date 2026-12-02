import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearDoble, type Doble } from '../bot/__tests__/doble-supabase';

const h = vi.hoisted(() => ({ doble: null as unknown, leer: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => h.doble }));

import { leerParaMedir } from '../medicion';

let d: Doble;
const AHORA = Date.parse('2026-12-01T15:00:00.000Z');

beforeEach(() => {
  d = crearDoble();
  h.doble = d;
});

describe('leerParaMedir', () => {
  it('usa la hora de WhatsApp antes que la del webhook y no expone teléfonos ni nombres', async () => {
    const chat = d.chat({ origen: 'instagram' });
    d.mensaje(chat.id as string, { autor: 'cliente', texto: 'Hola, quiero info del fogonero', creado: '2026-12-01T14:10:00.000Z', wa_at: '2026-12-01T14:00:00.000Z' });
    d.mensaje(chat.id as string, { autor: 'humano', texto: 'hola!', creado: '2026-12-01T14:05:00.000Z', wa_at: null });
    const r = await leerParaMedir(AHORA);
    expect(r.mensajes).toEqual([
      { chat_id: chat.id, autor: 'cliente', at: '2026-12-01T14:00:00.000Z' },
      { chat_id: chat.id, autor: 'humano', at: '2026-12-01T14:05:00.000Z' },
    ]);
    expect(r.chats).toEqual([{ id: chat.id, origen: 'instagram', primer_texto: 'Hola, quiero info del fogonero' }]);
    expect(JSON.stringify(r)).not.toContain('5491155550000');
    expect(JSON.stringify(r)).not.toContain('Juan');
    expect(r.estado.solo_escuchar).toBe(false);
  });

  it('deja afuera lo de hace más de 30 días y recorta el primer texto', async () => {
    const chat = d.chat();
    d.mensaje(chat.id as string, { creado: '2026-10-01T10:00:00.000Z', texto: 'viejo' });
    d.mensaje(chat.id as string, { creado: '2026-12-01T10:00:00.000Z', texto: 'x'.repeat(200) });
    const r = await leerParaMedir(AHORA);
    expect(r.mensajes).toHaveLength(1);
    expect(r.chats[0].primer_texto).toHaveLength(80);
  });
});

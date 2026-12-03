import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const rpc = vi.fn(async () => ({ data: true, error: null }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => ({ rpc }) }));
const enviarMediaDelBot = vi.fn(async () => ({ ok: true }));
const enviarTextoDelBot = vi.fn(async () => ({ ok: true }));
vi.mock('@/lib/enviar', () => ({ enviarMediaDelBot, enviarTextoDelBot }));
const { elegirMedios, mandarProducto } = await import('../catalogo');
const { LINKS_DE_COMPRA } = await import('../modo');

const m = (tipo: 'imagen' | 'video', orden: number) => ({ tipo, path: `catalogo/${orden}`, mime: 'image/jpeg', orden });

describe('elegirMedios', () => {
  const medios = [m('imagen', 1), m('imagen', 2), m('imagen', 3), m('imagen', 4), m('video', 9)];

  it('sin tope manda todo', () => {
    expect(elegirMedios(medios, Infinity)).toHaveLength(5);
  });

  it('con tope deja la ficha, las primeras fotos y siempre el video', () => {
    expect(elegirMedios(medios, 3).map((x) => x.orden)).toEqual([1, 2, 9]);
  });

  it('sin video recorta sólo fotos', () => {
    expect(elegirMedios(medios.slice(0, 4), 3).map((x) => x.orden)).toEqual([1, 2, 3]);
  });
});

describe('link de compra', () => {
  const chat = { id: 'c1', jid: '549@s.whatsapp.net', telefono: '549' };
  const producto = { clave: 'full-80', nombre: 'Combo Full 80', link: 'https://web/full-80', medios: [m('imagen', 1)] };
  const nada = async () => {};

  it('apagado mientras la web no cobre', () => {
    expect(LINKS_DE_COMPRA).toBe(false);
  });

  it('sin link manda sólo los medios', async () => {
    enviarTextoDelBot.mockClear();
    expect(await mandarProducto(chat, producto, nada)).toBe('enviado');
    expect(enviarMediaDelBot).toHaveBeenCalled();
    expect(enviarTextoDelBot).not.toHaveBeenCalled();
  });

  it('prendido manda el link después de los medios', async () => {
    enviarTextoDelBot.mockClear();
    await mandarProducto(chat, producto, nada, Infinity, true);
    expect(enviarTextoDelBot).toHaveBeenCalledWith(chat, expect.stringContaining('https://web/full-80'), expect.any(Number));
  });
});

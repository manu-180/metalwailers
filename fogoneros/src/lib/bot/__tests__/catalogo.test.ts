import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => ({}) }));
vi.mock('@/lib/enviar', () => ({ enviarMediaDelBot: vi.fn(), enviarTextoDelBot: vi.fn() }));
const { elegirMedios } = await import('../catalogo');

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

import { describe, expect, it, vi } from 'vitest';
import { cambiosDeLectura, type Leida } from '../interes';
import { linkDeResena, PLACE_ID_GOOGLE, textoDeResena } from '../resena';
import { pulir } from '../pulir';

vi.mock('server-only', () => ({}));

const ahora = new Date('2026-12-17T15:00:00Z');
const base = {
  id: 'c1', ultimo_at: '2026-12-17T14:00:00Z', interes: null, interes_hasta: null, venta_at: null,
  venta_sugerida_at: null, venta_sugerida_no_at: null, resena_lista_at: null, resena_pedida_at: null,
};
const leida = (o: Partial<Leida> = {}): Leida => ({ lectura: 'negociando', motivo: 'pidió el alias', ventaCerrada: false, ventaMotivo: null, pedirResena: false, ...o });

describe('venta sugerida', () => {
  it('la anota cuando la charla parece cerrada', () => {
    const c = cambiosDeLectura(base, leida({ ventaCerrada: true, ventaMotivo: 'mandó el comprobante' }), ahora, true);
    expect(c.venta_sugerida_at).toBe(ahora.toISOString());
    expect(c.venta_sugerida_motivo).toBe('mandó el comprobante');
  });
  it('no la repite si ya está sugerida y nadie dijo todavía no', () => {
    const c = cambiosDeLectura({ ...base, venta_sugerida_at: '2026-12-17T10:00:00Z' }, leida({ ventaCerrada: true }), ahora, true);
    expect(c.venta_sugerida_at).toBeUndefined();
  });
  it('vuelve a sugerirla después de un "todavía no" si otra vez parece cerrada', () => {
    const c = cambiosDeLectura({ ...base, venta_sugerida_at: '2026-12-17T10:00:00Z', venta_sugerida_no_at: '2026-12-17T11:00:00Z' }, leida({ ventaCerrada: true }), ahora, true);
    expect(c.venta_sugerida_at).toBe(ahora.toISOString());
  });
  it('en una charla ya vendida no toca interés ni sugerencia', () => {
    const c = cambiosDeLectura({ ...base, venta_at: '2026-12-16T10:00:00Z' }, leida({ ventaCerrada: true }), ahora, true);
    expect(c).toEqual({});
  });
});

describe('reseña', () => {
  it('queda lista cuando terminó bien, una sola vez', () => {
    expect(cambiosDeLectura(base, leida({ pedirResena: true }), ahora, true).resena_lista_at).toBe(ahora.toISOString());
    expect(cambiosDeLectura({ ...base, resena_pedida_at: '2026-12-10T10:00:00Z' }, leida({ pedirResena: true }), ahora, true).resena_lista_at).toBeUndefined();
  });
  it('se saca si la charla siguió y ya no terminó bien', () => {
    expect(cambiosDeLectura({ ...base, resena_lista_at: '2026-12-17T12:00:00Z' }, leida(), ahora, true).resena_lista_at).toBeNull();
  });
  it('sin perfil de Google no marca nada', () => {
    expect(cambiosDeLectura(base, leida({ pedirResena: true }), ahora, false).resena_lista_at).toBeUndefined();
  });
  it('el texto lleva el link al final y no nombra a nadie del equipo', () => {
    const link = linkDeResena(PLACE_ID_GOOGLE!);
    const t = pulir(textoDeResena('Mirta Gómez', true, link));
    expect(t).toMatch(/^Gracias por elegirnos, Mirta!/);
    expect(t.endsWith(link)).toBe(true);
    expect(pulir(textoDeResena(null, false, link))).toMatch(/^Gracias por escribirnos! Si te gustó/);
  });
});

describe('listoParaResena', () => {
  it('sólo si nadie escribió desde la lectura y la charla no se enfrió', async () => {
    const { listoParaResena } = await import('../pedir-resena');
    const c = { id: 'c', jid: 'j', telefono: '1', nombre: null, venta_at: null, etiqueta: null, ultimo_at: '2026-12-17T14:00:00Z', interes_hasta: '2026-12-17T14:00:00Z', resena_lista_at: '2026-12-17T14:25:00Z' };
    expect(listoParaResena(c, ahora)).toBe(true);
    expect(listoParaResena({ ...c, ultimo_at: '2026-12-17T14:30:00Z' }, ahora)).toBe(false);
    expect(listoParaResena({ ...c, ultimo_at: '2026-12-12T14:00:00Z', interes_hasta: '2026-12-12T14:00:00Z' }, ahora)).toBe(false);
    expect(listoParaResena({ ...c, etiqueta: 'descartado' }, ahora)).toBe(false);
  });
});

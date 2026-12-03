import { describe, expect, it } from 'vitest';
import { cuerpoDeSenal, etapaDe, GRACIA_VENTA_MS, hashTelefono } from '../senales-etapa';

const AHORA = Date.parse('2026-12-03T15:00:00Z');
const base = {
  etiqueta: null,
  etiqueta_at: null,
  interes: null,
  interes_at: null,
  venta_at: null,
  venta_monto: null,
  creado: '2026-12-02T10:00:00Z',
};

describe('etapaDe', () => {
  it('sin etiqueta, lectura ni venta no hay señal', () => {
    expect(etapaDe(base, AHORA)).toBeNull();
  });

  it('la venta manda sobre todo, con su monto y su fecha', () => {
    const chat = { ...base, interes: 'negociando' as const, venta_at: '2026-12-03T14:00:00Z', venta_monto: 185000 };
    expect(etapaDe(chat, AHORA)).toEqual({ etapa: 'compro', ocurridoEn: '2026-12-03T14:00:00Z', valor: 185000 });
  });

  it('una venta recién marcada espera el margen del deshacer y no baja a otra etapa', () => {
    const recien = new Date(AHORA - GRACIA_VENTA_MS + 1000).toISOString();
    expect(etapaDe({ ...base, interes: 'negociando', venta_at: recien }, AHORA)).toBeNull();
  });

  it('presupuesto y coordinando cuentan como negociando', () => {
    for (const etiqueta of ['presupuesto', 'coordinando'] as const) {
      expect(etapaDe({ ...base, etiqueta, etiqueta_at: '2026-12-03T12:00:00Z' }, AHORA)).toMatchObject({
        etapa: 'negociando',
        ocurridoEn: '2026-12-03T12:00:00Z',
      });
    }
  });

  it('gana la más avanzada entre lo que marcó Claudia y lo que leyó el bot', () => {
    const chat = { ...base, etiqueta: 'interesado' as const, interes: 'negociando' as const, interes_at: '2026-12-03T13:00:00Z' };
    expect(etapaDe(chat, AHORA)).toMatchObject({ etapa: 'negociando', ocurridoEn: '2026-12-03T13:00:00Z' });
  });

  it('no responde o descartado no borran lo que leyó el bot', () => {
    expect(etapaDe({ ...base, etiqueta: 'no_responde', interes: 'interesado', interes_at: '2026-12-03T13:00:00Z' }, AHORA)?.etapa).toBe('interesado');
    expect(etapaDe({ ...base, etiqueta: 'descartado' }, AHORA)).toBeNull();
  });
});

describe('cuerpoDeSenal', () => {
  const chat = { id: 'c1', telefono: '+54 9 11 6617-1756', ctwa_clid: null, anuncio_id: '120252308243270171' };

  it('manda el teléfono sólo hasheado y el valor sólo en la compra', () => {
    const cuerpo = cuerpoDeSenal('fogoneros-mw', chat, { etapa: 'compro', ocurridoEn: '2026-12-03T14:00:00Z', valor: 185000 });
    expect(cuerpo).toEqual({
      cliente: 'fogoneros-mw',
      id_evento: 'fg:c1:compro',
      etapa: 'compro',
      telefono_hash: hashTelefono('5491166171756'),
      anuncio_id: '120252308243270171',
      valor: 185000,
      moneda: 'ARS',
      ocurrido_en: '2026-12-03T14:00:00.000Z',
    });
    expect(JSON.stringify(cuerpo)).not.toContain('66171756');
  });

  it('una compra sin monto va sin valor, y una negociación nunca lo lleva', () => {
    expect(cuerpoDeSenal('x', chat, { etapa: 'compro', ocurridoEn: '2026-12-03T14:00:00Z', valor: null })).not.toHaveProperty('valor');
    expect(cuerpoDeSenal('x', chat, { etapa: 'negociando', ocurridoEn: '2026-12-03T14:00:00Z', valor: 5 })).not.toHaveProperty('moneda');
  });

  it('sin teléfono ni ctwa_clid no hay a quién atribuirla', () => {
    expect(cuerpoDeSenal('x', { ...chat, telefono: null }, { etapa: 'interesado', ocurridoEn: '2026-12-03T14:00:00Z', valor: null })).toBeNull();
    expect(cuerpoDeSenal('x', { ...chat, telefono: null, ctwa_clid: 'Afc' }, { etapa: 'interesado', ocurridoEn: '2026-12-03T14:00:00Z', valor: null })).toMatchObject({
      ctwa_clid: 'Afc',
    });
  });
});

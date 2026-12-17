import { describe, expect, it } from 'vitest';
import { DESDE_LA_WEB, nombresDeAnuncios, resumirVentas, SIN_ANUNCIO, type VentaMarcada } from './ventas';

const filas = [
  { fecha: '2026-12-09', anuncio_id: 'a1', anuncio: '5 cosas', campana: 'c', gasto: 20000, conversaciones: 15 },
  { fecha: '2026-12-09', anuncio_id: 'a2', anuncio: 'Los chinos', campana: 'c', gasto: 10000, conversaciones: 8 },
  { fecha: '2026-12-10', anuncio_id: 'a1', anuncio: '5 cosas', campana: 'c', gasto: 10000, conversaciones: 5 },
];
const v = (o: Partial<VentaMarcada>): VentaMarcada => ({ dia: '2026-12-09', entro: '2026-12-09', monto: 600000, anuncio_id: 'a1', desde_web: false, ...o });

describe('resumirVentas', () => {
  it('cruza las ventas con el anuncio que abrió la charla y lo gastado en él', () => {
    const r = resumirVentas([v({}), v({ dia: '2026-12-10', entro: '2026-12-05' }), v({ anuncio_id: null, monto: null }), v({ anuncio_id: null, desde_web: true })], filas, nombresDeAnuncios(filas));
    expect(r.ventas).toBe(4);
    expect(r.costoPorVenta).toBe(10000);
    expect(r.ticket).toBe(600000);
    expect(r.porDia.get('2026-12-09')).toEqual({ ventas: 3, monto: 1200000 });
    expect(r.porOrigen[0]).toMatchObject({ origen: '5 cosas', ventas: 2, gasto: 30000, costoPorVenta: 15000 });
    expect(r.porOrigen.find((o) => o.origen === 'Los chinos')).toMatchObject({ ventas: 0, gasto: 10000, costoPorVenta: null });
    expect(r.porOrigen.find((o) => o.origen === SIN_ANUNCIO)?.ventas).toBe(1);
    expect(r.porOrigen.find((o) => o.origen === DESDE_LA_WEB)?.ventas).toBe(1);
    expect(r.mismoDia).toBe(3);
    expect(r.diasHastaComprar).toBe(0);
  });
  it('sin ventas no inventa costos', () => {
    const r = resumirVentas([], filas, nombresDeAnuncios(filas));
    expect(r.costoPorVenta).toBeNull();
    expect(r.diasHastaComprar).toBeNull();
  });
});

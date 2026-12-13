import { describe, expect, it } from 'vitest';
import { nombreAnuncio } from './meta';
import { resumirPauta, type Aporte, type FilaDia } from './resumen';

const fila = (fecha: string, anuncio: string, gasto: number, conversaciones = 0): FilaDia => ({ fecha, anuncio, campana: 'WhatsApp', gasto, conversaciones });
const aportes: Aporte[] = [
  { id: 'a', fecha: '2026-12-01', monto: 500000, destino: 'meta' },
  { id: 'b', fecha: '2026-12-09', monto: 100000, destino: 'mercadolibre' },
];
const estado = { recargo_pct: null, presupuesto_dia: 50000, actualizado_at: null };

describe('resumirPauta', () => {
  it('separa la plata de Mercado Libre y sin interés medido no lo inventa', () => {
    const r = resumirPauta([fila('2026-12-01', 'A', 100000, 50)], aportes, estado);
    expect(r).toMatchObject({ pct: null, interes: null, pusoMeta: 500000, pusoMercadoLibre: 100000, salio: 100000, queda: 400000, diasQueAlcanza: 8, costoPorCharla: 2000 });
  });

  it('suma el interés a lo que salió de la tarjeta y a los días que alcanza', () => {
    const r = resumirPauta([fila('2026-12-01', 'A', 100000)], aportes, { ...estado, recargo_pct: 25 });
    expect(r).toMatchObject({ interes: 25000, salio: 125000, queda: 375000, diasQueAlcanza: 6 });
  });

  it('de cada anuncio da el detalle por día, del más nuevo al más viejo', () => {
    const r = resumirPauta([fila('2026-12-01', 'A', 10, 1), fila('2026-12-02', 'A', 20), fila('2026-12-02', 'A', 5, 2)], aportes, estado);
    expect(r.porAnuncio[0].porDia).toEqual([
      { fecha: '2026-12-02', gasto: 25, charlas: 2 },
      { fecha: '2026-12-01', gasto: 10, charlas: 1 },
    ]);
  });

  it('suma las versiones de un mismo anuncio y conserva el orden de aparición', () => {
    const r = resumirPauta([fila('2026-12-02', 'B', 5), fila('2026-12-01', 'A', 1), fila('2026-12-02', 'A', 2), fila('2026-12-02', 'A', 3)], aportes, estado);
    expect(r.anuncios).toEqual(['A', 'B']);
    expect(r.dias[1].partes.map((p) => [p.anuncio, p.gasto])).toEqual([['A', 5], ['B', 5]]);
  });
});

describe('nombreAnuncio', () => {
  it('quita la versión y el conjunto de prueba', () => {
    expect(nombreAnuncio('Papa Noel v7 · prueba')).toBe('Papá Noel');
    expect(nombreAnuncio('Los chinos v9')).toBe('Los chinos');
    expect(nombreAnuncio('5 cosas antes de comprar')).toBe('5 cosas antes de comprar');
  });
});

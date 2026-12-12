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
  it('separa la plata de Mercado Libre y calcula lo que queda para Meta', () => {
    const r = resumirPauta([fila('2026-12-01', 'A', 100000, 50)], aportes, estado);
    expect(r).toMatchObject({ puso: 600000, pusoMercadoLibre: 100000, llegaMeta: 500000, quedaMeta: 400000, diasQueAlcanza: 8, costoPorCharla: 2000 });
  });

  it('con recargo, a la publicidad le llega menos', () => {
    const r = resumirPauta([], aportes, { ...estado, recargo_pct: 25 });
    expect(r.llegaMeta).toBe(400000);
    expect(r.diasQueAlcanza).toBe(8);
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

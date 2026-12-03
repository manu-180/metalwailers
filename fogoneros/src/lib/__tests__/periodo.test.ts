import { describe, expect, it } from 'vitest';
import { armarRango, contra, hoyAR, leerRango, nombreRango, ventana } from '@/lib/periodo';

// 2 de diciembre de 2026, 21:30 en Buenos Aires.
const AHORA = Date.parse('2026-12-03T00:30:00Z');

describe('periodo', () => {
  it('el día argentino cambia a las 03:00 UTC', () => {
    expect(hoyAR(AHORA)).toBe('2026-12-02');
  });

  it('un tramo que coincide con un botón vuelve a ser el botón', () => {
    expect(armarRango('2026-11-26', '2026-12-02', '2026-12-02')).toBe('7d');
    expect(armarRango('2026-12-02', '2026-11-20', '2026-12-02')).toBe('2026-11-20_2026-12-02');
  });

  it('rechaza fechas futuras, inválidas o tramos de más de 400 días', () => {
    expect(leerRango('2026-12-05', '2026-12-02')).toBeNull();
    expect(leerRango('2026-02-30', '2026-12-02')).toBeNull();
    expect(leerRango('2024-01-01_2026-12-01', '2026-12-02')).toBeNull();
    expect(leerRango('30d', '2026-12-02')).toBe('30d');
  });

  it('20 días elegidos se comparan con los 20 anteriores', () => {
    const v = ventana('2026-11-01_2026-11-20', AHORA);
    expect(v.desde).toBe('2026-11-01T03:00:00.000Z');
    expect(v.hasta).toBe('2026-11-21T03:00:00.000Z');
    expect(v.antDesde).toBe('2026-10-12T03:00:00.000Z');
    expect(v.porHora).toBe(false);
    expect(contra('2026-11-01_2026-11-20', '2026-12-02')).toBe('los 20 días anteriores');
  });

  it('hoy va por hora y se compara con ayer hasta la misma hora', () => {
    const v = ventana('hoy', AHORA);
    expect(v).toEqual({
      desde: '2026-12-02T03:00:00.000Z',
      hasta: '2026-12-03T00:30:00.000Z',
      antDesde: '2026-12-01T03:00:00.000Z',
      porHora: true,
    });
  });

  it('nombres cortos para el botón', () => {
    expect(nombreRango('2026-11-20_2026-12-02')).toBe('20 nov al 2 dic');
    expect(nombreRango('2026-11-03_2026-11-09')).toBe('3 al 9 nov');
  });
});

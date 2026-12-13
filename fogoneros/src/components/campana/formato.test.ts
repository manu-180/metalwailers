import { describe, expect, it } from 'vitest';
import { montoEscrito } from './formato';

describe('montoEscrito', () => {
  it('lee los dos formatos, con y sin centavos', () => {
    expect(montoEscrito('$ 42.566')).toBe(42566);
    expect(montoEscrito('10,464,629.69 ARS')).toBe(10464629.69);
    expect(montoEscrito('10.464.629,69')).toBe(10464629.69);
    expect(montoEscrito('- 100,000')).toBe(100000);
    expect(montoEscrito('')).toBe(0);
  });
});

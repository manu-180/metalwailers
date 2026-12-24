import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Avance } from './marcas';

const texto = (children?: ReactNode) => renderToStaticMarkup(createElement(Avance, { pago: 200_000, total: 540_000 }, children)).replace(/<[^>]+>/g, '');

describe('Avance', () => {
  it('dice cuánto pagó, también cuando el texto propio no corresponde', () => {
    expect(texto()).toBe('Pagó $ 200.000 de $ 540.000');
    expect(texto(false)).toBe('Pagó $ 200.000 de $ 540.000');
  });

  it('con texto propio dice eso', () => {
    expect(texto('Sin seña')).toBe('Sin seña');
  });
});

import { describe, expect, it } from 'vitest';
import { conRespaldoDelServidor, decidirSalto, modeloDelBot } from '../anthropic';

describe('modelo del bot', () => {
  it('por defecto es Haiku 5.5 y BOT_MODELO lo pisa', () => {
    const antes = process.env.BOT_MODELO;
    delete process.env.BOT_MODELO;
    expect(modeloDelBot()).toBe('claude-haiku-5-5');
    process.env.BOT_MODELO = ' claude-sonnet-5-5 ';
    expect(modeloDelBot()).toBe('claude-sonnet-5-5');
    if (antes === undefined) delete process.env.BOT_MODELO;
    else process.env.BOT_MODELO = antes;
  });

  it('Haiku va sin fallback del servidor y los demás con', () => {
    expect(conRespaldoDelServidor('claude-haiku-5-5')).toBe(false);
    expect(conRespaldoDelServidor('claude-opus-5-5')).toBe(true);
  });
});

describe('decidirSalto', () => {
  it.each([401, 403, 429])('%i salta a la key de respaldo', (status) => {
    expect(decidirSalto(status, 'x')).toBe(true);
  });

  it('un 400 de saldo salta', () => {
    expect(decidirSalto(400, 'Your credit balance is too low to access the Anthropic API')).toBe(true);
    expect(decidirSalto(400, 'billing issue')).toBe(true);
  });

  it('un 400 de request mal armado no salta', () => {
    expect(decidirSalto(400, 'messages: roles must alternate')).toBe(false);
  });

  it.each([500, 503, 529, undefined])('%s no salta: lo reintenta el SDK', (status) => {
    expect(decidirSalto(status, 'overloaded')).toBe(false);
  });
});

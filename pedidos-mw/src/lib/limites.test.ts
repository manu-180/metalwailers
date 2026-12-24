import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearFreno, ipDe, marcaDe } from './limites';

vi.mock('server-only', () => ({}));

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-24T12:00:00Z') }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('el freno en memoria', () => {
  it('deja pasar hasta el tope por minuto, a cada uno por separado', () => {
    const insiste = crearFreno(3);
    expect([1, 2, 3, 4, 5].map(() => insiste('a'))).toEqual([false, false, false, true, true]);
    expect(insiste('b')).toBe(false);
    vi.setSystemTime(Date.now() + 61_000);
    expect(insiste('a')).toBe(false);
  });

  it('no crece sin fin', () => {
    const insiste = crearFreno(1);
    for (let i = 0; i < 12_000; i++) expect(insiste(`conexión ${i}`)).toBe(false);
  });
});

it('la conexión sale de lo que pone Vercel', () => {
  expect(ipDe(new Headers({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }))).toBe('1.1.1.1');
  expect(ipDe(new Headers({ 'x-forwarded-for': '2.2.2.2, 3.3.3.3' }))).toBe('2.2.2.2');
  expect(ipDe(new Headers())).toBe('sin-ip');
});

it('la marca no deja ver la conexión y separa cada uso', () => {
  vi.stubEnv('MW_PEDIDOS_SECRETO', 'uno');
  const web = marcaDe('web', '1.1.1.1');
  expect(web).toMatch(/^web:ip:[0-9a-f]{32}:$/);
  expect(web).toBe(marcaDe('web', '1.1.1.1'));
  expect(new Set([web, marcaDe('web', '1.1.1.2'), marcaDe('clave', '1.1.1.1')]).size).toBe(3);
  vi.stubEnv('MW_PEDIDOS_SECRETO', 'otro');
  expect(marcaDe('web', '1.1.1.1')).not.toBe(web);
});

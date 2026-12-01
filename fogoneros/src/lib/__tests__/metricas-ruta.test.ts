import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ leer: vi.fn() }));
vi.mock('@/lib/medicion', () => ({ leerParaMedir: h.leer }));

import { GET } from '@/app/api/metricas/respuesta/route';

const pedir = (auth?: string) => new Request('https://x/api/metricas/respuesta', { headers: auth ? { authorization: auth } : {} });

beforeEach(() => {
  vi.stubEnv('METRICAS_TOKEN', 'secreto-largo');
  h.leer.mockResolvedValue({ estado: {}, chats: [], mensajes: [] });
});
afterEach(() => vi.unstubAllEnvs());

describe('GET /api/metricas/respuesta', () => {
  it('sin token o con uno equivocado no devuelve nada', async () => {
    expect((await GET(pedir())).status).toBe(401);
    expect((await GET(pedir('Bearer otro'))).status).toBe(401);
    expect(h.leer).not.toHaveBeenCalled();
  });

  it('sin el secreto configurado tampoco', async () => {
    vi.stubEnv('METRICAS_TOKEN', '');
    expect((await GET(pedir('Bearer '))).status).toBe(401);
  });

  it('con el token devuelve la medición', async () => {
    const r = await GET(pedir('Bearer secreto-largo'));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ estado: {}, chats: [], mensajes: [] });
  });
});

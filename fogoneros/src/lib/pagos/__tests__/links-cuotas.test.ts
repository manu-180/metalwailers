import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { armarLinksDeCuotas, montoDeCuota, opcionesDeCuotas, slugDeLink, textoDelLink, urlDePagoValida } = await import('../links-cuotas');

const variaciones = [
  { id: 1, price: '517000', status: 'publish', attributes: [{ name: 'Métodos de pago', option: 'Transferencia' }] },
  { id: 2, price: '640000', status: 'publish', attributes: [{ name: 'Métodos de pago', option: '12 cuotas FIJAS MP' }] },
  { id: 3, price: '560000', status: 'publish', attributes: [{ name: 'Métodos de pago', option: '3 cuotas FIJAS MP' }] },
  { id: 4, price: '600000', status: 'publish', attributes: [{ name: 'Métodos de pago', option: '6 cuotas FIJAS MP' }] },
  { id: 5, price: '0', status: 'publish', attributes: [{ name: 'Métodos de pago', option: '9 cuotas FIJAS MP' }] },
  { id: 6, price: '500000', status: 'private', attributes: [{ name: 'Métodos de pago', option: '18 cuotas FIJAS MP' }] },
];

describe('links de cuotas', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('toma el slug del permalink', () => {
    expect(slugDeLink('https://www.fogonerosmw.com.ar/producto/combo-full-80/')).toBe('combo-full-80');
    expect(slugDeLink(null)).toBeNull();
    expect(slugDeLink('no es un link')).toBeNull();
  });

  it('se queda con las variantes de cuotas con precio, ordenadas', () => {
    const o = opcionesDeCuotas(variaciones);
    expect(o.map((x) => x.cuotas)).toEqual([3, 6, 12]);
    expect(montoDeCuota(o[0])).toBe(186667);
  });

  it('sólo acepta URLs de pago de la tienda', () => {
    expect(urlDePagoValida('https://www.fogonerosmw.com.ar/inicio/finalizar-compra/order-pay/9/?pay_for_order=true&key=wc_x')).toBe(true);
    expect(urlDePagoValida('https://evil.example/pay')).toBe(false);
    expect(urlDePagoValida('http://www.fogonerosmw.com.ar/x')).toBe(false);
    expect(urlDePagoValida('')).toBe(false);
  });

  it('arma un mensaje por link', () => {
    expect(textoDelLink({ cuotas: 3, monto: 186667, url: 'https://www.fogonerosmw.com.ar/p' })).toBe(
      '3 cuotas fijas de $186.667\nhttps://www.fogonerosmw.com.ar/p',
    );
  });

  it('crea un pedido por cantidad de cuotas atado a la charla', async () => {
    process.env.FOGONEROS_WC_KEY = 'k';
    process.env.FOGONEROS_WC_SECRET = 's';
    const pedidos: { variation_id: number; meta: unknown; payment_method: string }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const json = (cuerpo: unknown) => ({ ok: true, status: 200, json: async () => cuerpo });
        if (url.includes('/products?slug=')) return json([{ id: 4571, name: 'Combo Full 80' }]);
        if (url.includes('/variations')) return json(variaciones);
        const body = JSON.parse(String(init?.body));
        pedidos.push({ variation_id: body.line_items[0].variation_id, meta: body.meta_data, payment_method: body.payment_method });
        return json({ payment_url: `https://www.fogonerosmw.com.ar/pagar/${body.line_items[0].variation_id}` });
      }),
    );
    const links = await armarLinksDeCuotas('11111111-1111-4111-8111-111111111111', 'https://www.fogonerosmw.com.ar/producto/combo-full-80/');
    expect(links.map((l) => l.cuotas)).toEqual([3, 6, 12]);
    expect(pedidos).toHaveLength(3);
    expect(pedidos[0].meta).toEqual([{ key: 'fg_chat_id', value: '11111111-1111-4111-8111-111111111111' }]);
    expect(pedidos.every((p) => p.payment_method === 'woo-mercado-pago-basic')).toBe(true);
  });

  it('descarta un link de pago que no es de la tienda', async () => {
    process.env.FOGONEROS_WC_KEY = 'k';
    process.env.FOGONEROS_WC_SECRET = 's';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const json = (cuerpo: unknown) => ({ ok: true, status: 200, json: async () => cuerpo });
        if (url.includes('/products?slug=')) return json([{ id: 1, name: 'X' }]);
        if (url.includes('/variations')) return json(variaciones);
        return json({ payment_url: 'https://otro.sitio/pagar' });
      }),
    );
    expect(await armarLinksDeCuotas('11111111-1111-4111-8111-111111111111', 'https://www.fogonerosmw.com.ar/producto/x/')).toEqual([]);
  });
});

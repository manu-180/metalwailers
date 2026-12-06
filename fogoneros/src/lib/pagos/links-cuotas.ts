import 'server-only';

const BASE = 'https://www.fogonerosmw.com.ar/wp-json/wc/v3';
const HOST_DE_PAGO = 'www.fogonerosmw.com.ar';
const GATEWAY = 'woo-mercado-pago-basic';
const ATRIBUTO = 'Métodos de pago';
const CUOTAS = /^(\d+) cuotas FIJAS MP$/i;
const PLAZO_MS = 12_000;

export type OpcionDeCuotas = { cuotas: number; variacionId: number; precio: number };
export type LinkDeCuotas = { cuotas: number; monto: number; url: string };

type Variacion = { id?: unknown; price?: unknown; status?: unknown; attributes?: { name?: unknown; option?: unknown }[] };

export function slugDeLink(link: string | null): string | null {
  if (!link) return null;
  try {
    const partes = new URL(link).pathname.split('/').filter(Boolean);
    return partes.at(-1) ?? null;
  } catch {
    return null;
  }
}

// El precio de cada variante "N cuotas FIJAS MP" ya trae el recargo de Mercado Pago.
export function opcionesDeCuotas(variaciones: Variacion[]): OpcionDeCuotas[] {
  const opciones: OpcionDeCuotas[] = [];
  for (const v of variaciones) {
    if (typeof v.id !== 'number' || (v.status !== undefined && v.status !== 'publish')) continue;
    const metodo = v.attributes?.find((a) => a?.name === ATRIBUTO)?.option;
    const cuotas = typeof metodo === 'string' ? CUOTAS.exec(metodo.trim())?.[1] : undefined;
    const precio = Number(v.price);
    if (!cuotas || !Number.isFinite(precio) || precio <= 0) continue;
    opciones.push({ cuotas: Number(cuotas), variacionId: v.id, precio });
  }
  return opciones.sort((a, b) => a.cuotas - b.cuotas);
}

export function montoDeCuota(opcion: OpcionDeCuotas): number {
  return Math.round(opcion.precio / opcion.cuotas);
}

export function pesos(n: number): string {
  return `$${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(n)}`;
}

export function textoDelLink(link: LinkDeCuotas): string {
  return `${link.cuotas} cuotas fijas de ${pesos(link.monto)}\n${link.url}`;
}

function credenciales(): string {
  const key = process.env.FOGONEROS_WC_KEY;
  const secret = process.env.FOGONEROS_WC_SECRET;
  if (!key || !secret) throw new Error('Faltan las claves de WooCommerce');
  return `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`;
}

async function wc<T>(ruta: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${ruta}`, {
    ...init,
    headers: { Authorization: credenciales(), 'Content-Type': 'application/json', ...init?.headers },
    signal: AbortSignal.timeout(PLAZO_MS),
  });
  if (!res.ok) throw new Error(`WooCommerce respondió ${res.status} en ${ruta.split('?')[0]}`);
  return (await res.json()) as T;
}

type ProductoWc = { id: number; name: string };
type PedidoWc = { payment_url?: unknown };

// Un pedido pendiente por cada cantidad de cuotas, cada uno atado a la charla con fg_chat_id:
// al acreditarse, el webhook de WooCommerce marca la venta. El que no se paga queda pendiente.
export async function armarLinksDeCuotas(chatId: string, permalink: string | null): Promise<LinkDeCuotas[]> {
  const slug = slugDeLink(permalink);
  if (!slug) return [];
  const [producto] = await wc<ProductoWc[]>(`/products?slug=${encodeURIComponent(slug)}&status=publish`);
  if (!producto) return [];
  const opciones = opcionesDeCuotas(await wc<Variacion[]>(`/products/${producto.id}/variations?per_page=100`));

  const links = await Promise.all(
    opciones.map(async (opcion): Promise<LinkDeCuotas | null> => {
      const monto = montoDeCuota(opcion);
      const pedido = await wc<PedidoWc>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          status: 'pending',
          payment_method: GATEWAY,
          payment_method_title: 'Mercado Pago',
          set_paid: false,
          line_items: [
            {
              product_id: producto.id,
              variation_id: opcion.variacionId,
              quantity: 1,
              name: `${producto.name} · ${opcion.cuotas} cuotas fijas de ${pesos(monto)}`,
            },
          ],
          meta_data: [{ key: 'fg_chat_id', value: chatId }],
        }),
      });
      const url = typeof pedido.payment_url === 'string' ? pedido.payment_url : '';
      return urlDePagoValida(url) ? { cuotas: opcion.cuotas, monto, url } : null;
    }),
  );
  return links.filter((l): l is LinkDeCuotas => l !== null);
}

export function urlDePagoValida(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.host === HOST_DE_PAGO;
  } catch {
    return false;
  }
}

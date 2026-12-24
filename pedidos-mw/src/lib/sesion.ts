import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

const COOKIE = 'mw_pedidos';
const UN_MES = 60 * 60 * 24 * 30;
// Hasta el 24/12/2026 la cookie no decía cuándo vence. Las de antes valen hasta que al navegador más nuevo se le haya
// borrado la suya: después de esta fecha se saca esta constante y el renglón que la usa.
const SIN_VENCIMIENTO_HASTA = Date.parse('2027-01-26T00:00:00-03:00');

function firma(vence = ''): string {
  const clave = process.env.MW_PEDIDOS_CLAVE;
  const secreto = process.env.MW_PEDIDOS_SECRETO;
  if (!clave || !secreto) throw new Error('Faltan MW_PEDIDOS_CLAVE o MW_PEDIDOS_SECRETO');
  return createHmac('sha256', secreto).update(vence ? `${clave}.${vence}` : clave).digest('hex');
}

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function claveCorrecta(intento: string): boolean {
  const clave = process.env.MW_PEDIDOS_CLAVE ?? '';
  const limpio = intento.trim().toLowerCase();
  return clave.length > 0 && iguales(createHmac('sha256', 'c').update(limpio).digest('hex'), createHmac('sha256', 'c').update(clave.toLowerCase()).digest('hex'));
}

export async function haySesion(): Promise<boolean> {
  const valor = (await cookies()).get(COOKIE)?.value;
  if (!valor) return false;
  const [vence, sello] = valor.split('.');
  if (sello === undefined) return Date.now() < SIN_VENCIMIENTO_HASTA && iguales(valor, firma());
  return Number(vence) > Date.now() && iguales(sello, firma(vence));
}

export async function abrirSesion(): Promise<void> {
  // El vencimiento va adentro de lo firmado: el `maxAge` sólo lo respeta el navegador, y una cookie copiada no tiene uno.
  const vence = String(Date.now() + UN_MES * 1000);
  (await cookies()).set(COOKIE, `${vence}.${firma(vence)}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: UN_MES });
}

export async function cerrarSesion(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

import 'server-only';
import { createHmac } from 'node:crypto';
import { base } from './base';

const MINUTO = 60_000;
const CONEXIONES = 5_000;

// Primer corte, en memoria: al que insiste se lo frena sin tocar la base. Cada instancia del servidor lleva su propia
// cuenta, por eso el límite de verdad es el que se cuenta en la base.
export function crearFreno(porMinuto: number) {
  const cuentas = new Map<string, { veces: number; hasta: number }>();
  return (quien: string): boolean => {
    const ahora = Date.now();
    const cuenta = cuentas.get(quien);
    if (cuenta && cuenta.hasta > ahora) return ++cuenta.veces > porMinuto;
    if (cuentas.size >= CONEXIONES) cuentas.clear();
    cuentas.set(quien, { veces: 1, hasta: ahora + MINUTO });
    return false;
  };
}

// Vercel pisa estas cabeceras con la conexión real: la persona no las puede inventar.
export const ipDe = (h: Pick<Headers, 'get'>) => h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'sin-ip';

// La IP no se guarda nunca: queda un código que sin el secreto del panel no se puede volver atrás.
export function marcaDe(que: 'web' | 'clave', ip: string): string {
  const secreto = process.env.MW_PEDIDOS_SECRETO;
  if (!secreto) throw new Error('Falta MW_PEDIDOS_SECRETO');
  return `${que}:ip:${createHmac('sha256', secreto).update(`ip:${ip}`).digest('hex').slice(0, 32)}:`;
}

const PRUEBAS = 10;
const VENTANA = 15 * MINUTO;
const insiste = crearFreno(20);

// Hay una sola clave para todo el taller: sin tope, un programa la prueba miles de veces por minuto.
// La marca se pone antes de contar, así las pruebas que llegan juntas se ven entre sí.
export async function puedeProbarClave(ip: string): Promise<boolean> {
  const marca = marcaDe('clave', ip);
  if (insiste(marca)) return false;
  try {
    const db = base();
    const id = marca + crypto.randomUUID();
    const puesta = await db.from('mw_wa_vistos').insert({ id });
    if (puesta.error) throw new Error(puesta.error.message);
    const { data, error } = await db.from('mw_wa_vistos').select('id').like('id', `${marca}%`).gte('at', new Date(Date.now() - VENTANA).toISOString());
    if (error) throw new Error(error.message);
    if (data.length <= PRUEBAS) return true;
    await db.from('mw_wa_vistos').delete().eq('id', id);
    return false;
  } catch (e) {
    // Si la base no contesta no se deja afuera al taller: queda el freno en memoria.
    console.error('[entrar] no se pudieron contar las pruebas', e instanceof Error ? e.message : e);
    return true;
  }
}

export async function olvidarPruebas(ip: string): Promise<void> {
  await base().from('mw_wa_vistos').delete().like('id', `${marcaDe('clave', ip)}%`);
}

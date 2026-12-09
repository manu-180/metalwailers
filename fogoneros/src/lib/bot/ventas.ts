import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { detalleError, enviarAviso } from '@/lib/evolution';
import type { Chat } from '@/lib/tipos';
import { hoyEnArgentina } from './dia';
import { destinosDelAviso, enLinea, numerosDe, PANEL_URL, telefonoLegible } from './leads';

const MIN = 60 * 1000;
// El aviso sale solo a los segundos de marcar la venta; si eso no corrió, lo levanta el cron.
const AVISO_TARDIO_MS = MIN;
const AVISO_VENTANA_MS = 24 * 60 * MIN;

const fPesos = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
export const enPesos = (monto: number) => `$ ${fPesos.format(monto)}`;

type ChatVendido = Pick<Chat, 'id' | 'nombre' | 'telefono' | 'origen' | 'desde_web' | 'venta_monto' | 'venta_por'> & Partial<Pick<Chat, 'venta_el'>>;

function quien(chat: Pick<Chat, 'nombre' | 'telefono'>, separador: string): string {
  return [enLinea(chat.nombre, 60), telefonoLegible(chat.telefono)].filter(Boolean).join(separador) || 'Sin nombre ni teléfono';
}

// venta_el es AAAA-MM-DD: una venta de un día anterior se anotó tarde y el aviso lo dice.
function diaDeVenta(ventaEl: string | null | undefined, ahora: Date): string | null {
  if (!ventaEl || ventaEl >= hoyEnArgentina(ahora)) return null;
  const [, mes, dia] = ventaEl.split('-');
  return `${Number(dia)}/${Number(mes)}`;
}

export function armarAvisoVenta(chat: ChatVendido, ahora = new Date()): string {
  const dia = diaDeVenta(chat.venta_el, ahora);
  const titulo = dia ? `📝 *Venta anotada tarde*: fue el ${dia}` : `🎉 *Venta concretada* 🔥`;
  const lineas = [titulo, quien(chat, '\n'), ''];
  if (chat.venta_monto) lineas.push(`💰 ${enPesos(Number(chat.venta_monto))}`);
  if (chat.origen) lineas.push('📣 Llegó por la campaña del Supermanu');
  else if (chat.desde_web) lineas.push('🌐 Llegó desde la web');
  const por = enLinea(chat.venta_por, 40);
  if (por) lineas.push(`✍️ La anotó ${por}`);
  return `${lineas.join('\n')}\n\n${PANEL_URL}/chats/${chat.id}`;
}

export function armarAvisoCorreccion(chat: Pick<Chat, 'id' | 'nombre' | 'telefono'>): string {
  return `✏️ *Corrección*: la venta de ${quien(chat, ' · ')} se anotó por error y ya se sacó.\n\n${PANEL_URL}/chats/${chat.id}`;
}

// Santi es el que tiene que enterarse; sin variable propia va a los mismos del aviso de leads.
export function destinosDeVentas(): string[] {
  const propios = numerosDe(process.env.AVISOS_VENTAS_A);
  return propios.length > 0 ? propios : destinosDelAviso();
}

async function mandarATodos(texto: string, chatId: string): Promise<boolean> {
  const destinos = destinosDeVentas();
  if (destinos.length === 0) return true;
  const resultados = await Promise.allSettled(destinos.map((numero) => enviarAviso(numero, texto)));
  resultados.forEach((r) => {
    if (r.status === 'rejected') console.error('[ventas] no salió un aviso', { chatId, ...detalleError(r.reason) });
  });
  return resultados.some((r) => r.status === 'fulfilled');
}

// Una sola vez por venta: el que reclama la fila es el que manda. Si Claudia la deshizo
// antes de que saliera, no hay fila que reclamar y no se manda nada.
export async function avisarVenta(chatId: string): Promise<boolean> {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from('fg_chats')
    .update({ venta_aviso_at: new Date().toISOString() })
    .eq('id', chatId)
    .not('venta_at', 'is', null)
    .is('venta_aviso_at', null)
    .select('id, nombre, telefono, origen, desde_web, venta_monto, venta_por, venta_el');
  if (error) throw new Error(`No pude reclamar el aviso de venta: ${error.code}`);
  const chat = (data?.[0] ?? null) as ChatVendido | null;
  if (!chat) return false;

  if (await mandarATodos(armarAvisoVenta(chat), chat.id)) return true;
  const { error: errorLibera } = await db.from('fg_chats').update({ venta_aviso_at: null }).eq('id', chat.id).not('venta_at', 'is', null);
  if (errorLibera) console.error('[ventas] no pude liberar el aviso', { chatId, codigo: errorLibera.code });
  return false;
}

export async function avisarCorreccion(chat: Pick<Chat, 'id' | 'nombre' | 'telefono'>): Promise<void> {
  await mandarATodos(armarAvisoCorreccion(chat), chat.id);
}

export async function avisarVentasAtrasadas(): Promise<void> {
  const ahora = Date.now();
  const { data, error } = await supabaseAdmin()
    .from('fg_chats')
    .select('id')
    .is('venta_aviso_at', null)
    .lt('venta_at', new Date(ahora - AVISO_TARDIO_MS).toISOString())
    .gte('venta_at', new Date(ahora - AVISO_VENTANA_MS).toISOString())
    .limit(10);
  if (error) {
    console.error('[ventas] no pude leer las ventas sin avisar', { codigo: error.code });
    return;
  }
  for (const { id } of data ?? []) {
    await avisarVenta(id).catch((falla) => console.error('[ventas] falló un aviso', { chatId: id, ...detalleError(falla) }));
  }
}

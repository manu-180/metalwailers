import 'server-only';
import { SOLO_ESCUCHAR } from '@/lib/bot/modo';
import { enviarTextoDelBot } from '@/lib/enviar';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Chat } from '@/lib/tipos';
import { enHorario } from './horario';
import { linkDeResena, PLACE_ID_GOOGLE, textoDeResena } from './resena';
import { delayHumano } from './salida';

const POR_CORRIDA = 3;
const VIGENCIA_MS = 2 * 24 * 60 * 60 * 1000;

type ParaResena = Pick<Chat, 'id' | 'jid' | 'telefono' | 'nombre' | 'ultimo_at' | 'interes_hasta' | 'venta_at' | 'etiqueta' | 'resena_lista_at'>;

// La relectura deja la marca; acá sólo se manda si nadie escribió desde esa lectura.
export function listoParaResena(chat: ParaResena, ahora: Date): boolean {
  if (!chat.resena_lista_at || chat.etiqueta === 'descartado') return false;
  // Una charla quieta hace días ya se enfrió: el pedido llegaría de la nada.
  if (ahora.getTime() - Date.parse(chat.resena_lista_at) > VIGENCIA_MS) return false;
  if (!chat.ultimo_at || ahora.getTime() - Date.parse(chat.ultimo_at) > VIGENCIA_MS) return false;
  return Boolean(chat.ultimo_at && chat.interes_hasta && Date.parse(chat.ultimo_at) <= Date.parse(chat.interes_hasta));
}

export async function pedirResenas(ahora = new Date()): Promise<number> {
  if (SOLO_ESCUCHAR || !PLACE_ID_GOOGLE || !enHorario(ahora)) return 0;
  const db = supabaseAdmin();
  const { data: config, error: errorConfig } = await db.from('fg_config').select('bot_activo, wa_estado').eq('id', 1).single();
  if (errorConfig || !config) throw new Error(`No pude leer la config: ${errorConfig?.code}`);
  if (!config.bot_activo || config.wa_estado !== 'conectado') return 0;

  const { data, error } = await db
    .from('fg_chats')
    .select('id, jid, telefono, nombre, ultimo_at, interes_hasta, venta_at, etiqueta, resena_lista_at')
    .not('resena_lista_at', 'is', null)
    .is('resena_pedida_at', null)
    .eq('pendiente', false)
    .eq('atencion', false)
    .order('resena_lista_at', { ascending: true })
    .limit(20);
  if (error) throw new Error(`No pude leer las reseñas a pedir: ${error.code}`);

  let mandadas = 0;
  for (const chat of ((data ?? []) as ParaResena[]).filter((c) => listoParaResena(c, ahora)).slice(0, POR_CORRIDA)) {
    // Se reclama antes de mandar: nunca dos pedidos a la misma persona, aunque falle el envío.
    const { data: tomado, error: errorToma } = await db
      .from('fg_chats')
      .update({ resena_pedida_at: ahora.toISOString() })
      .eq('id', chat.id)
      .is('resena_pedida_at', null)
      .eq('ultimo_at', chat.ultimo_at!)
      .select('id');
    if (errorToma) throw new Error(`No pude reclamar la reseña: ${errorToma.code}`);
    if (!tomado?.length) continue;
    const texto = textoDeResena(chat.nombre, Boolean(chat.venta_at), linkDeResena(PLACE_ID_GOOGLE));
    const r = await enviarTextoDelBot(chat, texto, delayHumano(texto));
    if (!r.ok) console.error('[resena] no salió el pedido de reseña', { chatId: chat.id, error: r.error });
    else mandadas++;
  }
  return mandadas;
}

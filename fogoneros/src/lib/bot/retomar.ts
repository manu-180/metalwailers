import 'server-only';
import { pedirRespuesta } from '@/lib/anthropic';
import { SOLO_ESCUCHAR } from '@/lib/bot/modo';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { enviarTextoDelBot } from '@/lib/enviar';
import { detalleError } from '@/lib/evolution';
import type { Chat } from '@/lib/tipos';
import { enHorario } from './horario';
import { marcarAtencionYAvisar } from './leads';
import { hoyEnArgentina } from './dia';
import { delayHumano } from './salida';
import { armarPedidoRetomar, leerDecisionRetomar } from './seguimiento-pedido';
import { cargarConversacion } from './turno';

const POR_CORRIDA = 3;
export const MOTIVO_RETOMAR_FALLIDO = 'Tocaba retomar esta charla hoy y no salió el mensaje';

async function retomar(chat: Chat, ahora: Date): Promise<void> {
  const db = supabaseAdmin();
  // Se reclama borrando la fecha: si dos corridas se cruzan, sólo una escribe.
  const { data, error } = await db
    .from('fg_chats')
    .update({ retomar_el: null, retomar_nota: null })
    .eq('id', chat.id)
    .eq('retomar_el', chat.retomar_el!)
    .select('id');
  if (error) throw new Error(`No pude reclamar el retomar: ${error.code}`);
  if (!data?.length) return;

  try {
    const { mensajes, contexto, notas } = await cargarConversacion(chat.id);
    const pedido = armarPedidoRetomar({ mensajes, contexto, notas, ahora, nota: chat.retomar_nota });
    const decision = pedido ? leerDecisionRetomar(await pedirRespuesta(pedido)) : null;
    if (!decision) throw new Error('El modelo no decidió');
    if (decision.accion === 'ahora_no') {
      await db
        .from('fg_chats')
        .update({ atencion: true, atencion_motivo: `Tocaba retomar hoy y el bot no le escribió: ${decision.motivo}` })
        .eq('id', chat.id);
      return;
    }
    const envio = await enviarTextoDelBot(chat, decision.mensaje, delayHumano(decision.mensaje));
    if (!envio.ok) throw new Error(envio.error);
  } catch (falla) {
    console.error('[retomar] no salió', { chatId: chat.id, ...detalleError(falla) });
    await marcarAtencionYAvisar(chat.id, MOTIVO_RETOMAR_FALLIDO);
  }
}

// Escribe aunque el bot esté apagado en ese chat: la fecha la puso Claudia a propósito.
export async function retomarAgendados(ahora = new Date()): Promise<number> {
  if (SOLO_ESCUCHAR || !enHorario(ahora)) return 0;
  const db = supabaseAdmin();
  const { data: config, error: errorConfig } = await db.from('fg_config').select('bot_activo, wa_estado').eq('id', 1).single();
  if (errorConfig || !config) throw new Error(`No pude leer la config: ${errorConfig?.code}`);
  if (!config.bot_activo || config.wa_estado !== 'conectado') return 0;

  const { data, error } = await db
    .from('fg_chats')
    .select('*')
    .lte('retomar_el', hoyEnArgentina(ahora))
    .eq('pendiente', false)
    .order('retomar_el', { ascending: true })
    .limit(POR_CORRIDA);
  if (error) throw new Error(`No pude leer los chats para retomar: ${error.code}`);
  for (const chat of (data ?? []) as Chat[]) await retomar(chat, ahora);
  return data?.length ?? 0;
}

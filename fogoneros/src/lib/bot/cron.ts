import 'server-only';
import { SOLO_ESCUCHAR } from '@/lib/bot/modo';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { detalleError } from '@/lib/evolution';
import { repararMedia, type FilaColgada } from '@/lib/media';
import { revocarBorrados } from '@/lib/borrar';
import { refrescarEstado } from '@/lib/vinculacion';
import { mandarSenales } from '@/lib/senales';
import { sincronizarPauta } from '@/lib/pauta/sincronizar';
import { leerInteres } from './interes';
import { avisarASantiPorWhatsApp, avisarLeadsAtrasados, seguirLeads } from './leads';
import { pedirResenas } from './pedir-resena';
import { retomarAgendados } from './retomar';
import { avisarVentasAtrasadas } from './ventas';
import { procesarChat } from './turno';

const TOPE_POR_CORRIDA = 5;
const TOPE_MEDIA_POR_CORRIDA = 3;
const ANTIGUEDAD_MS = 90_000;
const MEDIA_COLGADA_MS = 2 * 60 * 1000;
const SIN_RESPUESTA_MS = 20 * 60 * 1000;
const MOTIVO_SIN_RESPUESTA = 'Lleva más de 20 minutos sin respuesta del asistente';

const antes = (ms: number) => new Date(Date.now() - ms).toISOString();

async function avisarDemorados(): Promise<void> {
  const { data, error } = await supabaseAdmin()
    .from('fg_chats')
    .update({ atencion: true, atencion_motivo: MOTIVO_SIN_RESPUESTA })
    .eq('pendiente', true)
    .eq('bot_activo', true)
    .eq('atencion', false)
    .lt('pendiente_desde', antes(SIN_RESPUESTA_MS))
    .select('id,nombre,telefono');
  if (error) console.error('[cron] no pude marcar los demorados', { codigo: error.code });
  await Promise.allSettled((data ?? []).map((chat) => avisarASantiPorWhatsApp(chat, MOTIVO_SIN_RESPUESTA)));
}

async function repararColgadas(): Promise<void> {
  const { data, error } = await supabaseAdmin()
    .from('fg_mensajes')
    .select('id, chat_id, wa_id, tipo, texto, media_mime, media_nombre')
    .eq('autor', 'cliente')
    .eq('estado', 'enviando')
    .lt('creado', antes(MEDIA_COLGADA_MS))
    .order('creado', { ascending: true })
    .limit(TOPE_MEDIA_POR_CORRIDA);
  if (error) {
    console.error('[cron] no pude leer la media colgada', { codigo: error.code });
    return;
  }
  await Promise.allSettled(((data ?? []) as FilaColgada[]).map(repararMedia));
}

// Ventas, lectura de interés y señales no mandan nada al cliente: corren aunque el bot esté
// en sólo escuchar, y una falla de una no frena a las otras.
async function cerrarLaVuelta(): Promise<void> {
  await avisarVentasAtrasadas();
  await leerInteres().catch((error) => console.error('[cron] falló la lectura de interés', detalleError(error)));
  await mandarSenales().catch((error) => console.error('[cron] fallaron las señales', detalleError(error)));
}

export async function correrCron(inicioMs: number): Promise<number> {
  // Primero el estado, para que los turnos de abajo vean si hay WhatsApp.
  await refrescarEstado().catch((error) => console.error('[cron] no pude refrescar el estado', detalleError(error)));
  await sincronizarPauta().catch((error) => console.error('[cron] no pude traer el gasto de Meta', detalleError(error)));
  await repararColgadas();
  await revocarBorrados().catch((error) => console.error('[cron] fallaron los borrados', detalleError(error)));
  if (SOLO_ESCUCHAR) {
    await cerrarLaVuelta();
    return 0;
  }
  await avisarDemorados();

  const { data, error } = await supabaseAdmin()
    .from('fg_chats')
    .select('id')
    .eq('pendiente', true)
    .lt('pendiente_desde', antes(ANTIGUEDAD_MS))
    .order('pendiente_desde', { ascending: true })
    .limit(TOPE_POR_CORRIDA);
  if (error) throw new Error(`No pude leer los pendientes: ${error.code}`);

  const resultados = await Promise.allSettled((data ?? []).map((chat) => procesarChat(chat.id, inicioMs)));
  resultados.forEach((resultado, i) => {
    if (resultado.status === 'rejected') console.error('[cron] falló un chat', { chatId: data?.[i].id, ...detalleError(resultado.reason) });
  });

  // Después de los turnos: el aviso dice si el bot tomó la charla.
  await avisarLeadsAtrasados();
  await retomarAgendados().catch((error) => console.error('[cron] falló el retomar', detalleError(error)));
  await seguirLeads().catch((error) => console.error('[cron] falló el seguimiento', detalleError(error)));
  await pedirResenas().catch((error) => console.error('[cron] falló el pedido de reseñas', detalleError(error)));
  await cerrarLaVuelta();
  return resultados.length;
}

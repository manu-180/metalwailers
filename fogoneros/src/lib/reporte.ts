import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { detalleError, enviarAviso } from '@/lib/evolution';
import { destinosDelAviso } from '@/lib/bot/leads';
import { armarReporte, ventanaDelDia, type DatosDelDia } from './reporte-texto';

export async function datosDelDia(desde: string, hasta: string): Promise<DatosDelDia> {
  const db = supabaseAdmin();
  const [chatsR, mensajesR, configR, ventasR] = await Promise.all([
    db.from('fg_chats').select('id, origen, telefono').gte('creado', desde).lt('creado', hasta),
    db.from('fg_mensajes').select('chat_id, autor, estado').gte('creado', desde).lt('creado', hasta).limit(10000),
    db.from('fg_config').select('wa_numero').eq('id', 1).maybeSingle(),
    db.from('fg_chats').select('venta_monto').gte('venta_at', desde).lt('venta_at', hasta),
  ]);
  if (chatsR.error) throw new Error(`No pude leer los chats del día: ${chatsR.error.code}`);
  if (ventasR.error) throw new Error(`No pude leer las ventas del día: ${ventasR.error.code}`);
  if (mensajesR.error) throw new Error(`No pude leer los mensajes del día: ${mensajesR.error.code}`);

  const propio = (configR.data as { wa_numero: string | null } | null)?.wa_numero?.replace(/\D/g, '');
  const mensajes = (mensajesR.data ?? []) as { chat_id: string; autor: string; estado: string }[];
  const escribieron = new Set(mensajes.filter((m) => m.autor === 'cliente').map((m) => m.chat_id));
  const nuevos = ((chatsR.data ?? []) as { id: string; origen: string | null; telefono: string | null }[]).filter(
    (c) => escribieron.has(c.id) && !(propio && c.telefono?.replace(/\D/g, '') === propio),
  );

  const deClaudia = new Set(mensajes.filter((m) => m.autor === 'humano').map((m) => m.chat_id));
  const creadosHoy = new Set(((chatsR.data ?? []) as { id: string }[]).map((c) => c.id));

  return {
    contactosNuevos: nuevos.length,
    deLaCampana: nuevos.filter((c) => c.origen).length,
    respuestasDelBot: mensajes.filter((m) => m.autor === 'bot' && m.estado === 'ok').length,
    charlasDeClaudia: deClaudia.size,
    charlasDeClaudiaDeAntes: [...deClaudia].filter((id) => !creadosHoy.has(id)).length,
    ventas: ventasR.data?.length ?? 0,
    ventasMonto: (ventasR.data ?? []).reduce((s, v) => s + Number((v as { venta_monto: number | null }).venta_monto ?? 0), 0),
  };
}

// `solo` manda una prueba a uno de los destinos de siempre, nunca a otro número.
export async function mandarReporte(ahora = new Date(), solo?: string): Promise<{ enviados: number; texto: string }> {
  const destinos = destinosDelAviso().filter((n) => !solo || n === solo.replace(/\D/g, ''));
  const { fecha, desde, hasta } = ventanaDelDia(ahora);
  const texto = armarReporte(fecha, await datosDelDia(desde, hasta));
  if (destinos.length === 0) return { enviados: 0, texto };

  const resultados = await Promise.allSettled(destinos.map((numero) => enviarAviso(numero, texto)));
  resultados.forEach((r) => {
    if (r.status === 'rejected') console.error('[reporte] no salió a un destino', detalleError(r.reason));
  });
  const enviados = resultados.filter((r) => r.status === 'fulfilled').length;
  if (enviados === 0) throw new Error('No salió el reporte a nadie');
  return { enviados, texto };
}

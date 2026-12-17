import 'server-only';
import { supabaseServidor } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Aporte, Estado, FilaDia } from '@/lib/pauta/resumen';
import { hoyAR, ventana, type Rango } from '@/lib/periodo';
import type { VentaMarcada } from '@/lib/pauta/ventas';
import { BUCKET, type Chat, type Config, type Mensaje, type Panel, type Nota } from '@/lib/tipos';

export const POR_PAGINA_CHATS = 50;
export const POR_PAGINA_MENSAJES = 60;
const VIDA_URL_SEGUNDOS = 900;

const COL_CHAT = 'id,telefono,nombre,bot_activo,atencion,atencion_motivo,no_leidos,ultimo_at,ultimo_preview,ultimo_autor,etiqueta,etiquetas,origen,desde_web,interes,interes_motivo,venta_at,venta_monto,venta_por,venta_el,venta_sugerida_at,venta_sugerida_motivo,venta_sugerida_no_at,perdido_motivo,perdido_at,retomar_el,retomar_nota';
const COL_MENSAJE = 'id,chat_id,autor,tipo,texto,transcripcion,media_path,media_mime,media_nombre,estado,borrado_at,creado';
const COL_NOTA = 'id,mensaje_id,chat_id,respuesta,por_que,como,activa,autor,creado';
const COL_CONFIG = 'id,bot_activo,saludo,audio_path,audio_mime,audio_nombre,wa_estado,wa_numero';

export type ChatVista = Pick<
  Chat,
  'id' | 'telefono' | 'nombre' | 'bot_activo' | 'atencion' | 'atencion_motivo' | 'no_leidos' | 'ultimo_at' | 'ultimo_preview' | 'ultimo_autor' | 'etiqueta' | 'etiquetas' | 'origen' | 'desde_web' | 'interes' | 'interes_motivo' | 'venta_at' | 'venta_monto' | 'venta_por' | 'venta_el' | 'venta_sugerida_at' | 'venta_sugerida_motivo' | 'venta_sugerida_no_at' | 'perdido_motivo' | 'perdido_at' | 'retomar_el' | 'retomar_nota'
>;
export type MensajeVista = Pick<
  Mensaje,
  'id' | 'chat_id' | 'autor' | 'tipo' | 'texto' | 'transcripcion' | 'media_path' | 'media_mime' | 'media_nombre' | 'estado' | 'borrado_at' | 'creado'
>;
export type NotaVista = Pick<Nota, 'id' | 'mensaje_id' | 'chat_id' | 'respuesta' | 'por_que' | 'como' | 'activa' | 'autor' | 'creado'>;
export type ConfigVista = Pick<
  Config,
  'id' | 'bot_activo' | 'saludo' | 'audio_path' | 'audio_mime' | 'audio_nombre' | 'wa_estado' | 'wa_numero'
>;
export type UrlsFirmadas = Record<string, string>;

function firme<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error || r.data === null) throw new Error(r.error?.message ?? 'Sin datos');
  return r.data;
}

export async function leerConfig() {
  const supabase = await supabaseServidor();
  return firme(await supabase.from('fg_config').select(COL_CONFIG).eq('id', 1).single()) as ConfigVista;
}

export async function leerPanel(rango: Rango) {
  const supabase = await supabaseServidor();
  const v = ventana(rango);
  return firme(
    await supabase.rpc('fg_panel', { p_desde: v.desde, p_hasta: v.hasta, p_por_hora: v.porHora, p_ant_desde: v.antDesde }),
  ) as Panel;
}

export async function leerChats(antesDe?: string | null, soloAtencion = false) {
  const supabase = await supabaseServidor();
  let consulta = supabase.from('fg_chats').select(COL_CHAT).not('ultimo_at', 'is', null);
  if (soloAtencion) consulta = consulta.eq('atencion', true);
  if (antesDe) consulta = consulta.lt('ultimo_at', antesDe);
  const r = await consulta.order('ultimo_at', { ascending: false }).limit(POR_PAGINA_CHATS);
  return firme(r) as ChatVista[];
}

export async function buscarChatsPorTexto(texto: string) {
  const limpio = texto.replace(/[^\p{L}\p{N} +-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (limpio.length < 2) return [] as ChatVista[];
  const digitos = limpio.replace(/\D/g, '');
  const filtros = [`nombre.ilike.%${limpio}%`, `ultimo_preview.ilike.%${limpio}%`];
  if (digitos.length >= 3) filtros.push(`telefono.ilike.%${digitos}%`);
  const supabase = await supabaseServidor();
  const r = await supabase
    .from('fg_chats')
    .select(COL_CHAT)
    .not('ultimo_at', 'is', null)
    .or(filtros.join(','))
    .order('ultimo_at', { ascending: false })
    .limit(POR_PAGINA_CHATS);
  return firme(r) as ChatVista[];
}

export async function leerChat(id: string) {
  const supabase = await supabaseServidor();
  const r = await supabase.from('fg_chats').select(COL_CHAT).eq('id', id).maybeSingle();
  if (r.error) throw new Error(r.error.message);
  return r.data as ChatVista | null;
}

export async function leerMensajes(chatId: string, antesDe?: string | null) {
  const supabase = await supabaseServidor();
  let consulta = supabase.from('fg_mensajes').select(COL_MENSAJE).eq('chat_id', chatId);
  if (antesDe) consulta = consulta.lt('creado', antesDe);
  const r = await consulta.order('creado', { ascending: false }).limit(POR_PAGINA_MENSAJES);
  return (firme(r) as MensajeVista[]).reverse();
}

export async function leerNotasDelChat(chatId: string) {
  const supabase = await supabaseServidor();
  const r = await supabase
    .from('fg_notas')
    .select(COL_NOTA)
    .eq('chat_id', chatId)
    .eq('activa', true)
    .order('creado', { ascending: true });
  return firme(r) as NotaVista[];
}

// El bucket no tiene políticas para `authenticated`: firmar requiere service role.
// Los paths salen de filas leídas con la sesión y su RLS, o de guardarAudio, que valida
// el formato y que el objeto exista antes de llegar acá.
export async function firmarRutas(rutas: (string | null | undefined)[], opciones?: { descarga: boolean }): Promise<UrlsFirmadas> {
  const unicas = [...new Set(rutas.filter((r): r is string => Boolean(r)))];
  if (unicas.length === 0) return {};
  const { data, error } = await supabaseAdmin()
    .storage.from(BUCKET)
    .createSignedUrls(unicas, VIDA_URL_SEGUNDOS, opciones?.descarga ? { download: true } : undefined);
  if (error || !data) return {};
  const urls: UrlsFirmadas = {};
  for (const f of data) if (f.path && f.signedUrl) urls[f.path] = f.signedUrl;
  return urls;
}

// Un documento puede ser cualquier cosa que mandó un desconocido: se baja, no se abre.
export async function firmarMedia(filas: { media_path: string | null; tipo: string }[]): Promise<UrlsFirmadas> {
  const documentos = filas.filter((f) => f.tipo === 'documento').map((f) => f.media_path);
  const resto = filas.filter((f) => f.tipo !== 'documento').map((f) => f.media_path);
  const [urlsResto, urlsDocumentos] = await Promise.all([firmarRutas(resto), firmarRutas(documentos, { descarga: true })]);
  return { ...urlsResto, ...urlsDocumentos };
}

export async function leerVentasMarcadas(): Promise<{ ventas: VentaMarcada[]; sinMarcar: number }> {
  const supabase = await supabaseServidor();
  const [ventas, sugeridas] = await Promise.all([
    supabase.from('fg_chats').select('venta_at,venta_el,venta_monto,creado,anuncio_id,desde_web').not('venta_at', 'is', null).limit(5000),
    supabase.from('fg_chats').select('venta_sugerida_at,venta_sugerida_no_at').is('venta_at', null).not('venta_sugerida_at', 'is', null).limit(1000),
  ]);
  type Fila = { venta_at: string; venta_el: string | null; venta_monto: number | null; creado: string; anuncio_id: string | null; desde_web: boolean | null };
  return {
    ventas: (firme(ventas) as Fila[]).map((f) => ({
      dia: f.venta_el ?? hoyAR(Date.parse(f.venta_at)),
      entro: hoyAR(Date.parse(f.creado)),
      monto: f.venta_monto === null ? null : Number(f.venta_monto),
      anuncio_id: f.anuncio_id,
      desde_web: Boolean(f.desde_web),
    })),
    sinMarcar: (firme(sugeridas) as { venta_sugerida_at: string; venta_sugerida_no_at: string | null }[]).filter(
      (c) => !c.venta_sugerida_no_at || c.venta_sugerida_no_at < c.venta_sugerida_at,
    ).length,
  };
}

export async function leerPauta() {
  const supabase = await supabaseServidor();
  const [filas, aportes, estado] = await Promise.all([
    supabase.from('fg_pauta_dia').select('fecha,anuncio_id,anuncio,campana,gasto,conversaciones').order('fecha').limit(5000),
    supabase.from('fg_pauta_aportes').select('id,fecha,monto,destino').order('fecha'),
    supabase.from('fg_pauta_estado').select('recargo_pct,presupuesto_dia,actualizado_at').eq('id', 1).single(),
  ]);
  const actual = firme(estado) as Estado;
  return {
    filas: firme(filas) as FilaDia[],
    aportes: firme(aportes) as Aporte[],
    estado: actual,
    horasSinActualizar: actual.actualizado_at ? (Date.now() - Date.parse(actual.actualizado_at)) / 3_600_000 : null,
  };
}

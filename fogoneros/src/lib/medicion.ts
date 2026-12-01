import 'server-only';
import { SOLO_ESCUCHAR } from '@/lib/bot/modo';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Autor, EstadoWhatsapp } from '@/lib/tipos';

export const DIAS_MEDIDOS = 30;
const MAX_TEXTO = 80;
const PAGINA = 1000;

export type Medicion = {
  estado: { wa_estado: EstadoWhatsapp; vinculado_at: string | null; solo_escuchar: boolean };
  chats: { id: string; origen: string | null; primer_texto: string | null }[];
  mensajes: { chat_id: string; autor: Autor; at: string }[];
};

type FilaMensaje = { chat_id: string; autor: Autor; texto: string | null; creado: string; wa_at: string | null };

// Sin teléfonos ni nombres: a APEX sólo le hace falta el reloj de cada mensaje y el
// primer texto del cliente, para saber si salió del mensaje armado de un anuncio.
export async function leerParaMedir(ahora = Date.now()): Promise<Medicion> {
  const db = supabaseAdmin();
  const desde = new Date(ahora - DIAS_MEDIDOS * 24 * 60 * 60 * 1000).toISOString();

  const { data: config, error: errorConfig } = await db.from('fg_config').select('wa_estado, vinculado_at').eq('id', 1).single();
  if (errorConfig || !config) throw new Error(`No pude leer la config: ${errorConfig?.code}`);

  const filas: FilaMensaje[] = [];
  for (let desdeFila = 0; ; desdeFila += PAGINA) {
    const { data, error } = await db
      .from('fg_mensajes')
      .select('chat_id, autor, texto, creado, wa_at')
      .gte('creado', desde)
      .order('creado', { ascending: true })
      .range(desdeFila, desdeFila + PAGINA - 1);
    if (error) throw new Error(`No pude leer los mensajes: ${error.code}`);
    filas.push(...((data ?? []) as FilaMensaje[]));
    if ((data?.length ?? 0) < PAGINA) break;
  }

  const ids = [...new Set(filas.map((f) => f.chat_id))];
  const origenes = new Map<string, string | null>();
  if (ids.length > 0) {
    const { data, error } = await db.from('fg_chats').select('id, origen').in('id', ids);
    if (error) throw new Error(`No pude leer los chats: ${error.code}`);
    for (const c of (data ?? []) as { id: string; origen: string | null }[]) origenes.set(c.id, c.origen);
  }

  const mensajes = filas
    .map((f) => ({ chat_id: f.chat_id, autor: f.autor, at: f.wa_at ?? f.creado, texto: f.texto }))
    .sort((a, b) => a.at.localeCompare(b.at));
  const primeros = new Map<string, string | null>();
  for (const m of mensajes) {
    if (m.autor === 'cliente' && !primeros.has(m.chat_id)) primeros.set(m.chat_id, m.texto ? m.texto.slice(0, MAX_TEXTO) : null);
  }

  return {
    estado: { wa_estado: config.wa_estado as EstadoWhatsapp, vinculado_at: config.vinculado_at, solo_escuchar: SOLO_ESCUCHAR },
    chats: ids.map((id) => ({ id, origen: origenes.get(id) ?? null, primer_texto: primeros.get(id) ?? null })),
    mensajes: mensajes.map(({ chat_id, autor, at }) => ({ chat_id, autor, at })),
  };
}

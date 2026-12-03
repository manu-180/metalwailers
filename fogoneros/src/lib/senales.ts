import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Chat, EtapaSenal } from '@/lib/tipos';
import { cuerpoDeSenal, etapaDe } from './senales-etapa';

// Lo que pasó con cada charla (se interesó, negoció, compró) sale hacia APEX, que lo guarda
// y lo usa para la campaña de Meta. Fila por chat y etapa en fg_senales: no sale dos veces.

const CLIENTE = 'fogoneros-mw';
const URL_POR_DEFECTO = 'https://manager.theapexweb.com/api/agencia/senales';
const DIA = 24 * 60 * 60 * 1000;
// Meta no atribuye nada de más de 7 días: más viejo no sirve mandarlo.
const VENTANA_MS = 7 * DIA;
const TOPE_INTENTOS = 5;
const POR_CORRIDA = 20;

const COLUMNAS = 'id, telefono, ctwa_clid, anuncio_id, etiqueta, etiqueta_at, interes, interes_at, venta_at, venta_monto, creado';
type ChatSenal = Pick<
  Chat,
  'id' | 'telefono' | 'ctwa_clid' | 'anuncio_id' | 'etiqueta' | 'etiqueta_at' | 'interes' | 'interes_at' | 'venta_at' | 'venta_monto' | 'creado'
>;
type Fila = { id: string; chat_id: string; etapa: EtapaSenal; intentos: number };

async function anotarNuevas(ahoraMs: number): Promise<void> {
  const db = supabaseAdmin();
  const desde = new Date(ahoraMs - VENTANA_MS).toISOString();
  const { data, error } = await db
    .from('fg_chats')
    .select(COLUMNAS)
    .or(`venta_at.gte.${desde},etiqueta_at.gte.${desde},interes_at.gte.${desde}`)
    .limit(500);
  if (error) throw new Error(`No pude leer los chats con señal: ${error.code}`);

  const filas = ((data ?? []) as ChatSenal[]).flatMap((chat) => {
    const senal = etapaDe(chat, ahoraMs);
    if (!senal || ahoraMs - Date.parse(senal.ocurridoEn) > VENTANA_MS) return [];
    return [{ chat_id: chat.id, etapa: senal.etapa, valor: senal.valor, ocurrido_en: senal.ocurridoEn }];
  });
  if (filas.length === 0) return;
  const { error: errorAlta } = await db.from('fg_senales').upsert(filas, { onConflict: 'chat_id,etapa', ignoreDuplicates: true });
  if (errorAlta) throw new Error(`No pude anotar las señales: ${errorAlta.code}`);
}

async function mandar(url: string, clave: string, cuerpo: Record<string, unknown>): Promise<{ ok: boolean; definitivo: boolean; detalle: string }> {
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${clave}` },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(10_000),
    });
    if (r.ok) return { ok: true, definitivo: true, detalle: '' };
    // 400 y 422 no se arreglan reintentando; lo demás (401 mientras se carga la clave, 429, 5xx) sí.
    return { ok: false, definitivo: r.status === 400 || r.status === 422, detalle: `APEX contestó ${r.status}` };
  } catch (error) {
    return { ok: false, definitivo: false, detalle: error instanceof Error ? error.name : 'falla de red' };
  }
}

export async function mandarSenales(ahora = new Date()): Promise<number> {
  const clave = process.env.APEX_SENALES_CLAVE?.trim();
  const url = process.env.APEX_SENALES_URL?.trim() || URL_POR_DEFECTO;
  const ahoraMs = ahora.getTime();
  await anotarNuevas(ahoraMs);
  // Sin clave se anotan igual: salen cuando esté cargada, mientras sigan dentro de la ventana.
  if (!clave) return 0;

  const db = supabaseAdmin();
  const { data, error } = await db
    .from('fg_senales')
    .select('id, chat_id, etapa, intentos')
    .eq('estado', 'pendiente')
    .order('creado', { ascending: true })
    .limit(POR_CORRIDA);
  if (error) throw new Error(`No pude leer las señales pendientes: ${error.code}`);
  const pendientes = (data ?? []) as Fila[];
  if (pendientes.length === 0) return 0;

  const { data: chats, error: errorChats } = await db.from('fg_chats').select(COLUMNAS).in('id', [...new Set(pendientes.map((p) => p.chat_id))]);
  if (errorChats) throw new Error(`No pude leer los chats de las señales: ${errorChats.code}`);
  const porId = new Map(((chats ?? []) as ChatSenal[]).map((c) => [c.id, c]));

  let enviadas = 0;
  for (const fila of pendientes) {
    const chat = porId.get(fila.chat_id);
    const senal = chat ? etapaDe(chat, ahoraMs) : null;
    // Una venta deshecha antes de salir: la fila se va y no se manda.
    if (fila.etapa === 'compro' && senal?.etapa !== 'compro') {
      await db.from('fg_senales').delete().eq('id', fila.id);
      continue;
    }
    const aMandar = senal && senal.etapa === fila.etapa ? senal : null;
    const cuerpo = chat && aMandar ? cuerpoDeSenal(CLIENTE, chat, aMandar) : null;
    if (!cuerpo) {
      // Ya pasó a una etapa más avanzada (que tiene su propia fila) o no hay con qué identificarla.
      await db.from('fg_senales').update({ estado: 'error', error: 'sin teléfono o superada por otra etapa' }).eq('id', fila.id);
      continue;
    }
    const r = await mandar(url, clave, cuerpo);
    if (r.ok) {
      enviadas++;
      await db.from('fg_senales').update({ estado: 'enviada', enviada_at: new Date().toISOString(), error: null }).eq('id', fila.id);
      continue;
    }
    const intentos = fila.intentos + 1;
    const corta = r.definitivo || intentos >= TOPE_INTENTOS;
    if (corta) console.error('[senales] una señal no salió', { senalId: fila.id, detalle: r.detalle });
    await db.from('fg_senales').update({ intentos, error: r.detalle, ...(corta ? { estado: 'error' } : {}) }).eq('id', fila.id);
  }
  return enviadas;
}

import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { borrarParaTodos, detalleError } from '@/lib/evolution';

// El Deshacer del panel dura 8 s: recién después se le pide a WhatsApp que lo revoque,
// porque eso ya no se puede deshacer.
export const ESPERA_DESHACER_MS = 10_000;
// WhatsApp deja eliminar para todos hasta unos dos días después de mandar.
export const VENTANA_BORRADO_MS = 2 * 24 * 60 * 60 * 1000;

type Fila = { id: string; wa_id: string | null; borrado_at: string | null; fg_chats: { jid: string } | null };

export async function revocarBorrados(mensajeId?: string): Promise<number> {
  const db = supabaseAdmin();
  let consulta = db
    .from('fg_mensajes')
    .select('id, wa_id, borrado_at, fg_chats(jid)')
    .not('borrado_at', 'is', null)
    .is('borrado_wa_at', null)
    .lt('borrado_at', new Date(Date.now() - ESPERA_DESHACER_MS + 500).toISOString())
    .limit(10);
  if (mensajeId) consulta = consulta.eq('id', mensajeId);
  const { data, error } = await consulta;
  if (error) throw new Error(`No pude leer los borrados: ${error.code}`);
  let hechos = 0;
  for (const fila of (data ?? []) as unknown as Fila[]) {
    const jid = fila.fg_chats?.jid;
    try {
      if (!fila.wa_id || !jid) throw new Error('sin wa_id o jid');
      await borrarParaTodos(jid, fila.wa_id);
      await db.from('fg_mensajes').update({ borrado_wa_at: new Date().toISOString() }).eq('id', fila.id).not('borrado_at', 'is', null);
      hechos++;
    } catch (falla) {
      // Si WhatsApp no lo revoca, el mensaje vuelve a verse en el panel: el cliente lo sigue teniendo.
      console.error('[borrar] WhatsApp no revocó el mensaje', { mensajeId: fila.id, ...detalleError(falla) });
      await db.from('fg_mensajes').update({ borrado_at: null }).eq('id', fila.id).is('borrado_wa_at', null);
    }
  }
  return hechos;
}

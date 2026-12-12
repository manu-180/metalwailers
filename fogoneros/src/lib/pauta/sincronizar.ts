import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { hoyAR } from '@/lib/periodo';
import { filaDePauta, type FilaMeta } from './meta';

// Cuenta publicitaria que usa sólo Fogoneros: toda campaña nueva entra sola.
const CUENTA = 'act_1888854912250086';
const API = 'https://graph.facebook.com/v23.0/';
const DESDE = '2026-12-01';
const CADA_MS = 30 * 60_000;
// ARS en Meta viaja en centavos para presupuestos y topes; el gasto de insights no.
const CENTAVOS = 100;

async function pedir<T>(url: string): Promise<T> {
  const r = await fetch(url, {
    headers: { authorization: `Bearer ${process.env.META_ADS_TOKEN}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(20_000),
  });
  const cuerpo = await r.json();
  if (!r.ok || cuerpo.error) throw new Error(`Meta: ${cuerpo.error?.message ?? r.status}`);
  return cuerpo as T;
}

export async function sincronizarPauta() {
  if (!process.env.META_ADS_TOKEN) return false;
  const db = supabaseAdmin();
  const limite = new Date(Date.now() - CADA_MS).toISOString();
  const { data: turno } = await db
    .from('fg_pauta_estado')
    .update({ intento_at: new Date().toISOString() })
    .eq('id', 1)
    .or(`intento_at.is.null,intento_at.lt.${limite}`)
    .select('id');
  if (!turno?.length) return false;

  const consulta = new URLSearchParams({
    level: 'ad',
    time_increment: '1',
    time_range: JSON.stringify({ since: DESDE, until: hoyAR() }),
    fields: 'ad_id,ad_name,campaign_name,spend,impressions,inline_link_clicks,actions',
    limit: '500',
  });
  const filas: FilaMeta[] = [];
  let url: string | undefined = `${API}${CUENTA}/insights?${consulta}`;
  while (url) {
    const pagina: { data: FilaMeta[]; paging?: { next?: string } } = await pedir(url);
    filas.push(...pagina.data);
    url = pagina.paging?.next;
  }
  const [cuenta, campanas] = await Promise.all([
    pedir<{ spend_cap?: string; amount_spent?: string }>(`${API}${CUENTA}?fields=spend_cap,amount_spent`),
    pedir<{ data: { effective_status: string; daily_budget?: string }[] }>(`${API}${CUENTA}/campaigns?fields=effective_status,daily_budget&limit=100`),
  ]);

  if (filas.length) {
    const { error } = await db.from('fg_pauta_dia').upsert(filas.map(filaDePauta));
    if (error) throw new Error(error.message);
  }
  const porDia = campanas.data.filter((c) => c.effective_status === 'ACTIVE').reduce((s, c) => s + Number(c.daily_budget ?? 0), 0);
  const tope = Number(cuenta.spend_cap ?? 0);
  const { error } = await db
    .from('fg_pauta_estado')
    .update({
      presupuesto_dia: porDia / CENTAVOS || null,
      tope: tope ? tope / CENTAVOS : null,
      gastado_tope: Number(cuenta.amount_spent ?? 0) / CENTAVOS,
      actualizado_at: new Date().toISOString(),
    })
    .eq('id', 1);
  if (error) throw new Error(error.message);
  return true;
}

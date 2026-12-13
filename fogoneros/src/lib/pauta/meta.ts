export type FilaMeta = {
  date_start: string;
  ad_id: string;
  ad_name: string;
  campaign_name: string;
  spend?: string;
  impressions?: string;
  inline_link_clicks?: string;
  actions?: { action_type: string; value: string }[];
};

const CHARLA = 'onsite_conversion.messaging_conversation_started_7d';

// Las versiones y el conjunto de prueba de un mismo video son un solo anuncio para quien mira.
export function nombreAnuncio(crudo: string) {
  const base = crudo.replace(/\s*·\s*prueba$/i, '').replace(/\s+v\d+$/i, '').trim();
  return base.replace(/^Papa Noel/i, 'Papá Noel').replace(/^Veni a verlo/i, 'Vení a verlo');
}

export function filaDePauta(f: FilaMeta) {
  return {
    fecha: f.date_start,
    anuncio_id: f.ad_id,
    anuncio: nombreAnuncio(f.ad_name),
    campana: f.campaign_name,
    gasto: Number(f.spend ?? 0),
    impresiones: Number(f.impressions ?? 0),
    clics: Number(f.inline_link_clicks ?? 0),
    conversaciones: Number(f.actions?.find((a) => a.action_type === CHARLA)?.value ?? 0),
  };
}

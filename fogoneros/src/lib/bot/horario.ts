// Puro a propósito: lo usan el prompt, el cron y los scripts/eval-*.mts.
const fHora = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Argentina/Buenos_Aires', hour: 'numeric', hour12: false });

const HORA_DESDE = 10;
const HORA_HASTA = 20;
const CLAUDIA_DESDE = 9;
const CLAUDIA_HASTA = 18;

const horaArgentina = (ahora: Date) => Number(fHora.format(ahora)) % 24;

export function enHorario(ahora: Date): boolean {
  const hora = horaArgentina(ahora);
  return hora >= HORA_DESDE && hora < HORA_HASTA;
}

// Fuera de su horario Claudia no recibe el WhatsApp: la charla igual queda marcada en el panel.
export function enHorarioDeClaudia(ahora: Date): boolean {
  const hora = horaArgentina(ahora);
  return hora >= CLAUDIA_DESDE && hora < CLAUDIA_HASTA;
}

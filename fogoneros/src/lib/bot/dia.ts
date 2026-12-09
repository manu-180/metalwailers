// AAAA-MM-DD en hora argentina. Sin server-only: lo usan el panel y el bot.
const fDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' });

export const hoyEnArgentina = (ahora: Date) => fDia.format(ahora);

export function sumarDias(dia: string, dias: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export type DatosDelDia = {
  contactosNuevos: number;
  deLaCampana: number;
  respuestasDelBot: number;
  charlasDeClaudia: number;
  charlasDeClaudiaDeAntes: number;
  ventas: number;
  ventasMonto: number;
};

const HORA = 3600_000;
// Buenos Aires no tiene horario de verano: el día arranca siempre a las 03:00 UTC.
const DESFASE_AR = 3 * HORA;

const fFecha = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

// El cron corre a las 00:00 de Buenos Aires: el día a reportar es el que acaba de cerrar.
// Restar una hora absorbe un cron que se adelanta o se atrasa unos minutos.
export function ventanaDelDia(ahora: Date): { fecha: string; desde: string; hasta: string } {
  const local = new Date(ahora.getTime() - DESFASE_AR - HORA);
  const inicio = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const fecha = fFecha.format(new Date(inicio));
  return {
    fecha: fecha.charAt(0).toUpperCase() + fecha.slice(1),
    desde: new Date(inicio + DESFASE_AR).toISOString(),
    hasta: new Date(inicio + DESFASE_AR + 24 * HORA).toISOString(),
  };
}

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function armarReporte(fecha: string, d: DatosDelDia): string {
  const lineas = [
    d.contactosNuevos === 0 ? '👤 No entraron contactos nuevos' : `👤 ${plural(d.contactosNuevos, 'contacto nuevo', 'contactos nuevos')}`,
  ];
  if (d.contactosNuevos > 0) lineas.push(`📣 ${d.deLaCampana} ${d.deLaCampana === 1 ? 'vino' : 'vinieron'} de la campaña`);
  lineas.push(`🤖 ${plural(d.respuestasDelBot, 'respuesta del bot', 'respuestas del bot')}`);
  // Claudia también contesta chats que entraron otro día: sin aclararlo, el total no cierra con los contactos nuevos.
  if (d.charlasDeClaudia === 0) lineas.push('🙋‍♀️ Claudia no atendió charlas');
  else {
    const antes = d.charlasDeClaudiaDeAntes > 0 ? ` (${d.charlasDeClaudiaDeAntes} ${d.charlasDeClaudiaDeAntes === 1 ? 'de un día anterior' : 'de días anteriores'})` : '';
    lineas.push(`🙋‍♀️ Claudia atendió ${plural(d.charlasDeClaudia, 'charla', 'charlas')}${antes}`);
  }
  if (d.ventas > 0) {
    const monto = d.ventasMonto > 0 ? ` por $ ${new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(d.ventasMonto)}` : '';
    lineas.unshift(`💰 ${plural(d.ventas, 'venta', 'ventas')}${monto}`);
  }
  return `🔥 *Resumen del día de Fogoneros MW*\n📅 ${fecha}\n\n${lineas.join('\n')}\n\nhttps://app.metalwailers.com`;
}

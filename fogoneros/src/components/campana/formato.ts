export const pesos = (n: number) => `$\u00a0${Math.round(n).toLocaleString('es-AR')}`;

const corta = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const larga = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const enUTC = (dia: string) => new Date(`${dia}T12:00:00Z`);

export const diaCorto = (dia: string) => corta.format(enUTC(dia)).replace('.', '');
export const diaLargo = (dia: string) => larga.format(enUTC(dia)).replace(',', '');

export const charlasTexto = (n: number) => (n === 1 ? '1 charla' : `${n.toLocaleString('es-AR')} charlas`);

const SERIES = ['#f2792b', '#93a0ab', '#d9b25f', '#7fae8a', '#b5533c', '#e6dccb', '#5f7f96'];
export const colorDe = (indice: number) => SERIES[indice] ?? 'var(--color-control)';

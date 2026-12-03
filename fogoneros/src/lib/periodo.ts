// Período del panel, con la misma lógica que el panel de calcular.ar: botones fijos y un tramo
// elegido en el calendario, en la URL como `?r=7d` o `?r=2026-11-20_2026-12-02`.
export type Preset = 'hoy' | '7d' | '30d' | '90d';
export type Dia = string;
export type Rango = Preset | Dia | `${Dia}_${Dia}`;

export const RANGOS: Preset[] = ['hoy', '7d', '30d', '90d'];
export const MAX_DIAS = 400;

const DIAS_PRESET: Record<Preset, number> = { hoy: 1, '7d': 7, '30d': 30, '90d': 90 };
const NOMBRE_PRESET: Record<Preset, string> = { hoy: 'Hoy', '7d': '7 días', '30d': '30 días', '90d': '90 días' };
const PERIODO_PRESET: Record<Preset, string> = {
  hoy: 'hoy',
  '7d': 'en los últimos 7 días',
  '30d': 'en los últimos 30 días',
  '90d': 'en los últimos 90 días',
};
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIA_MS = 86_400_000;
// Buenos Aires no tiene horario de verano: el día arranca siempre a las 03:00 UTC.
const DESFASE_AR = 3 * 3_600_000;
const FORMA_DIA = /^\d{4}-\d{2}-\d{2}$/;

export function hoyAR(ahora: number = Date.now()): Dia {
  return new Date(ahora - DESFASE_AR).toISOString().slice(0, 10);
}

export function sumarDias(d: Dia, n: number): Dia {
  return new Date(Date.parse(`${d}T00:00:00Z`) + n * DIA_MS).toISOString().slice(0, 10);
}

export function diasEntre(desde: Dia, hasta: Dia): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / DIA_MS);
}

function esDia(valor: string): boolean {
  if (!FORMA_DIA.test(valor)) return false;
  const t = Date.parse(`${valor}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === valor;
}

export function esPreset(r: string): r is Preset {
  return (RANGOS as string[]).includes(r);
}

export function extremos(r: Rango, hoy: Dia): { inicio: Dia; fin: Dia } {
  if (esPreset(r)) return { inicio: sumarDias(hoy, -(DIAS_PRESET[r] - 1)), fin: hoy };
  const [inicio, fin = inicio] = r.split('_');
  return { inicio, fin };
}

export function cantidadDias(r: Rango, hoy: Dia): number {
  const { inicio, fin } = extremos(r, hoy);
  return diasEntre(inicio, fin) + 1;
}

// Lo que coincide con un botón fijo vuelve a ser ese botón: el mismo período tiene una sola URL.
export function armarRango(a: Dia, b: Dia, hoy: Dia): Rango {
  const [inicio, fin] = a <= b ? [a, b] : [b, a];
  if (fin === hoy) {
    const n = diasEntre(inicio, fin) + 1;
    const preset = RANGOS.find((p) => DIAS_PRESET[p] === n);
    if (preset) return preset;
  }
  return inicio === fin ? inicio : `${inicio}_${fin}`;
}

export function leerRango(valor: unknown, hoy: Dia): Rango | null {
  if (typeof valor !== 'string') return null;
  if (esPreset(valor)) return valor;
  const partes = valor.split('_');
  if (partes.length > 2 || !partes.every(esDia)) return null;
  const [a, b = a] = partes;
  const [inicio, fin] = a <= b ? [a, b] : [b, a];
  if (fin > hoy || diasEntre(inicio, fin) + 1 > MAX_DIAS) return null;
  return armarRango(inicio, fin, hoy);
}

const inicioDelDia = (d: Dia) => Date.parse(`${d}T00:00:00Z`) + DESFASE_AR;

// Ventana [desde, hasta) en instantes reales. Si el tramo llega a hoy, termina ahora; la anterior
// tiene el mismo largo y termina donde empieza esta. "Hoy" se compara con ayer hasta la misma hora.
export function ventana(r: Rango, ahora: number = Date.now()) {
  const hoy = hoyAR(ahora);
  const { inicio, fin } = extremos(r, hoy);
  const desde = inicioDelDia(inicio);
  const hasta = fin === hoy ? ahora : inicioDelDia(sumarDias(fin, 1));
  const porHora = inicio === fin;
  const antDesde = r === 'hoy' ? desde - DIA_MS : desde - (hasta - desde);
  return {
    desde: new Date(desde).toISOString(),
    hasta: new Date(hasta).toISOString(),
    antDesde: new Date(antDesde).toISOString(),
    porHora,
  };
}

function partes(d: Dia) {
  return { anio: Number(d.slice(0, 4)), mes: Number(d.slice(5, 7)) - 1, dia: Number(d.slice(8, 10)) };
}

export function nombreRango(r: Rango): string {
  if (esPreset(r)) return NOMBRE_PRESET[r];
  const { inicio, fin } = extremos(r, '');
  const a = partes(inicio);
  if (inicio === fin) return `${a.dia} ${MESES[a.mes]}`;
  const b = partes(fin);
  if (a.anio === b.anio && a.mes === b.mes) return `${a.dia} al ${b.dia} ${MESES[b.mes]}`;
  return `${a.dia} ${MESES[a.mes]} al ${b.dia} ${MESES[b.mes]}`;
}

function largo(d: Dia, conAnio: boolean) {
  const p = partes(d);
  return `${p.dia} de ${MESES_LARGOS[p.mes]}${conAnio ? ` de ${p.anio}` : ''}`;
}

export function periodo(r: Rango): string {
  if (esPreset(r)) return PERIODO_PRESET[r];
  const { inicio, fin } = extremos(r, '');
  if (inicio === fin) return `el ${largo(inicio, false)}`;
  const a = partes(inicio);
  const b = partes(fin);
  if (a.anio !== b.anio) return `del ${largo(inicio, true)} al ${largo(fin, true)}`;
  if (a.mes === b.mes) return `del ${a.dia} al ${largo(fin, false)}`;
  return `del ${largo(inicio, false)} al ${largo(fin, false)}`;
}

export function contra(r: Rango, hoy: Dia): string {
  if (r === 'hoy') return 'ayer a esta hora';
  const n = cantidadDias(r, hoy);
  return n === 1 ? 'el día anterior' : `los ${n} días anteriores`;
}

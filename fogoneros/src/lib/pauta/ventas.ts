import type { FilaDia } from './resumen';

// Una venta marcada en el panel, con la charla de donde salió. `dia` es el de la venta (venta_el
// o el día que se marcó) y `entro` el día que escribió por primera vez, los dos en hora argentina.
export type VentaMarcada = { dia: string; entro: string; monto: number | null; anuncio_id: string | null; desde_web: boolean };

export const SIN_ANUNCIO = 'Sin anuncio';
export const DESDE_LA_WEB = 'Desde la web';

const suma = <T>(lista: T[], de: (x: T) => number) => lista.reduce((s, x) => s + de(x), 0);
const diasEntre = (desde: string, hasta: string) => Math.max(0, Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000));

export function nombresDeAnuncios(filas: Pick<FilaDia, 'anuncio_id' | 'anuncio'>[]): Map<string, string> {
  const nombres = new Map<string, string>();
  for (const f of filas) if (f.anuncio_id) nombres.set(f.anuncio_id, f.anuncio);
  return nombres;
}

export function deDonde(v: VentaMarcada, nombres: Map<string, string>): string {
  if (v.anuncio_id && nombres.has(v.anuncio_id)) return nombres.get(v.anuncio_id)!;
  return v.desde_web ? DESDE_LA_WEB : SIN_ANUNCIO;
}

// Las ventas de un período, cruzadas con lo gastado y las charlas: por día de venta y por el
// anuncio que abrió la charla. La pregunta de Santi (13/12): qué pasó los días de muchas ventas.
export function resumirVentas(ventas: VentaMarcada[], filas: FilaDia[], nombres: Map<string, string>) {
  const gastado = suma(filas, (f) => Number(f.gasto));
  const monto = suma(ventas, (v) => Number(v.monto ?? 0));
  const conMonto = ventas.filter((v) => v.monto);

  const porDia = new Map<string, { ventas: number; monto: number }>();
  for (const v of ventas) {
    const d = porDia.get(v.dia) ?? { ventas: 0, monto: 0 };
    porDia.set(v.dia, { ventas: d.ventas + 1, monto: d.monto + Number(v.monto ?? 0) });
  }

  const gastoPorAnuncio = new Map<string, { gasto: number; charlas: number }>();
  for (const f of filas) {
    const a = gastoPorAnuncio.get(f.anuncio) ?? { gasto: 0, charlas: 0 };
    gastoPorAnuncio.set(f.anuncio, { gasto: a.gasto + Number(f.gasto), charlas: a.charlas + f.conversaciones });
  }
  const origenes = new Map<string, VentaMarcada[]>();
  for (const v of ventas) {
    const o = deDonde(v, nombres);
    origenes.set(o, [...(origenes.get(o) ?? []), v]);
  }
  const porOrigen = [...new Set([...gastoPorAnuncio.keys(), ...origenes.keys()])]
    .map((origen) => {
      const suyas = origenes.get(origen) ?? [];
      const pauta = gastoPorAnuncio.get(origen) ?? null;
      return {
        origen,
        ventas: suyas.length,
        monto: suma(suyas, (v) => Number(v.monto ?? 0)),
        gasto: pauta?.gasto ?? null,
        charlas: pauta?.charlas ?? null,
        costoPorVenta: pauta && suyas.length ? pauta.gasto / suyas.length : null,
      };
    })
    .filter((o) => o.ventas > 0 || (o.gasto ?? 0) > 0)
    .sort((a, b) => b.ventas - a.ventas || (b.gasto ?? 0) - (a.gasto ?? 0));

  const demoras = ventas.map((v) => diasEntre(v.entro, v.dia)).sort((a, b) => a - b);
  const mitad = demoras.length ? demoras[Math.floor((demoras.length - 1) / 2)] : null;

  return {
    ventas: ventas.length,
    monto,
    ticket: conMonto.length ? monto / conMonto.length : null,
    costoPorVenta: ventas.length && gastado ? gastado / ventas.length : null,
    // La mediana y no el promedio: una charla que tardó un mes no tiene que tapar a las demás.
    diasHastaComprar: mitad,
    mismoDia: demoras.filter((d) => d === 0).length,
    porDia,
    porOrigen,
  };
}

export type ResumenVentas = ReturnType<typeof resumirVentas>;

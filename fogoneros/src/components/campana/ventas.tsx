import Link from 'next/link';
import type { Resumen } from '@/lib/pauta/resumen';
import type { ResumenVentas } from '@/lib/pauta/ventas';
import { diaCorto, pesos } from './formato';

type Props = { v: ResumenVentas; dias: Resumen['dias']; hoy: string; sinMarcar: number };

const DIA_BUENO = 3;
const promedio = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const ventasTexto = (n: number) => (n === 1 ? '1 venta' : `${n} ventas`);

// Días de muchas ventas contra el resto: lo que cambia entre unos y otros es lo que se puede repetir.
function comparar(v: ResumenVentas, dias: Resumen['dias'], hoy: string) {
  const cerrados = dias.filter((d) => d.fecha < hoy);
  const buenos = cerrados.filter((d) => (v.porDia.get(d.fecha)?.ventas ?? 0) >= DIA_BUENO);
  const resto = cerrados.filter((d) => (v.porDia.get(d.fecha)?.ventas ?? 0) < DIA_BUENO);
  if (!buenos.length || !resto.length) return null;
  const charlas = [promedio(buenos.map((d) => d.charlas))!, promedio(resto.map((d) => d.charlas))!];
  const gasto = [promedio(buenos.map((d) => d.gasto))!, promedio(resto.map((d) => d.gasto))!];
  return { buenos: buenos.length, charlas, gasto };
}

export function PlacaVentas({ v, dias, hoy, sinMarcar }: Props) {
  const cifras = [
    { titulo: 'Ventas marcadas', valor: v.ventas.toLocaleString('es-AR') },
    { titulo: 'Vendido', valor: pesos(v.monto) },
    { titulo: 'Anuncios por venta', valor: v.costoPorVenta === null ? '—' : pesos(v.costoPorVenta) },
    {
      titulo: 'Tardan en comprar',
      valor: v.diasHastaComprar === null ? '—' : v.diasHastaComprar === 0 ? 'Mismo día' : v.diasHastaComprar === 1 ? '1 día' : `${v.diasHastaComprar} días`,
    },
  ];
  const ranking = [...v.porDia.entries()]
    .map(([fecha, d]) => ({ fecha, ...d, pauta: dias.find((x) => x.fecha === fecha) ?? null }))
    .sort((a, b) => b.ventas - a.ventas || b.monto - a.monto || b.fecha.localeCompare(a.fecha))
    .slice(0, 5);
  const c = comparar(v, dias, hoy);
  const masVendido = Math.max(1, ...v.porOrigen.map((o) => o.ventas));

  return (
    <section className="placa rounded-2xl p-4 md:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-3xl font-bold">Ventas</h2>
        {sinMarcar > 0 ? (
          <Link
            href="/chats"
            className="inline-flex min-h-11 items-center rounded-2xl bg-exito px-4 py-2 font-bold text-fondo transition-[transform,filter] duration-150 hover:brightness-110 active:scale-[0.96]"
          >
            {sinMarcar === 1 ? '1 charla parece vendida y no está marcada' : `${sinMarcar} charlas parecen vendidas y no están marcadas`}
          </Link>
        ) : null}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cifras.map((x) => (
          <div key={x.titulo} className="rounded-xl bg-alta/50 p-3">
            <dt className="text-tinta-2">{x.titulo}</dt>
            <dd className="mt-1 font-titulo text-2xl leading-none font-bold tabular-nums sm:text-3xl">{x.valor}</dd>
          </div>
        ))}
      </dl>

      {v.ventas === 0 ? (
        <p className="mt-4 text-tinta-2">No hay ventas marcadas en estos días.</p>
      ) : (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-2xl font-bold">Los días que más se vendió</h3>
            {c ? (
              <p className="mt-1 text-tinta-2">
                Los días de {DIA_BUENO} o más ventas entraron {Math.round(c.charlas[0])} charlas y se gastaron {pesos(c.gasto[0])}. Los demás,{' '}
                {Math.round(c.charlas[1])} charlas y {pesos(c.gasto[1])}.
              </p>
            ) : null}
            <ul className="mt-3">
              {ranking.map((d) => (
                <li key={d.fecha} className="flex min-h-12 items-center gap-3 border-t border-linea/60 py-2">
                  <span className="w-16 shrink-0 text-tinta-2">{d.fecha === hoy ? 'Hoy' : diaCorto(d.fecha)}</span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block font-semibold">{ventasTexto(d.ventas)}</span>
                    <span className="block text-sm text-tinta-3">
                      {d.pauta ? `${d.pauta.charlas} charlas · ${pesos(d.pauta.gasto)} en anuncios` : 'Sin anuncios ese día'}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{d.monto ? pesos(d.monto) : '—'}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-2xl font-bold">De qué anuncio salieron</h3>
            <p className="mt-1 text-tinta-2">El anuncio que abrió la charla, aunque la venta haya sido otro día.</p>
            <ul className="mt-3">
              {v.porOrigen.map((o, i) => (
                <li key={o.origen} className="border-t border-linea/60 py-2.5">
                  <div className="flex items-baseline gap-3">
                    <span className="min-w-0 flex-1 font-semibold">{o.origen}</span>
                    <span className="shrink-0 tabular-nums">{ventasTexto(o.ventas)}</span>
                  </div>
                  <span className="mt-1.5 block h-2" aria-hidden="true">
                    <span
                      className="block h-full origin-left animate-llenar rounded-full bg-exito"
                      style={{ width: `${Math.max(o.ventas ? 4 : 0, (o.ventas / masVendido) * 100)}%`, animationDelay: `${Math.min(i, 8) * 30}ms` }}
                    />
                  </span>
                  <span className="mt-1 block text-sm text-tinta-3 tabular-nums">
                    {o.gasto === null
                      ? 'Sin gasto de anuncios'
                      : `${pesos(o.gasto)} gastado · ${o.charlas} charlas · ${o.costoPorVenta === null ? 'ninguna venta todavía' : `${pesos(o.costoPorVenta)} por venta`}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

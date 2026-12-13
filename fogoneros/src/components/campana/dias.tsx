'use client';

import { useState } from 'react';
import { Dialogo } from '@/components/ui/dialogo';
import type { Resumen } from '@/lib/pauta/resumen';
import { charlasTexto, colorDe, diaCorto, diaLargo, pesos } from './formato';

type Dia = Resumen['dias'][number];
type Props = { dias: Dia[]; anuncios: string[]; hoy: string; resaltado: string | null };

function Detalle({ dia, anuncios }: { dia: Dia; anuncios: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-titulo text-5xl leading-none font-bold tabular-nums">{pesos(dia.gasto)}</p>
      <p className="text-tinta-2">{charlasTexto(dia.charlas)}</p>
      <ul className="flex flex-col divide-y divide-linea">
        {[...dia.partes]
          .sort((a, b) => b.gasto - a.gasto)
          .map((p) => (
            <li key={p.anuncio} className="flex items-center gap-2 py-2">
              <span className="size-3 shrink-0 rounded-sm" style={{ background: colorDe(anuncios.indexOf(p.anuncio)) }} />
              <span className="min-w-0 flex-1">{p.anuncio}</span>
              <span className="text-right tabular-nums">
                {pesos(p.gasto)}
                <span className="block text-sm text-tinta-3">{charlasTexto(p.charlas)}</span>
              </span>
            </li>
          ))}
      </ul>
    </div>
  );
}

export function GastoPorDia({ dias, anuncios, hoy, resaltado }: Props) {
  const [fijado, setFijado] = useState<string | null>(null);
  const [hoja, setHoja] = useState(false);
  const maximo = Math.max(1, ...dias.map((d) => d.gasto));
  const completo = [...dias].reverse().find((d) => d.fecha < hoy) ?? dias[dias.length - 1];
  const elegido = dias.find((d) => d.fecha === fijado) ?? completo;
  const cada = dias.length <= 8 ? 1 : Math.ceil(dias.length / 7);

  function tocar(fecha: string) {
    setFijado(fecha);
    if (!window.matchMedia('(min-width: 1024px)').matches) setHoja(true);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <section className="placa min-w-0 rounded-2xl p-4 md:p-5 lg:col-span-8">
        <h2 className="text-3xl font-bold">Gasto por día</h2>
        <p className="mt-1 text-tinta-2">Arriba de cada barra, las charlas que trajo. Tocá un día para ver el detalle.</p>
        {dias.length === 0 ? (
          <p className="mt-4 text-tinta-2">No hubo gasto en estos días.</p>
        ) : (
          <>
            <div className="mt-5 flex flex-row-reverse overflow-x-auto pb-1">
              <div
                className="grid h-60 min-w-full items-end gap-1"
                style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(20px, 1fr))` }}
              >
                {dias.map((d, i) => (
                  <button
                    key={d.fecha}
                    type="button"
                    onClick={() => tocar(d.fecha)}
                    aria-label={`${diaLargo(d.fecha)}: ${pesos(d.gasto)}, ${charlasTexto(d.charlas)}`}
                    aria-pressed={elegido?.fecha === d.fecha}
                    className="group flex h-full min-w-0 flex-col items-center justify-end gap-1 rounded-md transition-transform duration-100 active:scale-[0.975]"
                  >
                    <span className="text-sm leading-none tabular-nums">{d.charlas}</span>
                    <span
                      className={`flex w-full origin-bottom animate-crecer flex-col-reverse gap-px overflow-hidden rounded-t-[3px] ${d.fecha === hoy ? 'opacity-60' : ''}`}
                      style={{ height: `${Math.max(2, (d.gasto / maximo) * 78)}%`, animationDelay: `${i * 18}ms` }}
                    >
                      {d.partes.map((p) => (
                        <span
                          key={p.anuncio}
                          className="w-full transition-opacity duration-200"
                          style={{
                            flexGrow: p.gasto,
                            background: colorDe(anuncios.indexOf(p.anuncio)),
                            opacity: resaltado && resaltado !== p.anuncio ? 0.25 : 1,
                          }}
                        />
                      ))}
                    </span>
                    <span
                      className={`h-4 text-sm leading-none whitespace-nowrap ${elegido?.fecha === d.fecha ? 'font-semibold text-tinta' : 'text-tinta-2'}`}
                    >
                      {(dias.length - 1 - i) % cada === 0 ? (d.fecha === hoy ? 'Hoy' : String(Number(d.fecha.slice(8)))) : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-tinta-2">
              {anuncios.map((a, i) => (
                <li key={a} className="flex items-center gap-1.5">
                  <span className="size-3 rounded-sm" style={{ background: colorDe(i) }} />
                  {a}
                </li>
              ))}
            </ul>
            {dias.some((d) => d.fecha === hoy) ? <p className="mt-2 text-sm text-tinta-3">Hoy todavía está en curso.</p> : null}
          </>
        )}
      </section>

      <aside className="placa hidden rounded-2xl p-5 lg:col-span-4 lg:block" aria-live="polite">
        {elegido ? (
          <>
            <h3 className="mb-2 text-2xl font-bold first-letter:uppercase">{diaLargo(elegido.fecha)}</h3>
            <Detalle dia={elegido} anuncios={anuncios} />
          </>
        ) : (
          <p className="text-tinta-2">Sin datos en estos días.</p>
        )}
      </aside>

      <Dialogo forma="hoja" abierto={hoja} onCerrar={() => setHoja(false)} titulo={elegido ? diaCorto(elegido.fecha) : ''}>
        {elegido ? <Detalle dia={elegido} anuncios={anuncios} /> : null}
      </Dialogo>
    </div>
  );
}

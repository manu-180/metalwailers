'use client';

import { useState } from 'react';
import { IconoAbajo } from '@/components/ui/iconos';
import type { Resumen } from '@/lib/pauta/resumen';
import { charlasTexto, colorDe, diaCorto, pesos } from './formato';

type Anuncio = Resumen['porAnuncio'][number];

function Detalle({ a, color, hoy }: { a: Anuncio; color: string; hoy: string }) {
  const [todos, setTodos] = useState(false);
  const maximo = Math.max(1, ...a.porDia.map((d) => d.gasto));
  const cifras = [
    { titulo: 'Gastado', valor: pesos(a.gasto) },
    { titulo: 'Charlas', valor: a.charlas.toLocaleString('es-AR') },
    { titulo: 'Cada una', valor: a.costo === null ? '—' : pesos(a.costo) },
  ];
  return (
    <div className="mx-2 border-t border-linea py-3">
      <dl className="grid grid-cols-3 gap-2">
        {cifras.map((c) => (
          <div key={c.titulo}>
            <dt className="text-sm text-tinta-2">{c.titulo}</dt>
            <dd className="font-titulo text-2xl font-bold tabular-nums">{c.valor}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-2">
        {(todos ? a.porDia : a.porDia.slice(0, 7)).map((d, i) => (
          <li key={d.fecha} className="flex min-h-11 items-center gap-2 border-t border-linea/60">
            <span className="w-14 shrink-0 text-sm text-tinta-2">{d.fecha === hoy ? 'Hoy' : diaCorto(d.fecha)}</span>
            <span className="h-2 min-w-0 flex-1" aria-hidden="true">
              <span
                className="block h-full origin-left animate-llenar rounded-full"
                style={{ width: `${(d.gasto / maximo) * 100}%`, background: color, animationDelay: `${Math.min(i, 8) * 20}ms` }}
              />
            </span>
            <span className="w-44 shrink-0 text-right text-base leading-tight tabular-nums">
              {pesos(d.gasto)}
              <span className="block text-sm text-tinta-3">
                {d.charlas ? `${charlasTexto(d.charlas)} · ${pesos(d.gasto / d.charlas)} c/u` : 'Sin charlas'}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {a.porDia.length > 7 ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setTodos((t) => !t);
          }}
          className="min-h-11 rounded-lg px-2 font-semibold text-brasa-texto"
        >
          {todos ? 'Ver menos' : 'Ver todos'}
        </button>
      ) : null}
    </div>
  );
}

export function PorAnuncio({
  lista,
  total,
  anuncios,
  hoy,
  abiertos,
  onTocar,
}: {
  lista: Anuncio[];
  total: number;
  anuncios: string[];
  hoy: string;
  abiertos: string[];
  onTocar: (anuncio: string) => void;
}) {
  return (
    <ul className="mt-3 flex flex-col gap-2">
      {lista.map((a) => {
        const abierto = abiertos.includes(a.anuncio);
        const color = colorDe(anuncios.indexOf(a.anuncio));
        return (
          <li key={a.anuncio}>
            <div
              onClick={() => {
                if (!window.getSelection()?.toString()) onTocar(a.anuncio);
              }}
              className={`cursor-pointer rounded-xl border border-linea transition-colors duration-200 ${abierto ? 'bg-alta/60' : 'hover:bg-alta/40'}`}
            >
              <button
                type="button"
                aria-expanded={abierto}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-transform duration-100 active:scale-[0.985]"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-center gap-2">
                    <span className="size-3 shrink-0 rounded-sm" style={{ background: color }} />
                    <span className="min-w-0 flex-1 font-semibold">{a.anuncio}</span>
                    <span className="tabular-nums">{pesos(a.gasto)}</span>
                  </span>
                  <span className="text-sm text-tinta-2 tabular-nums">
                    {a.costo === null ? 'Sin charlas todavía' : `${charlasTexto(a.charlas)} · ${pesos(a.costo)} cada una`}
                  </span>
                  <span className="h-1 w-full rounded-full bg-alta" aria-hidden="true">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${(a.gasto / Math.max(1, total)) * 100}%`, background: color }}
                    />
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`grid size-8 shrink-0 place-items-center rounded-full border border-control transition-[rotate,background-color] duration-300 ease-salida ${abierto ? 'rotate-180 bg-fondo' : ''}`}
                >
                  <IconoAbajo />
                </span>
              </button>
              <div
                inert={!abierto}
                className={`grid transition-[grid-template-rows,opacity] ease-salida motion-reduce:transition-none ${
                  abierto ? 'grid-rows-[1fr] opacity-100 duration-[450ms]' : 'grid-rows-[0fr] opacity-0 duration-[380ms]'
                }`}
              >
                <div className="min-h-0 overflow-hidden">
                  <Detalle a={a} color={color} hoy={hoy} />
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

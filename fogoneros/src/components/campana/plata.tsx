'use client';

import { useState, useTransition } from 'react';
import { anotarAporte, borrarAporte } from '@/app/(panel)/campana/acciones';
import { useAviso } from '@/components/ui/avisos';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Dialogo } from '@/components/ui/dialogo';
import { IconoCruz } from '@/components/ui/iconos';
import type { Aporte, Resumen } from '@/lib/pauta/resumen';
import { diaCorto, pesos } from './formato';

const DESTINOS = { meta: 'Instagram y Facebook', mercadolibre: 'Mercado Libre' } as const;

function Barra({ usado, total, alto = 'h-3.5' }: { usado: number; total: number; alto?: string }) {
  const parte = total > 0 ? Math.min(1, usado / total) : 0;
  return (
    <div className={`overflow-hidden rounded-full bg-alta ${alto}`} aria-hidden="true">
      <div className="h-full origin-left animate-llenar rounded-full bg-brasa" style={{ width: `${parte * 100}%` }} />
    </div>
  );
}

export function PlacaPlata({ r }: { r: Resumen }) {
  const total = r.llegaMeta + r.pusoMercadoLibre;
  const queda = total - r.gastado;
  return (
    <section aria-label="Plata de la publicidad" className="placa flex flex-col gap-4 rounded-2xl border-brasa/30 p-4 md:p-5">
      <div>
        <p className="font-semibold text-brasa-texto">{queda < 0 ? 'Se gastó de más' : 'Te queda'}</p>
        <p className={`font-titulo text-7xl leading-none font-bold tabular-nums ${queda < 0 ? 'text-peligro' : ''}`}>
          {pesos(Math.abs(queda))}
        </p>
      </div>
      <Barra usado={r.gastado} total={total} />
      <p className="flex flex-wrap justify-between gap-x-4 text-tinta-2 tabular-nums">
        <span>Pusiste {pesos(r.puso)}</span>
        <span>Se gastó {pesos(r.gastado)}</span>
      </p>
      <dl className="flex flex-col gap-3 border-t border-linea pt-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between gap-3">
            <dt className="font-semibold">{DESTINOS.meta}</dt>
            <dd className="shrink-0 text-right tabular-nums">
              {r.quedaMeta > 0 ? `quedan ${pesos(r.quedaMeta)}` : 'Se terminó la plata'}
            </dd>
          </div>
          <Barra usado={r.gastado} total={r.llegaMeta} alto="h-1.5" />
          {r.quedaMeta > 0 && r.diasQueAlcanza !== null ? (
            <p className="text-sm text-tinta-2">
              {r.diasQueAlcanza === 0 ? 'Se termina hoy' : `Alcanza para unos ${r.diasQueAlcanza} ${r.diasQueAlcanza === 1 ? 'día' : 'días'}`} poniendo{' '}
              {pesos(r.porDiaPrevisto)} por día
            </p>
          ) : null}
        </div>
        {r.pusoMercadoLibre > 0 ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between gap-3">
              <dt className="font-semibold">{DESTINOS.mercadolibre}</dt>
              <dd className="tabular-nums">quedan {pesos(r.pusoMercadoLibre)}</dd>
            </div>
            <Barra usado={0} total={r.pusoMercadoLibre} alto="h-1.5" />
            <p className="text-sm text-tinta-2">Todavía sin gastar</p>
          </div>
        ) : null}
      </dl>
    </section>
  );
}

export function PlacaAportes({
  aportes,
  onCambio,
  recargo,
  hoy,
  puedeAnotar,
}: {
  aportes: Aporte[];
  onCambio: (cambio: (a: Aporte[]) => Aporte[]) => void;
  recargo: number;
  hoy: string;
  puedeAnotar: boolean;
}) {
  const avisar = useAviso();
  const [abierto, setAbierto] = useState(false);
  const [guardando, iniciar] = useTransition();
  const [destino, setDestino] = useState<Aporte['destino']>('meta');
  const ordenar = (lista: Aporte[]) => [...lista].sort((a, b) => a.fecha.localeCompare(b.fecha));

  async function poner(datos: Omit<Aporte, 'id'> & { id?: string }) {
    const r = await anotarAporte(datos);
    if (!r.ok) return avisar('error', r.error);
    onCambio((a) => ordenar([...a, r.aporte]));
    return r.aporte;
  }

  async function sacar(aporte: Aporte, conDeshacer: boolean) {
    onCambio((a) => a.filter((x) => x.id !== aporte.id));
    const r = await borrarAporte(aporte.id);
    if (!r.ok) {
      onCambio((a) => ordenar([...a, aporte]));
      return avisar('error', r.error);
    }
    if (conDeshacer) {
      avisar('ok', 'Borrado', { texto: 'Deshacer', alHacer: () => void poner({ ...aporte, monto: Number(aporte.monto) }) });
    }
  }

  function guardar(form: FormData) {
    const monto = Number(String(form.get('monto')).replace(/\D/g, ''));
    iniciar(async () => {
      const nuevo = await poner({ fecha: String(form.get('fecha')), monto, destino });
      if (!nuevo) return;
      setAbierto(false);
      avisar('ok', 'Anotado', { texto: 'Deshacer', alHacer: () => void sacar(nuevo, false) });
    });
  }

  return (
    <section className="placa flex flex-col gap-3 rounded-2xl p-4 md:p-5">
      <h2 className="text-3xl font-bold">Lo que pusiste</h2>
      {aportes.length === 0 ? <p className="text-tinta-2">Todavía no hay plata cargada.</p> : null}
      <ul className="flex flex-col divide-y divide-linea">
        {aportes.map((a) => (
          <li key={a.id} className="flex min-h-12 items-center gap-3 py-2">
            <span className="w-16 shrink-0 text-tinta-2 tabular-nums">{diaCorto(a.fecha)}</span>
            <span className="min-w-0 flex-1">{DESTINOS[a.destino]}</span>
            <span className="font-semibold tabular-nums">{pesos(Number(a.monto))}</span>
            {puedeAnotar ? (
              <button
                type="button"
                onClick={() => void sacar(a, true)}
                aria-label={`Borrar ${pesos(Number(a.monto))} del ${diaCorto(a.fecha)}`}
                className="-mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-tinta-3 hover:bg-alta hover:text-tinta"
              >
                <IconoCruz />
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {recargo > 0 ? (
        <p className="border-t border-linea pt-3 text-tinta-2">
          La tarjeta cobra un {recargo.toLocaleString('es-AR')}% de más: de cada $ 100 que ponés, a los anuncios llegan ${' '}
          {Math.round(10000 / (100 + recargo))}.
        </p>
      ) : null}
      {puedeAnotar ? (
        <>
          <Boton variante="secundario" className="self-start" onClick={() => setAbierto(true)}>
            Anotar plata
          </Boton>
          <Dialogo abierto={abierto} onCerrar={() => setAbierto(false)} titulo="Anotar plata">
            <form action={guardar} className="flex flex-col gap-4">
              <Campo etiqueta="Cuánto" name="monto" inputMode="numeric" required placeholder="500.000" />
              <Campo etiqueta="Qué día" name="fecha" type="date" required defaultValue={hoy} max={hoy} />
              <div role="group" aria-label="Para qué" className="grid grid-cols-2 gap-2">
                {(Object.keys(DESTINOS) as Aporte['destino'][]).map((d) => (
                  <Boton key={d} variante={destino === d ? 'primario' : 'secundario'} aria-pressed={destino === d} onClick={() => setDestino(d)}>
                    {DESTINOS[d]}
                  </Boton>
                ))}
              </div>
              <Boton type="submit" grande disabled={guardando}>
                {guardando ? 'Anotando…' : 'Anotar'}
              </Boton>
            </form>
          </Dialogo>
        </>
      ) : null}
    </section>
  );
}

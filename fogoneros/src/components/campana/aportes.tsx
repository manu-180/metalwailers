'use client';

import { useState, useTransition } from 'react';
import { anotarAporte, borrarAporte } from '@/app/(panel)/campana/acciones';
import { useAviso } from '@/components/ui/avisos';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Dialogo } from '@/components/ui/dialogo';
import { IconoCruz } from '@/components/ui/iconos';
import type { Aporte } from '@/lib/pauta/resumen';
import { diaCorto, pesos } from './formato';

export const DESTINOS = { meta: 'Instagram y Facebook', mercadolibre: 'Mercado Libre' } as const;

export function PlacaAportes({
  aportes,
  onCambio,
  hoy,
  puedeAnotar,
}: {
  aportes: Aporte[];
  onCambio: (cambio: (a: Aporte[]) => Aporte[]) => void;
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

'use client';

import { useState } from 'react';
import { Boton } from '@/components/ui/boton';
import { Campo } from '@/components/ui/campo';
import { Dialogo } from '@/components/ui/dialogo';
import type { Resumen } from '@/lib/pauta/resumen';
import { DESTINOS } from './aportes';
import { montoEscrito, pesos, porciento } from './formato';

const RAYAS = 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--color-acero) 55%, transparent) 0 3px, transparent 3px 6px)';

function Barra({ usado, total }: { usado: number; total: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-alta" aria-hidden="true">
      <div
        className="h-full origin-left animate-llenar rounded-full bg-brasa"
        style={{ width: `${total > 0 ? Math.min(100, (usado / total) * 100) : 0}%` }}
      />
    </div>
  );
}

function BarraPlata({ r }: { r: Resumen }) {
  const parte = (n: number) => `${r.pusoMeta > 0 ? Math.min(100, (n / r.pusoMeta) * 100) : 0}%`;
  return (
    <div>
      <div className="flex h-3.5 overflow-hidden rounded-full bg-alta" aria-hidden="true">
        <div className="h-full shrink-0 origin-left animate-llenar bg-brasa" style={{ width: parte(r.gastado) }} />
        {r.interes === null ? (
          <div className="h-full w-2.5 shrink-0" style={{ background: RAYAS }} />
        ) : (
          <div
            className="h-full shrink-0 origin-left animate-llenar bg-acero"
            style={{ width: parte(r.interes), animationDelay: '120ms' }}
          />
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-tinta-2">
        {[
          { texto: 'Anuncios', fondo: 'var(--color-brasa)' },
          { texto: 'Interés', fondo: r.interes === null ? RAYAS : 'var(--color-acero)' },
          { texto: 'Queda', fondo: 'var(--color-alta)' },
        ].map((l) => (
          <li key={l.texto} className="flex items-center gap-1.5">
            <span className="size-3 rounded-sm border border-linea" style={{ background: l.fondo }} />
            {l.texto}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CargarInteres({ medido, onGuardar }: { medido: boolean; onGuardar: (pct: number) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [cobrado, setCobrado] = useState('');
  const [debitado, setDebitado] = useState('');
  const facebook = montoEscrito(cobrado);
  const tarjeta = montoEscrito(debitado);
  const completos = facebook > 0 && tarjeta > 0;
  const pct = completos ? Math.round((tarjeta / facebook - 1) * 10_000) / 100 : 0;
  const error = !completos
    ? null
    : pct < 0
      ? 'La tarjeta no puede debitar menos de lo que cobró Facebook.'
      : pct > 100
        ? 'Revisá los montos: es más del doble.'
        : null;

  return (
    <>
      <Boton
        variante="secundario"
        className="text-base"
        onClick={() => {
          setCobrado('');
          setDebitado('');
          setAbierto(true);
        }}
      >
        {medido ? 'Corregir interés' : 'Cargar interés'}
      </Boton>
      <Dialogo
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo="Interés de la tarjeta"
        descripcion="Usá un mismo cobro, o la suma de los mismos cobros en los dos lados."
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!completos || error) return;
            setAbierto(false);
            onGuardar(pct);
          }}
        >
          <Campo etiqueta="Facebook cobró" autoFocus inputMode="decimal" value={cobrado} onChange={(e) => setCobrado(e.target.value)} />
          <Campo etiqueta="La tarjeta te debitó" inputMode="decimal" value={debitado} onChange={(e) => setDebitado(e.target.value)} />
          <div aria-live="polite">
            {!completos ? (
              <p className="text-tinta-2">Completá los dos montos</p>
            ) : error ? (
              <p className="font-semibold text-peligro">{error}</p>
            ) : (
              <>
                <p className="font-titulo text-4xl font-bold tabular-nums">Interés: {porciento(pct)}</p>
                <p className="text-tinta-2 tabular-nums">{pesos(tarjeta - facebook)} de más</p>
              </>
            )}
          </div>
          <Boton type="submit" grande disabled={!completos || Boolean(error)}>
            Guardar
          </Boton>
        </form>
      </Dialogo>
    </>
  );
}

function Fila({ nombre, children, fuerte }: { nombre: React.ReactNode; children: React.ReactNode; fuerte?: boolean }) {
  return (
    <div className={`flex min-h-11 items-center justify-between gap-3 ${fuerte ? 'border-t border-linea font-semibold' : ''}`}>
      <dt className="flex items-center gap-2">{nombre}</dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  );
}

export function PlacaPlata({ r, puedeAnotar, onInteres }: { r: Resumen; puedeAnotar: boolean; onInteres: (pct: number) => void }) {
  const medido = r.pct !== null;
  const pasado = r.queda < 0;
  const cerca = medido ? '' : 'cerca de ';
  return (
    <section aria-label="Plata de la publicidad" className="placa flex flex-col gap-4 rounded-2xl border-brasa/30 p-4 md:p-5">
      <div>
        <p className="font-semibold text-brasa-texto">{pasado ? 'Se gastó de más' : medido ? 'Te queda' : 'Te quedan cerca de'}</p>
        <p className={`font-titulo text-7xl leading-none font-bold tabular-nums ${pasado ? 'text-peligro' : ''}`}>
          {pesos(Math.abs(r.queda))}
        </p>
        {medido ? null : <p className="mt-1 text-tinta-2">Falta restarle el interés de la tarjeta. Puede ser un poco menos.</p>}
      </div>
      <BarraPlata r={r} />

      <div className="grid gap-4 border-t border-linea pt-2 md:grid-cols-2 md:gap-5">
        <div>
          <dl>
            <Fila nombre="Pusiste">{pesos(r.pusoMeta)}</Fila>
            <Fila nombre="Anuncios">− {pesos(r.gastado)}</Fila>
            <Fila
              nombre={
                <>
                  Interés
                  <span
                    className={`rounded-full px-2 py-0.5 text-sm font-semibold whitespace-nowrap tabular-nums ${
                      medido ? 'bg-alta' : 'border border-dashed border-acero text-tinta-2'
                    }`}
                  >
                    {r.pct === null ? 'Sin medir' : porciento(r.pct)}
                  </span>
                </>
              }
            >
              {r.interes === null ? '—' : `− ${pesos(r.interes)}`}
            </Fila>
            <Fila nombre="Salió de la tarjeta" fuerte>
              {pesos(r.salio)}
              {medido ? null : <span className="block text-sm font-normal text-tinta-3">más el interés</span>}
            </Fila>
            <Fila nombre={<span className="text-brasa-texto">Te queda</span>} fuerte>
              <span className="text-brasa-texto">
                {cerca}
                {pesos(r.queda)}
              </span>
            </Fila>
          </dl>
          {r.pct !== null ? (
            <p className="text-sm text-tinta-3">Por cada $ 100 en anuncios, la tarjeta cobra $ {r.pct.toLocaleString('es-AR')} más.</p>
          ) : null}
          {puedeAnotar ? (
            <div className="mt-2">
              <CargarInteres medido={medido} onGuardar={onInteres} />
            </div>
          ) : null}
        </div>

        <dl className="flex flex-col gap-4 border-t border-linea pt-4 md:border-t-0 md:border-l md:pt-2 md:pl-5">
          <div className="flex flex-col gap-1.5">
            <dt className="font-semibold">{DESTINOS.meta}</dt>
            <dd className="flex flex-col gap-1.5">
              <span className="tabular-nums">{r.queda > 0 ? `quedan ${cerca}${pesos(r.queda)}` : 'Se terminó la plata'}</span>
              <Barra usado={r.salio} total={r.pusoMeta} />
              {r.queda > 0 && r.diasQueAlcanza !== null ? (
                <span className="text-sm text-tinta-2">
                  {r.diasQueAlcanza === 0
                    ? 'Se termina hoy'
                    : `Alcanza para unos ${r.diasQueAlcanza} ${r.diasQueAlcanza === 1 ? 'día' : 'días'}`}{' '}
                  poniendo {pesos(r.porDiaPrevisto)} por día
                </span>
              ) : null}
            </dd>
          </div>
          <div className="flex flex-col gap-1.5">
            <dt className="font-semibold">{DESTINOS.mercadolibre}</dt>
            <dd className="flex flex-col gap-1.5">
              <span className="tabular-nums">{r.pusoMercadoLibre > 0 ? `quedan ${pesos(r.pusoMercadoLibre)}` : pesos(0)}</span>
              <Barra usado={0} total={r.pusoMercadoLibre} />
              <span className="text-sm text-tinta-2">
                {r.pusoMercadoLibre > 0 ? 'Todavía sin gastar' : 'Todavía no pusiste plata acá'}
              </span>
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

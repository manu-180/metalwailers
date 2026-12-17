'use client';

import { useState } from 'react';
import { guardarInteres } from '@/app/(panel)/campana/acciones';
import { useAviso } from '@/components/ui/avisos';
import { sumarDias } from '@/lib/periodo';
import { resumirPauta, type Aporte, type Estado, type FilaDia } from '@/lib/pauta/resumen';
import { PorAnuncio } from './anuncios';
import { PlacaAportes } from './aportes';
import { GastoPorDia } from './dias';
import { diaCorto, pesos } from './formato';
import { PlacaPlata } from './plata';
import { PlacaVentas } from './ventas';
import { nombresDeAnuncios, resumirVentas, type VentaMarcada } from '@/lib/pauta/ventas';

const PERIODOS = [
  { dias: 7, texto: '7 días' },
  { dias: 14, texto: '14 días' },
  { dias: 0, texto: 'Todo' },
];

type Props = {
  filas: FilaDia[];
  ventas: VentaMarcada[];
  sinMarcar: number;
  aportes: Aporte[];
  estado: Estado;
  hoy: string;
  horasSinActualizar: number | null;
  viejo: boolean;
  puedeAnotar: boolean;
};

function hace(horas: number) {
  if (horas < 1) return `hace ${Math.max(1, Math.round(horas * 60))} min`;
  if (horas < 48) return `hace ${Math.round(horas)} h`;
  return `hace ${Math.round(horas / 24)} días`;
}

export function Campana({ filas, ventas, sinMarcar, aportes: iniciales, estado, hoy, horasSinActualizar, viejo, puedeAnotar }: Props) {
  const [aportes, setAportes] = useState(iniciales);
  const [vistos, setVistos] = useState(iniciales);
  if (vistos !== iniciales) {
    setVistos(iniciales);
    setAportes(iniciales);
  }
  const [periodo, setPeriodo] = useState(0);
  const [abiertos, setAbiertos] = useState<string[]>([]);
  const resaltado = abiertos.at(-1) ?? null;
  const avisar = useAviso();
  const [pct, setPct] = useState(estado.recargo_pct);
  const [pctVisto, setPctVisto] = useState(estado.recargo_pct);
  if (pctVisto !== estado.recargo_pct) {
    setPctVisto(estado.recargo_pct);
    setPct(estado.recargo_pct);
  }

  async function cambiarInteres(nuevo: number | null, conDeshacer: boolean) {
    const antes = pct;
    setPct(nuevo);
    const r = await guardarInteres(nuevo);
    if (!r.ok) {
      setPct(antes);
      return avisar('error', r.error);
    }
    if (conDeshacer) {
      avisar('ok', 'Interés guardado', {
        texto: 'Deshacer',
        alHacer: () => {
          setPct(antes);
          void guardarInteres(antes === null ? null : Number(antes));
        },
      });
    }
  }
  const [todos, setTodos] = useState(false);

  const medido = { ...estado, recargo_pct: pct };
  const total = resumirPauta(filas, aportes, medido);
  const desde = periodo ? sumarDias(hoy, 1 - periodo) : '';
  const corte = resumirPauta(
    filas.filter((f) => f.fecha >= desde),
    aportes,
    medido,
  );
  // Los colores salen de la historia completa: cambiar de período no repinta un anuncio.
  const anuncios = total.anuncios;
  const tarjetas = [
    { titulo: 'Gastado en anuncios', valor: pesos(corte.gastado) },
    { titulo: 'Charlas', valor: corte.charlas.toLocaleString('es-AR') },
    { titulo: 'Costo por charla', valor: corte.costoPorCharla === null ? '—' : pesos(corte.costoPorCharla) },
    { titulo: 'Días con anuncios', valor: corte.dias.length.toLocaleString('es-AR') },
  ];
  const tabla = [...corte.dias].reverse();
  const filasCorte = filas.filter((f) => f.fecha >= desde);
  const v = resumirVentas(
    ventas.filter((x) => x.dia >= desde),
    filasCorte,
    nombresDeAnuncios(filas),
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 md:px-8 md:py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-5xl font-bold">Campaña</h1>
        {horasSinActualizar !== null ? <p className="text-sm text-tinta-3">Actualizado {hace(horasSinActualizar)}</p> : null}
      </div>
      {viejo ? (
        <p role="status" className="rounded-xl bg-peligro-fondo px-4 py-3">
          {horasSinActualizar === null ? 'Todavía no llegaron los datos de los anuncios.' : 'Hace rato que no se actualiza. Puede faltar el gasto más reciente.'}
        </p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="animate-entra lg:col-span-7">
          <PlacaPlata r={total} puedeAnotar={puedeAnotar} onInteres={(n) => void cambiarInteres(n, true)} />
        </div>
        <div className="animate-entra lg:col-span-5" style={{ animationDelay: '40ms' }}>
          <PlacaAportes aportes={aportes} onCambio={setAportes} hoy={hoy} puedeAnotar={puedeAnotar} />
        </div>
      </div>

      <div role="group" aria-label="Período" className="flex gap-1 self-start rounded-full border border-linea bg-placa p-1">
        {PERIODOS.map((p) => (
          <button
            key={p.dias}
            type="button"
            aria-pressed={periodo === p.dias}
            onClick={() => setPeriodo(p.dias)}
            className={`h-11 rounded-full px-4 font-medium transition-[background-color,color,transform] duration-200 active:scale-[0.96] ${
              periodo === p.dias ? 'bg-alta text-tinta' : 'text-tinta-3 hover:text-tinta'
            }`}
          >
            {p.texto}
          </button>
        ))}
      </div>

      <section aria-label="Números del período" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tarjetas.map((t) => (
          <div key={t.titulo} className="placa flex flex-col justify-between gap-3 rounded-2xl p-4">
            <p className="text-tinta-2">{t.titulo}</p>
            <p className="font-titulo text-3xl leading-none font-bold tabular-nums sm:text-4xl xl:text-5xl">{t.valor}</p>
          </div>
        ))}
      </section>

      <PlacaVentas v={v} dias={corte.dias} hoy={hoy} sinMarcar={sinMarcar} />

      <GastoPorDia dias={corte.dias} anuncios={anuncios} hoy={hoy} resaltado={resaltado} />

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <section className="placa rounded-2xl p-4 md:p-5 lg:col-span-6">
          <h2 className="text-3xl font-bold">Por anuncio</h2>
          <PorAnuncio
            lista={corte.porAnuncio.filter((a) => a.gasto > 0)}
            total={corte.gastado}
            anuncios={anuncios}
            hoy={hoy}
            abiertos={abiertos}
            onTocar={(anuncio) => setAbiertos((x) => (x.includes(anuncio) ? x.filter((y) => y !== anuncio) : [...x, anuncio]))}
          />
        </section>

        <section className="placa rounded-2xl p-4 md:p-5 lg:col-span-6">
          <h2 className="text-3xl font-bold">Día por día</h2>
          <table className="mt-3 w-full text-right tabular-nums">
            <thead className="text-sm text-tinta-2">
              <tr>
                <th scope="col" className="py-2 text-left font-medium">Día</th>
                <th scope="col" className="py-2 font-medium">Gastado</th>
                <th scope="col" className="py-2 font-medium">Charlas</th>
                <th scope="col" className="py-2 font-medium">Cada una</th>
                <th scope="col" className="py-2 font-medium">Ventas</th>
              </tr>
            </thead>
            <tbody>
              {(todos ? tabla : tabla.slice(0, 7)).map((d) => (
                <tr key={d.fecha} className="border-t border-linea">
                  <th scope="row" className="py-2.5 text-left font-normal">{d.fecha === hoy ? 'Hoy' : diaCorto(d.fecha)}</th>
                  <td>{pesos(d.gasto)}</td>
                  <td>{d.charlas}</td>
                  <td>{d.charlas ? pesos(d.gasto / d.charlas) : '—'}</td>
                  <td className={v.porDia.get(d.fecha)?.ventas ? 'font-bold text-exito' : 'text-tinta-3'}>{v.porDia.get(d.fecha)?.ventas ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {tabla.length > 7 ? (
            <button type="button" onClick={() => setTodos((t) => !t)} className="mt-2 min-h-11 rounded-lg px-2 font-semibold text-brasa-texto">
              {todos ? 'Ver menos' : 'Ver todos'}
            </button>
          ) : null}
        </section>
      </div>
    </div>
  );
}

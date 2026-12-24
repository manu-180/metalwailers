'use client';

import { ChevronDown, Search, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { ESTADOS, NOMBRE_ESTADO, TRABAJOS, coincide, porEntrega, type Estado, type Pedido } from '@/lib/pedidos';
import { useCompu } from './compu';
import { Fijo, Marca } from './marcas';
import { usePanel } from './panel';
import { Compacta, Tarjeta } from './tarjeta';

const COLUMNAS: Estado[] = ['pendiente', 'en_proceso', 'frenado', 'terminado', 'entregado'];
const TOPE = 12;

// Lo entregado se acumula: se ve lo último y el resto queda a un toque.
function Pila({ pedidos, corta, compacta }: { pedidos: Pedido[]; corta?: boolean; compacta?: boolean }) {
  const [todos, setTodos] = useState(false);
  const visibles = corta && !todos ? pedidos.slice(0, TOPE) : pedidos;
  return (
    <div className="grid grid-cols-1 content-start gap-2">
      {visibles.map((p, i) => (compacta ? <Compacta key={p.id} pedido={p} i={i} /> : <Tarjeta key={p.id} pedido={p} i={i} />))}
      {visibles.length < pedidos.length && (
        <button className="boton boton-texto justify-self-start" onClick={() => setTodos(true)}>
          Ver {pedidos.length - visibles.length} más
          <ChevronDown size={17} strokeWidth={2.2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function Pedidos() {
  const { pedidos, mover } = usePanel();
  const compu = useCompu();
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<string | null>(null);
  const [estado, setEstado] = useState<Estado>('en_proceso');
  const [sobre, setSobre] = useState<Estado | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const buscando = busca.trim().length > 0;

  const por = useMemo(() => {
    const m = Object.fromEntries(ESTADOS.map((e) => [e, [] as Pedido[]])) as Record<Estado, Pedido[]>;
    for (const p of pedidos) if ((!tipo || p.tipos.includes(tipo)) && coincide(p, busca)) m[p.estado].push(p);
    for (const e of ESTADOS) m[e].sort(porEntrega);
    m.entregado.reverse();
    return m;
  }, [pedidos, busca, tipo]);

  const usados = useMemo(() => TRABAJOS.filter((t) => pedidos.some((p) => p.tipos.includes(t.id))), [pedidos]);
  const encontrados = ESTADOS.flatMap((e) => por[e]);

  function borrar() {
    setBusca('');
    campo.current?.focus();
  }

  // El filtro también puede ser lo que no deja encontrarlo.
  function empezarDeNuevo() {
    setTipo(null);
    borrar();
  }

  return (
    <div className="grid grid-cols-1 gap-2 lg:gap-5">
      <header className="entra flex flex-wrap items-center gap-x-6 gap-y-4">
        <h1 className="titulo mr-auto text-[28px] leading-[30px] lg:text-[40px] lg:leading-[42px]">Pedidos</h1>
        <div className="relative w-full lg:w-[320px]">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-pizarra" aria-hidden="true" />
          <input ref={campo} className="campo !px-11" placeholder="Buscar cliente o trabajo" aria-label="Buscar cliente o trabajo" value={busca} onChange={(e) => setBusca(e.target.value)} type="search" enterKeyHint="search" autoComplete="off" />
          {buscando && (
            <button className="icono-boton absolute top-1/2 right-0 -translate-y-1/2 text-pizarra lg:right-0.5" onClick={borrar} aria-label="Borrar búsqueda">
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      {usados.length > 1 && (
        <div className="tira-suelta filtros entra" style={{ ['--i' as string]: 1 }} role="group" aria-label="Tipo de trabajo">
          <button className="filtro" aria-pressed={tipo === null} onClick={() => setTipo(null)}>
            <Fijo>Todos</Fijo>
          </button>
          {usados.map((t) => (
            <button key={t.id} className="filtro" aria-pressed={tipo === t.id} onClick={() => setTipo(tipo === t.id ? null : t.id)}>
              <Fijo>{t.nombre}</Fijo>
            </button>
          ))}
        </div>
      )}

      {buscando && encontrados.length === 0 ? (
        <div className="grid min-h-[40dvh] place-items-center text-center">
          <div role="status">
            <p className="titulo text-[22px] leading-[28px]">No hay pedidos con ese nombre</p>
            <button className="boton mt-5" onClick={empezarDeNuevo}>
              Borrar búsqueda
            </button>
          </div>
        </div>
      ) : compu ? (
        <>
          {buscando && por.por_confirmar.length > 0 && (
            <section aria-label={NOMBRE_ESTADO.por_confirmar} className="mb-2 max-w-[760px]">
              <h2 className="grupo-titulo">{NOMBRE_ESTADO.por_confirmar}</h2>
              <Pila pedidos={por.por_confirmar} />
            </section>
          )}
          {/* El navegador da por visible una tarjeta que asoma a medias: con el teclado hay que traerla entera. */}
          <div className="tablero-marco" onFocus={(ev) => ev.target.matches(':focus-visible') && ev.target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })}>
            <div className="tablero">
              {COLUMNAS.map((e, c) => (
                <section
                  key={e}
                  className="columna"
                  aria-label={NOMBRE_ESTADO[e]}
                  data-sobre={sobre === e}
                  style={{ ['--i' as string]: c + 2 }}
                  onDragOver={(ev) => {
                    ev.preventDefault();
                    ev.dataTransfer.dropEffect = 'move';
                    if (sobre !== e) setSobre(e);
                  }}
                  onDragLeave={(ev) => {
                    if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setSobre((s) => (s === e ? null : s));
                  }}
                  onDrop={(ev) => {
                    ev.preventDefault();
                    setSobre(null);
                    mover(ev.dataTransfer.getData('text/plain'), e);
                  }}
                >
                  <h2 className="columna-titulo">
                    <Marca estado={e} />
                    {NOMBRE_ESTADO[e]}
                    <span className="mono">{por[e].length}</span>
                  </h2>
                  <Pila pedidos={por[e]} corta={e === 'entregado' && !buscando} compacta />
                </section>
              ))}
            </div>
          </div>
        </>
      ) : buscando ? (
        <div className="mt-2">
          <Pila pedidos={encontrados} />
        </div>
      ) : (
        <>
          <div className="anclas">
            <div className="tira-suelta pr-8 pl-1.5" role="tablist" aria-label="Estado">
              {COLUMNAS.map((e) => (
                <button key={e} role="tab" id={`estado-${e}`} aria-selected={estado === e} aria-controls="pedidos-del-estado" onClick={() => setEstado(e)} className="ancla">
                  <Marca estado={e} size={12} />
                  <Fijo>{NOMBRE_ESTADO[e]}</Fijo>
                  <span className="mono">{por[e].length}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3" key={estado} id="pedidos-del-estado" role="tabpanel" aria-labelledby={`estado-${estado}`}>
            {por[estado].length === 0 ? <p className="py-10 text-center text-pizarra">Nada {NOMBRE_ESTADO[estado].toLowerCase()}</p> : <Pila pedidos={por[estado]} corta={estado === 'entregado'} />}
          </div>
        </>
      )}
    </div>
  );
}

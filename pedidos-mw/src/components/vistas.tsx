'use client';

import { Check, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ESTADOS, NOMBRE_ESTADO, TRABAJOS, fechaCorta, pagado, plata, porEntrega, saldo, type Estado, type Pedido } from '@/lib/pedidos';
import { EstadoDe, LogoWhatsApp } from './marcas';
import { usePanel } from './panel';
import { Compacta, Miniatura, Tarjeta } from './tarjeta';

function Vacio({ texto }: { texto: string }) {
  return <p className="py-6 text-pizarra">{texto}</p>;
}

function Lista({ pedidos, vacio }: { pedidos: Pedido[]; vacio: string }) {
  if (pedidos.length === 0) return <Vacio texto={vacio} />;
  return (
    <div className="grid grid-cols-1 gap-2">
      {pedidos.map((p, i) => (
        <Tarjeta key={p.id} pedido={p} i={i} />
      ))}
    </div>
  );
}

const COLUMNAS: Estado[] = ['pendiente', 'en_proceso', 'frenado', 'terminado', 'entregado'];

export function Pedidos() {
  const { pedidos, mover } = usePanel();
  const [busca, setBusca] = useState('');
  const [tipo, setTipo] = useState<string | null>(null);
  const [estado, setEstado] = useState<Estado>('en_proceso');
  const [sobre, setSobre] = useState<Estado | null>(null);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return pedidos.filter((p) => p.estado !== 'por_confirmar' && (!tipo || p.tipos.includes(tipo)) && (!q || `${p.cliente} ${p.descripcion} ${p.telefono}`.toLowerCase().includes(q)));
  }, [pedidos, busca, tipo]);

  const por = useMemo(() => {
    const m = Object.fromEntries(ESTADOS.map((e) => [e, [] as Pedido[]])) as Record<Estado, Pedido[]>;
    for (const p of filtrados) m[p.estado].push(p);
    for (const e of ESTADOS) m[e].sort(porEntrega);
    return m;
  }, [filtrados]);

  const usados = useMemo(() => TRABAJOS.filter((t) => pedidos.some((p) => p.tipos.includes(t.id))), [pedidos]);
  const buscando = busca.trim().length > 0;

  return (
    <div className="grid grid-cols-1 gap-5">
      <header className="entra flex flex-wrap items-center gap-3">
        <h1 className="titulo mr-auto text-[34px] font-semibold leading-none lg:text-[40px]">Pedidos</h1>
        <label className="relative order-last w-full lg:order-none lg:w-[300px]">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-pizarra" />
          <input className="campo !pl-10" placeholder="Buscar cliente o trabajo" aria-label="Buscar cliente o trabajo" value={busca} onChange={(e) => setBusca(e.target.value)} type="search" enterKeyHint="search" />
        </label>
      </header>

      <div className="tira-suelta entra -mx-4 gap-1 px-1.5 lg:mx-0 lg:px-0" style={{ ['--i' as string]: 1 }} role="group" aria-label="Tipo de trabajo">
        <button className="ancla" aria-pressed={tipo === null} onClick={() => setTipo(null)}>
          Todos
        </button>
        {usados.map((t) => (
          <button key={t.id} className="ancla" aria-pressed={tipo === t.id} onClick={() => setTipo(tipo === t.id ? null : t.id)}>
            {t.nombre}
          </button>
        ))}
      </div>

      <div className="hidden items-start gap-5 lg:grid lg:grid-cols-5">
        {COLUMNAS.map((e, c) => (
          <section
            key={e}
            className="columna min-w-0"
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
            <h2 className="mb-3 flex items-center gap-2">
              <EstadoDe estado={e} />
              <span className="mono text-pizarra">{por[e].length}</span>
            </h2>
            <div className="grid min-h-28 content-start gap-3">
              {por[e].map((p, i) => (
                <Compacta key={p.id} pedido={p} i={i} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:hidden">
        {!buscando && (
          <div className="tira-suelta -mx-4 border-b border-linea px-1.5" role="tablist" aria-label="Estado">
            {COLUMNAS.map((e) => (
              <button key={e} role="tab" aria-selected={estado === e} onClick={() => setEstado(e)} className="ancla">
                {NOMBRE_ESTADO[e]}
                <span className="mono">{por[e].length}</span>
              </button>
            ))}
          </div>
        )}
        <div key={buscando ? 'b' : estado}>
          <Lista pedidos={buscando ? filtrados : por[estado]} vacio={buscando ? 'No hay pedidos con ese nombre' : `Nada ${NOMBRE_ESTADO[estado].toLowerCase()}`} />
        </div>
      </div>
    </div>
  );
}

export function Cobros() {
  const { pedidos, tablero, abrir, hoy } = usePanel();
  const deben = useMemo(() => pedidos.filter((p) => p.estado !== 'por_confirmar' && (saldo(p) ?? 0) > 0).sort((a, b) => (saldo(b) ?? 0) - (saldo(a) ?? 0)), [pedidos]);
  const pagaron = useMemo(() => {
    const ultimo = (p: Pedido) => p.pagos.reduce((m, x) => (x.fecha > m ? x.fecha : m), '');
    return pedidos
      .filter((p) => p.estado !== 'por_confirmar' && p.presupuesto != null && p.pagos.length > 0 && (saldo(p) ?? 1) <= 0)
      .sort((a, b) => ultimo(b).localeCompare(ultimo(a)) || a.cliente.localeCompare(b.cliente, 'es'))
      .map((p) => ({ p, cuando: ultimo(p) }));
  }, [pedidos]);
  const mes = hoy.slice(0, 7);
  const cobradoMes = useMemo(() => pedidos.flatMap((p) => p.pagos).filter((x) => x.fecha.startsWith(mes)).reduce((s, x) => s + x.monto, 0), [pedidos, mes]);
  const sinPrecio = pedidos.filter((p) => p.presupuesto == null && p.estado !== 'por_confirmar' && p.estado !== 'entregado');

  return (
    <div className="grid grid-cols-1 gap-8">
      <header className="entra flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div>
          <p className="text-[15px] font-semibold text-pizarra">A cobrar</p>
          <p className="cifra mt-1 text-[52px] font-semibold leading-[0.95] lg:text-[72px]">{plata(tablero.aCobrar)}</p>
        </div>
        <div className="lg:text-right">
          <p className="text-[15px] font-semibold text-pizarra">Cobrado este mes</p>
          <p className="cifra mt-1 text-[28px] font-semibold leading-none text-verde lg:text-[32px]">{plata(cobradoMes)}</p>
        </div>
      </header>

      {deben.length === 0 ? (
        <Vacio texto="Nadie debe nada" />
      ) : (
        <div className="bloque divide-y divide-linea overflow-hidden">
          {deben.map((p, i) => {
            const pago = pagado(p);
            const total = p.presupuesto ?? 0;
            return (
              <button key={p.id} className="entra grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-3.5 gap-y-2 px-4 py-3.5 text-left transition-colors active:bg-hundido/60 lg:grid-cols-[auto_1.2fr_1fr_auto] hover:bg-tinta/[.03]" style={{ ['--i' as string]: Math.min(i, 10) }} onClick={() => abrir(p.id)}>
                <Miniatura pedido={p} />
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-semibold">{p.cliente}</span>
                  <span className="mt-1 flex items-center gap-2">
                    <EstadoDe estado={p.estado} />
                    {pago === 0 && <span className="text-[13px] font-semibold text-ambar">Sin seña</span>}
                  </span>
                </span>
                <span className="cifra text-right text-[20px] font-semibold lg:order-last lg:min-w-[150px]">{plata(saldo(p) ?? 0)}</span>
                <span className="col-span-3 lg:col-span-1">
                  <span className="block h-1.5 overflow-hidden bg-hundido">
                    <span className="block h-full origin-left bg-tinta" style={{ width: `${total ? Math.round((pago / total) * 100) : 0}%` }} />
                  </span>
                  <span className="mt-1 block text-[13px] text-pizarra">
                    Pagó {plata(pago)} de {plata(total)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {pagaron.length > 0 && (
        <section>
          <h2 className="titulo mb-3 flex items-baseline gap-2 text-[19px] font-semibold">
            Ya pagaron
            <span className="cifra text-[15px] font-medium text-pizarra">{pagaron.length}</span>
          </h2>
          <div className="bloque divide-y divide-linea overflow-hidden">
            {pagaron.slice(0, 20).map(({ p, cuando }) => (
              <button key={p.id} className="grid min-h-[64px] w-full grid-cols-[auto_1fr_auto] items-center gap-x-3.5 px-4 py-2.5 text-left transition-colors active:bg-hundido/60 hover:bg-tinta/[.03]" onClick={() => abrir(p.id)}>
                <Miniatura pedido={p} />
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-semibold">{p.cliente}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-[13px] text-pizarra">
                    <EstadoDe estado={p.estado} />
                    Pagó todo el {fechaCorta(cuando)}
                  </span>
                </span>
                <span className="flex items-center gap-2 text-verde">
                  <Check size={16} strokeWidth={3} aria-hidden="true" />
                  <span className="cifra text-[18px] font-semibold">{plata(p.presupuesto ?? 0)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {sinPrecio.length > 0 && (
        <section>
          <h2 className="titulo mb-3 flex items-baseline gap-2 text-[19px] font-semibold">
            Sin precio cargado
            <span className="cifra text-[15px] font-medium text-pizarra">{sinPrecio.length}</span>
          </h2>
          <div className="bloque divide-y divide-linea overflow-hidden">
            {sinPrecio.map((p) => (
              <button key={p.id} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left active:bg-hundido/60" onClick={() => abrir(p.id)}>
                <span className="truncate font-semibold">{p.cliente}</span>
                <span className="text-[13px] font-medium text-pizarra">Poner precio</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function BotonWhatsApp({ href }: { href: string }) {
  return (
    <a className="boton" href={href} target="_blank" rel="noreferrer">
      <span className="text-verde">
        <LogoWhatsApp size={17} />
      </span>
      WhatsApp
    </a>
  );
}

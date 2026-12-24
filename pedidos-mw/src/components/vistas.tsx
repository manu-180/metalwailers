'use client';

import { CalendarDays, Check, Plus, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ESTADOS,
  LLEGO,
  NOMBRE_ESTADO,
  TRABAJOS,
  cambiarEstado,
  cuando,
  destrabar,
  fechaCorta,
  fotoDe,
  pagado,
  plata,
  porEntrega,
  progreso,
  saldo,
  siguienteEtapa,
  sumarDias,
  tildarEtapa,
  type Estado,
  type Pedido,
} from '@/lib/pedidos';
import { usePanel } from './panel';

export function Tramos({ pedido }: { pedido: Pedido }) {
  const { hechas, total } = progreso(pedido);
  if (total < 2) return null;
  return (
    <div className="tramos" data-fin={hechas === total} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={hechas} aria-label={`${hechas} de ${total} etapas`}>
      {pedido.etapas.map((e) => (
        <span key={e.id} className="tramo" data-hecha={e.hecha} />
      ))}
    </div>
  );
}

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase();
}

export function Foto({ pedido, chica }: { pedido: Pedido; chica?: boolean }) {
  const foto = fotoDe(pedido);
  return (
    <span className="foto" data-t={chica ? 'chica' : undefined} aria-hidden={!foto}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura fija de 10 KB, ya optimizada
        <img src={foto.src} alt={foto.nombre} width={160} height={160} loading="lazy" decoding="async" draggable={false} />
      ) : (
        iniciales(pedido.cliente)
      )}
    </span>
  );
}

function Pasos({ pedido }: { pedido: Pedido }) {
  if (pedido.etapas.length === 0) return null;
  const sigue = pedido.estado === 'por_confirmar' || pedido.estado === 'entregado' ? null : siguienteEtapa(pedido);
  return (
    <ol className="pasos" aria-label="Etapas">
      {pedido.etapas.map((e) => (
        <li key={e.id} data-e={e.hecha ? 'hecha' : e.id === sigue?.id ? 'sigue' : 'falta'}>
          {e.hecha && <Check size={12} strokeWidth={3} aria-label="Hecho" />}
          {e.nombre}
        </li>
      ))}
    </ol>
  );
}

function FechaChip({ pedido }: { pedido: Pedido }) {
  const { hoy, aplicar } = usePanel();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const c = cuando(pedido.entrega, hoy);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  function poner(entrega: string | null) {
    setAbierto(false);
    if (entrega === pedido.entrega) return;
    aplicar({ ...pedido, entrega }, entrega ? `${pedido.cliente}: para ${cuando(entrega, hoy).texto.toLowerCase()}` : `${pedido.cliente}: sin fecha`);
  }

  const rapidas = [
    { t: 'Hoy', f: hoy },
    { t: 'Mañana', f: sumarDias(hoy, 1) },
    { t: 'En una semana', f: sumarDias(hoy, 7) },
  ];

  return (
    <div className="relative" ref={caja}>
      <button className="dato" data-tono={c.tono} aria-haspopup="menu" aria-expanded={abierto} aria-label={`Fecha de entrega: ${c.texto}. Cambiar`} onClick={() => setAbierto((v) => !v)}>
        <CalendarDays size={14} strokeWidth={2.2} />
        {c.texto}
      </button>
      {abierto && (
        <div className="menu" role="menu" aria-label="Para cuándo es">
          {rapidas.map((r) => (
            <button key={r.t} className="menu-item" role="menuitemradio" aria-checked={pedido.entrega === r.f} onClick={() => poner(r.f)}>
              {r.t}
              <span>{fechaCorta(r.f)}</span>
            </button>
          ))}
          <label className="menu-item">
            Otro día
            <input type="date" className="absolute inset-0 cursor-pointer opacity-0" aria-label="Elegir otro día" value={pedido.entrega ?? ''} min={sumarDias(hoy, -60)} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && poner(e.target.value)} />
          </label>
          {pedido.entrega && (
            <button className="menu-item" role="menuitemradio" aria-checked={false} onClick={() => poner(null)}>
              Sin fecha
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function PlataChip({ pedido }: { pedido: Pedido }) {
  const debe = saldo(pedido);
  if (debe == null || pedido.estado === 'por_confirmar') return null;
  if (debe === 0) return <span className="dato" data-tono="verde">Pagado</span>;
  if (pagado(pedido) === 0 && pedido.estado !== 'terminado' && pedido.estado !== 'entregado') return <span className="dato" data-tono="ambar">Sin seña</span>;
  return <span className="dato" data-tono="ambar">Debe {plata(debe)}</span>;
}

function Nuevo({ pedido }: { pedido: Pedido }) {
  const { esNuevo } = usePanel();
  return esNuevo(pedido) ? <span className="nuevo">Nuevo</span> : null;
}

export function Tarjeta({ pedido, i = 0, conEstado = true }: { pedido: Pedido; i?: number; conEstado?: boolean }) {
  const { abrir, aplicar, ahora, resaltado } = usePanel();
  const sigue = siguienteEtapa(pedido);
  const { hechas, total } = progreso(pedido);
  const debe = saldo(pedido) ?? 0;
  const e = pedido.estado;
  const abierto = e === 'pendiente' || e === 'en_proceso';

  return (
    <article className="tarjeta entra" data-flip={pedido.id} data-resalta={resaltado === pedido.id} style={{ ['--i' as string]: Math.min(i, 10) }}>
      <button className="tarjeta-toque" onClick={() => abrir(pedido.id)} aria-label={`Abrir el pedido de ${pedido.cliente}`} />
      <div className="tarjeta-cuerpo p-3.5">
        <div className="flex gap-3.5">
          <Foto pedido={pedido} />
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-center gap-2">
              <h3 className="min-w-0 truncate text-[16.5px] font-semibold leading-snug">{pedido.cliente}</h3>
              <Nuevo pedido={pedido} />
            </div>
            {pedido.descripcion && <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug text-tinta-2">{pedido.descripcion}</p>}
            <div className="mt-1.5">
              <Pasos pedido={pedido} />
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 empty:hidden">
          {conEstado && e !== 'por_confirmar' && <span className="estado !h-[30px] !px-2.5 !text-[13px]" data-e={e}>{NOMBRE_ESTADO[e]}</span>}
          {(abierto || e === 'frenado') && <FechaChip pedido={pedido} />}
          <PlataChip pedido={pedido} />
          {e === 'por_confirmar' && <span className="dato">{LLEGO[pedido.origen]}</span>}
        </div>

        {e === 'frenado' && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-[12px] bg-oxido-fondo py-1.5 pl-3 pr-1.5">
            <span className="min-w-0 truncate text-[14px] font-semibold text-oxido">{pedido.motivo}</span>
            <button className="boton boton-chico flex-none" onClick={() => aplicar(destrabar(pedido, ahora()), `${pedido.cliente}: destrabado`)}>
              Destrabar
            </button>
          </div>
        )}

        {abierto && sigue && (
          <button className="boton mt-3 w-full justify-start gap-2.5 pl-3" onClick={() => aplicar(tildarEtapa(pedido, sigue.id, ahora()), total === hechas + 1 ? `${pedido.cliente}: listo para entregar` : `${sigue.nombre}: listo`)}>
            <span className="grid h-6 w-6 place-items-center rounded-[8px] border-[1.5px] border-linea-2">
              <Check size={14} strokeWidth={3} className="opacity-25" />
            </span>
            {total > 1 ? `Terminé ${sigue.nombre.toLowerCase()}` : 'Ya está listo'}
          </button>
        )}

        {abierto && !sigue && (
          <button className="boton mt-3 w-full" onClick={() => aplicar(cambiarEstado(pedido, 'terminado', ahora()), `${pedido.cliente}: listo para entregar`)}>
            Ya está listo
          </button>
        )}

        {e === 'terminado' && (
          <div className="mt-3 flex gap-2">
            <button className="boton boton-tinta flex-1" onClick={() => aplicar(cambiarEstado(pedido, 'entregado', ahora()), `${pedido.cliente}: entregado`)}>
              Ya lo entregué
            </button>
            {debe > 0 && (
              <button className="boton flex-1" onClick={() => abrir(pedido.id)}>
                Cobrar
              </button>
            )}
          </div>
        )}

        {e === 'entregado' && debe > 0 && (
          <button className="boton mt-3 w-full" onClick={() => abrir(pedido.id)}>
            Cobrar {plata(debe)}
          </button>
        )}

        {e === 'por_confirmar' && (
          <div className="mt-3 flex gap-2">
            <button className="boton boton-tinta flex-1" onClick={() => aplicar(cambiarEstado(pedido, 'pendiente', ahora()), `${pedido.cliente}: confirmado`)}>
              Es un pedido
            </button>
            <button className="boton flex-1" onClick={() => aplicar({ ...pedido, archivado: true }, 'Descartado')}>
              No es un pedido
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function Compacta({ pedido, i }: { pedido: Pedido; i: number }) {
  const { abrir, resaltado } = usePanel();
  const [arrastra, setArrastra] = useState(false);
  const e = pedido.estado;
  const sigue = siguienteEtapa(pedido);
  return (
    <article
      className="tarjeta entra min-w-0"
      data-flip={pedido.id}
      data-resalta={resaltado === pedido.id}
      data-arrastra={arrastra}
      style={{ ['--i' as string]: Math.min(i, 10) }}
      role="button"
      tabIndex={0}
      aria-label={`Abrir el pedido de ${pedido.cliente}`}
      draggable
      onClick={() => abrir(pedido.id)}
      onKeyDown={(ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          abrir(pedido.id);
        }
      }}
      onDragStart={(ev) => {
        ev.dataTransfer.setData('text/plain', pedido.id);
        ev.dataTransfer.effectAllowed = 'move';
        setArrastra(true);
      }}
      onDragEnd={() => setArrastra(false)}
    >
      <div className="p-3">
        <div className="flex items-center gap-2.5">
          <Foto pedido={pedido} chica />
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-[14.5px] font-semibold leading-snug" title={pedido.cliente}>{pedido.cliente}</h3>
            <Nuevo pedido={pedido} />
          </div>
        </div>
        {pedido.descripcion && <p className="mt-2 line-clamp-2 text-[13px] leading-snug text-tinta-2">{pedido.descripcion}</p>}
        {pedido.etapas.length > 0 && e !== 'entregado' && (
          <div className="mt-2.5">
            <Tramos pedido={pedido} />
            <p className={`mt-1.5 truncate text-[13px] font-semibold ${sigue ? '' : 'text-verde'}`}>{sigue ? sigue.nombre : 'Todo hecho'}</p>
          </div>
        )}
        {e === 'frenado' && <p className="mt-2.5 rounded-[10px] bg-oxido-fondo px-2.5 py-1.5 text-[13px] font-semibold text-oxido">{pedido.motivo}</p>}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 empty:hidden">
          {(e === 'pendiente' || e === 'en_proceso' || e === 'frenado') && <Cuando pedido={pedido} />}
          <PlataChip pedido={pedido} />
        </div>
      </div>
    </article>
  );
}

function Cuando({ pedido }: { pedido: Pedido }) {
  const { hoy } = usePanel();
  const c = cuando(pedido.entrega, hoy);
  return (
    <span className="dato" data-tono={c.tono}>
      {c.texto}
    </span>
  );
}

function Vacio({ texto }: { texto: string }) {
  return <p className="rounded-[18px] border border-dashed border-linea-2 px-4 py-5 text-[14px] text-tinta-3">{texto}</p>;
}

function Lista({ pedidos, vacio, conEstado }: { pedidos: Pedido[]; vacio: string; conEstado?: boolean }) {
  if (pedidos.length === 0) return <Vacio texto={vacio} />;
  return (
    <div className="grid grid-cols-1 gap-3">
      {pedidos.map((p, i) => (
        <Tarjeta key={p.id} pedido={p} i={i} conEstado={conEstado} />
      ))}
    </div>
  );
}

type Tono = 'oxido' | 'verde' | 'ambar';

function Grupo({ id, titulo, pedidos, tono, vacio, conEstado, children }: { id: string; titulo: string; pedidos: Pedido[]; tono?: Tono; vacio?: string; conEstado?: boolean; children?: ReactNode }) {
  if (pedidos.length === 0 && !vacio) return null;
  const color = tono === 'oxido' ? 'text-oxido' : tono === 'verde' ? 'text-verde' : tono === 'ambar' ? 'text-ambar' : 'text-tinta';
  return (
    <section id={id} className="scroll-mt-[132px] lg:scroll-mt-[76px]">
      <h2 className={`titulo mb-3 flex items-baseline gap-2 text-[21px] font-semibold ${color}`}>
        {titulo}
        <span className="cifra text-[15px] font-medium text-tinta-3">{pedidos.length}</span>
      </h2>
      {children}
      <Lista pedidos={pedidos} vacio={vacio ?? ''} conEstado={conEstado} />
    </section>
  );
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function fechaLarga(hoy: string) {
  const d = new Date(hoy + 'T12:00:00Z');
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

export function Inicio() {
  const { tablero: t, hoy, ir, nuevo, pedidos } = usePanel();

  if (pedidos.length === 0) {
    return (
      <div className="entra grid min-h-[60dvh] place-items-center text-center">
        <div>
          <h1 className="titulo text-[34px] font-semibold">Todavía no hay pedidos</h1>
          <button className="boton boton-tinta mt-6 px-6" onClick={nuevo}>
            <Plus size={18} strokeWidth={2.4} />
            Cargar el primero
          </button>
        </div>
      </div>
    );
  }

  const atajos: { a: string; de: string; n: number; tono?: Tono }[] = [
    { a: 'a-confirmar', de: 'A confirmar', n: t.porConfirmar.length, tono: 'ambar' },
    { a: 'atrasados', de: 'Atrasados', n: t.atrasados.length, tono: 'oxido' },
    { a: 'hoy', de: 'Hoy', n: t.hoy.length },
    { a: 'manana', de: 'Mañana', n: t.manana.length },
    { a: 'despues', de: 'Más adelante', n: t.despues.length + t.sinFecha.length },
    { a: 'frenados', de: 'Frenados', n: t.frenados.length, tono: 'oxido' },
    { a: 'listos', de: 'Para entregar', n: t.listos.length, tono: 'verde' },
    { a: 'sin-cobrar', de: 'Sin cobrar', n: t.sinCobrar.length, tono: 'ambar' },
  ];

  return (
    <div className="grid grid-cols-1 gap-4">
      <header className="entra flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h1 className="titulo text-[30px] font-semibold leading-none first-letter:uppercase lg:text-[40px]">{fechaLarga(hoy)}</h1>
        {t.aCobrar > 0 && (
          <button className="-my-2 flex min-h-11 items-center gap-2 rounded-lg" onClick={() => ir('cobros')}>
            <span className="text-[14px] font-semibold text-tinta-2">A cobrar</span>
            <span className="cifra text-[22px] font-semibold leading-none lg:text-[28px]">{plata(t.aCobrar)}</span>
          </button>
        )}
      </header>

      <nav className="atajos entra" style={{ ['--i' as string]: 1 }} aria-label="Ir a">
        {atajos
          .filter((x) => x.n > 0 || x.a === 'hoy')
          .map((x) => (
            <a key={x.a} href={`#${x.a}`} className="atajo" data-tono={x.tono}>
              {x.de}
              <b>{x.n}</b>
            </a>
          ))}
      </nav>

      <div className="mb-4 empty:hidden">
        <Grupo id="a-confirmar" titulo="A confirmar" pedidos={t.porConfirmar} tono="ambar" />
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-10">
        <div className="grid grid-cols-1 gap-8">
          <Grupo id="atrasados" titulo="Atrasados" pedidos={t.atrasados} tono="oxido" />
          <Grupo id="hoy" titulo="Para hoy" pedidos={t.hoy} vacio="Nada para entregar hoy" />
          <Grupo id="manana" titulo="Para mañana" pedidos={t.manana} />
          <div id="despues" className="grid scroll-mt-[132px] grid-cols-1 gap-8 empty:hidden lg:scroll-mt-[76px]">
            <Grupo id="mas-adelante" titulo="Más adelante" pedidos={t.despues} />
            <Grupo id="sin-fecha" titulo="Sin fecha de entrega" pedidos={t.sinFecha} />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-8">
          <Grupo id="frenados" titulo="Frenados" pedidos={t.frenados} tono="oxido" conEstado={false} />
          <Grupo id="listos" titulo="Listos para entregar" pedidos={t.listos} tono="verde" conEstado={false} />
          <Grupo id="sin-cobrar" titulo="Entregados sin cobrar" pedidos={t.sinCobrar} tono="ambar" conEstado={false} />
        </div>
      </div>
    </div>
  );
}

const COLUMNAS: Estado[] = ['pendiente', 'en_proceso', 'frenado', 'terminado', 'entregado'];

export function Pedidos() {
  const { pedidos, nuevo, mover } = usePanel();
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
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-3" />
          <input className="campo !pl-10" placeholder="Buscar cliente o trabajo" aria-label="Buscar cliente o trabajo" value={busca} onChange={(e) => setBusca(e.target.value)} type="search" enterKeyHint="search" />
        </label>
        <button className="boton boton-tinta hidden lg:inline-flex" onClick={nuevo}>
          <Plus size={18} strokeWidth={2.4} />
          Nuevo pedido
        </button>
      </header>

      <div className="sin-barra entra -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0" style={{ ['--i' as string]: 1 }} role="group" aria-label="Tipo de trabajo">
        <button className="chip" aria-pressed={tipo === null} onClick={() => setTipo(null)}>
          Todos
        </button>
        {usados.map((t) => (
          <button key={t.id} className="chip !pl-1.5" aria-pressed={tipo === t.id} onClick={() => setTipo(tipo === t.id ? null : t.id)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura fija */}
            <img src={`/procesos/${t.id}.webp`} alt="" width={28} height={28} className="h-7 w-7 rounded-full object-cover" />
            {t.nombre}
          </button>
        ))}
      </div>

      <div className="hidden items-start gap-5 lg:grid lg:grid-cols-5">
        {COLUMNAS.map((e, c) => (
          <section
            key={e}
            className="columna entra min-w-0"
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
              <span className="estado" data-e={e}>{NOMBRE_ESTADO[e]}</span>
              <span className="cifra text-[14px] text-tinta-3">{por[e].length}</span>
            </h2>
            <div className="grid min-h-28 content-start gap-3">
              {por[e].map((p, i) => (
                <Compacta key={p.id} pedido={p} i={i} />
              ))}
              {por[e].length === 0 && <div className="h-20 rounded-[18px] border border-dashed border-linea-2" />}
            </div>
          </section>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:hidden">
        {!buscando && (
          <div className="sin-barra -mx-4 flex gap-1.5 overflow-x-auto border-b border-linea px-4" role="tablist" aria-label="Estado">
            {COLUMNAS.map((e) => (
              <button key={e} role="tab" aria-selected={estado === e} onClick={() => setEstado(e)} className={`relative flex h-11 flex-none items-center gap-1.5 px-2.5 text-[14.5px] font-semibold transition-colors ${estado === e ? 'text-tinta' : 'text-tinta-3'}`}>
                {NOMBRE_ESTADO[e]}
                <span className="cifra text-[13px] font-medium opacity-70">{por[e].length}</span>
                {estado === e && <span className="absolute inset-x-2 -bottom-px h-[2.5px] rounded-full bg-tinta" />}
              </button>
            ))}
          </div>
        )}
        <div key={buscando ? 'b' : estado}>
          <Lista pedidos={buscando ? filtrados : por[estado]} conEstado={buscando} vacio={buscando ? 'Ningún pedido con ese nombre' : `Nada ${NOMBRE_ESTADO[estado].toLowerCase()}`} />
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
          <p className="text-[15px] font-semibold text-tinta-2">A cobrar</p>
          <p className="cifra mt-1 text-[52px] font-semibold leading-[0.95] lg:text-[72px]">{plata(tablero.aCobrar)}</p>
        </div>
        <div className="lg:text-right">
          <p className="text-[15px] font-semibold text-tinta-2">Cobrado este mes</p>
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
              <button key={p.id} className="entra grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-3.5 gap-y-2 px-4 py-3.5 text-left transition-colors active:bg-black/5 lg:grid-cols-[auto_1.2fr_1fr_auto] [@media(hover:hover)]:hover:bg-black/[.03]" style={{ ['--i' as string]: Math.min(i, 10) }} onClick={() => abrir(p.id)}>
                <Foto pedido={p} chica />
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-semibold">{p.cliente}</span>
                  <span className="mt-1 flex items-center gap-2">
                    <span className="estado" data-e={p.estado}>{NOMBRE_ESTADO[p.estado]}</span>
                    {pago === 0 && <span className="text-[12.5px] font-semibold text-ambar">Sin seña</span>}
                  </span>
                </span>
                <span className="cifra text-right text-[20px] font-semibold lg:order-last lg:min-w-[150px]">{plata(saldo(p) ?? 0)}</span>
                <span className="col-span-3 lg:col-span-1">
                  <span className="block h-1.5 overflow-hidden rounded-full bg-black/10">
                    <span className="block h-full origin-left rounded-full bg-verde" style={{ width: `${total ? Math.round((pago / total) * 100) : 0}%` }} />
                  </span>
                  <span className="mt-1 block text-[12.5px] text-tinta-3">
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
            <span className="cifra text-[15px] font-medium text-tinta-3">{pagaron.length}</span>
          </h2>
          <div className="bloque divide-y divide-linea overflow-hidden">
            {pagaron.slice(0, 20).map(({ p, cuando }) => (
              <button key={p.id} className="grid min-h-[64px] w-full grid-cols-[auto_1fr_auto] items-center gap-x-3.5 px-4 py-2.5 text-left transition-colors active:bg-black/5 [@media(hover:hover)]:hover:bg-black/[.03]" onClick={() => abrir(p.id)}>
                <Foto pedido={p} chica />
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-semibold">{p.cliente}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-[12.5px] text-tinta-3">
                    <span className="estado" data-e={p.estado}>{NOMBRE_ESTADO[p.estado]}</span>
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
            <span className="cifra text-[15px] font-medium text-tinta-3">{sinPrecio.length}</span>
          </h2>
          <div className="bloque divide-y divide-linea overflow-hidden">
            {sinPrecio.map((p) => (
              <button key={p.id} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left active:bg-black/5" onClick={() => abrir(p.id)}>
                <span className="truncate font-semibold">{p.cliente}</span>
                <span className="text-[13px] font-medium text-tinta-3">Poner precio</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function LogoWhatsApp({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

export function BotonWhatsApp({ href }: { href: string }) {
  return (
    <a className="boton boton-chico" href={href} target="_blank" rel="noreferrer">
      <span className="text-[#1faa53]">
        <LogoWhatsApp size={17} />
      </span>
      WhatsApp
    </a>
  );
}

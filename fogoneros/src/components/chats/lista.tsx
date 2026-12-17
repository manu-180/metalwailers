'use client';

import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { buscarChats, chatsRecientes, masChats } from '@/app/(panel)/chats/acciones';
import { cuandoEnLista, nombreDeChat } from '@/components/formato';
import { useAviso } from '@/components/ui/avisos';
import { Boton } from '@/components/ui/boton';
import { IconoCruz, IconoLupa } from '@/components/ui/iconos';
import { useCanal } from '@/components/ui/tiempo-real';
import type { ChatVista } from '@/lib/queries';
import { ETIQUETAS } from '@/lib/tipos';
import { COLOR_ETIQUETA } from './etiqueta';
import { ventaSugerida } from './venta';
import { useChats } from './marco';

type Filtro = 'todos' | 'atencion';

function ordenar(chats: ChatVista[]) {
  return [...chats].sort((a, b) => (b.ultimo_at ?? '').localeCompare(a.ultimo_at ?? ''));
}

function unir(base: ChatVista[], nuevos: ChatVista[]) {
  const mapa = new Map(base.map((c) => [c.id, c]));
  for (const c of nuevos) mapa.set(c.id, { ...mapa.get(c.id), ...c });
  return ordenar([...mapa.values()]);
}

function plano(texto: string | null | undefined) {
  return (texto ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function coincide(chat: ChatVista, consulta: string) {
  const digitos = consulta.replace(/\D/g, '');
  return (
    plano(nombreDeChat(chat)).includes(consulta) ||
    plano(chat.ultimo_preview).includes(consulta) ||
    (digitos.length >= 3 && (chat.telefono ?? '').replace(/\D/g, '').includes(digitos))
  );
}

const masViejo = (chats: ChatVista[]) => chats[chats.length - 1]?.ultimo_at ?? null;

export function ListaChats({ todos, atencion, porPagina }: { todos: ChatVista[]; atencion: ChatVista[]; porPagina: number }) {
  const avisar = useAviso();
  const activo = useSelectedLayoutSegment();
  const { registrar } = useChats();
  const [chats, setChats] = useState(() => unir(todos, atencion));
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [cursor, setCursor] = useState({ todos: masViejo(todos), atencion: masViejo(atencion) });
  const [hayMas, setHayMas] = useState({ todos: todos.length === porPagina, atencion: atencion.length === porPagina });
  const [cargando, iniciar] = useTransition();
  const [buscando, setBuscando] = useState(false);
  const [texto, setTexto] = useState('');
  const [remotos, setRemotos] = useState<ChatVista[]>([]);
  const campo = useRef<HTMLInputElement>(null);
  const consulta = plano(texto).trim();
  const hayConsulta = consulta.length > 0;

  useEffect(() => {
    registrar((id, campos) => setChats((l) => l.map((c) => (c.id === id ? { ...c, ...campos } : c))));
    return () => registrar(null);
  }, [registrar]);

  useCanal(
    'fg-lista-chats',
    (canal) =>
      canal.on('postgres_changes', { event: '*', schema: 'public', table: 'fg_chats' }, (cambio) => {
        if (cambio.eventType === 'DELETE') {
          const id = (cambio.old as { id?: string }).id;
          setChats((l) => l.filter((c) => c.id !== id));
          return;
        }
        const fila = cambio.new as ChatVista;
        if (fila.ultimo_at) setChats((l) => unir(l, [fila]));
      }),
    async () => {
      const r = await chatsRecientes();
      if (r.ok) setChats((l) => unir(l, r.chats));
    },
  );

  useEffect(() => {
    if (consulta.length < 2) return;
    let vigente = true;
    const espera = setTimeout(async () => {
      const r = await buscarChats(texto);
      if (vigente && r.ok) setRemotos(r.chats);
    }, 300);
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [consulta, texto]);

  const visibles = useMemo(() => {
    let base = chats;
    if (hayConsulta) {
      const locales = chats.filter((c) => coincide(c, consulta));
      base = unir(locales, consulta.length < 2 ? [] : remotos.filter((c) => !chats.some((x) => x.id === c.id)));
    }
    return filtro === 'atencion' ? base.filter((c) => c.atencion) : base;
  }, [chats, filtro, hayConsulta, consulta, remotos]);
  const cuantosAtencion = useMemo(() => chats.filter((c) => c.atencion).length, [chats]);

  function cargarMas() {
    const desde = cursor[filtro];
    if (!desde) return;
    iniciar(async () => {
      const r = await masChats(desde, filtro === 'atencion');
      if (!r.ok) {
        avisar('error', r.error);
        return;
      }
      setChats((l) => unir(l, r.chats));
      setCursor((c) => ({ ...c, [filtro]: masViejo(r.chats) ?? desde }));
      setHayMas((h) => ({ ...h, [filtro]: r.chats.length === porPagina }));
    });
  }

  function abrirBusqueda() {
    setBuscando(true);
    requestAnimationFrame(() => campo.current?.focus());
  }

  function cerrarBusqueda() {
    setBuscando(false);
    setTexto('');
    setRemotos([]);
  }

  const pestanas: { valor: Filtro; texto: string }[] = [
    { valor: 'todos', texto: 'Todos' },
    { valor: 'atencion', texto: cuantosAtencion > 0 ? `Para Claudia (${cuantosAtencion})` : 'Para Claudia' },
  ];

  return (
    <>
      <div className="sticky top-0 z-10 border-b border-linea bg-fondo/95 px-3 pt-3 pb-2">
        {buscando ? (
          <div className="flex items-center gap-1">
            <div className="relative min-w-0 flex-1">
              <IconoLupa tam={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-tinta-3" />
              <input
                ref={campo}
                type="search"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                value={texto}
                maxLength={60}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && cerrarBusqueda()}
                placeholder="Nombre, número o mensaje"
                aria-label="Buscar chat"
                className="min-h-11 w-full rounded-full border border-control bg-fondo/60 pr-4 pl-10 text-[1.0625rem] text-tinta placeholder:text-tinta-3 transition-colors duration-150 focus:border-brasa-texto [&::-webkit-search-cancel-button]:hidden"
              />
            </div>
            <button
              type="button"
              onClick={cerrarBusqueda}
              aria-label="Cerrar búsqueda"
              className="grid size-11 shrink-0 place-items-center rounded-full text-tinta-2 transition-colors duration-150 hover:bg-alta/60"
            >
              <IconoCruz tam={20} />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <p className="px-1 font-titulo text-4xl leading-none font-bold">Chats</p>
            <button
              type="button"
              onClick={abrirBusqueda}
              aria-label="Buscar chat"
              className="grid size-11 place-items-center rounded-full text-tinta-2 transition-colors duration-150 hover:bg-alta/60"
            >
              <IconoLupa tam={22} />
            </button>
          </div>
        )}
        <div role="group" aria-label="Filtrar chats" className="mt-2 flex gap-2">
          {pestanas.map((p) => (
            <button
              key={p.valor}
              type="button"
              aria-pressed={filtro === p.valor}
              onClick={() => setFiltro(p.valor)}
              className={`min-h-11 rounded-full border px-4 font-semibold transition-colors duration-150 ${
                filtro === p.valor ? 'border-tinta bg-tinta text-fondo' : 'border-control text-tinta-2'
              }`}
            >
              {p.texto}
            </button>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <div className="px-4 py-10 text-center text-tinta-2">
          {hayConsulta ? (
            <p>No encontramos chats con «{texto.trim()}».</p>
          ) : filtro === 'atencion' ? (
            <p>Nadie está esperando a Claudia. Cuando el bot necesite ayuda, aparece acá.</p>
          ) : (
            <p>Todavía no escribió nadie. Las charlas de WhatsApp van a aparecer acá.</p>
          )}
        </div>
      ) : (
        <ul className="flex flex-col gap-0.5 p-2">
          {visibles.map((c) => {
            const abierto = c.id === activo;
            const sinLeer = !abierto && c.no_leidos > 0;
            return (
              <li key={c.id}>
                <Link
                  href={`/chats/${c.id}`}
                  aria-current={abierto ? 'page' : undefined}
                  className={`block rounded-xl px-3 py-2.5 transition-colors duration-150 ${
                    abierto ? 'bg-alta' : 'hover:bg-alta/60'
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-semibold [overflow-wrap:normal]">{nombreDeChat(c)}</span>
                    <span
                      suppressHydrationWarning
                      className={`shrink-0 text-base ${sinLeer ? 'font-semibold text-brasa-texto' : 'text-tinta-2'}`}
                    >
                      {cuandoEnLista(c.ultimo_at)}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-start justify-between gap-3">
                    <span className="line-clamp-2 min-w-0 text-tinta-2">
                      {c.ultimo_autor === 'bot' && 'Bot: '}
                      {c.ultimo_autor === 'humano' && 'Vos: '}
                      {c.ultimo_preview}
                    </span>
                    {sinLeer && (
                      <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-brasa px-1.5 text-base font-bold text-sobre-brasa">
                        <span className="sr-only">Sin leer: </span>
                        {c.no_leidos}
                      </span>
                    )}
                  </span>
                  {(c.atencion || ventaSugerida(c) || (c.etiquetas ?? []).length > 0) && (
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {ventaSugerida(c) && (
                        <span className="inline-flex rounded-md bg-exito px-2 py-0.5 text-base font-bold text-fondo">
                          ¿Vendido? Marcalo
                        </span>
                      )}
                      {c.atencion && (
                        <span className="inline-flex rounded-md bg-brasa-fondo px-2 py-0.5 text-base font-semibold text-brasa-texto">
                          Para Claudia
                        </span>
                      )}
                      {(c.etiquetas ?? []).map((valor) => (
                        <span key={valor} className={`inline-flex rounded-md px-2 py-0.5 text-base font-semibold ${COLOR_ETIQUETA[valor]}`}>
                          {ETIQUETAS.find((e) => e.valor === valor)?.nombre}
                        </span>
                      ))}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {hayMas[filtro] && !hayConsulta && (
        <div className="px-3 pb-4">
          <Boton variante="secundario" className="w-full" onClick={cargarMas} disabled={cargando}>
            {cargando ? 'Trayendo…' : 'Cargar más'}
          </Boton>
        </div>
      )}
    </>
  );
}

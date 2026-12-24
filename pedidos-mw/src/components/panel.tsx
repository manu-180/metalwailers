'use client';

import { Banknote, House, LayoutList, LogOut, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { guardar, reabrirComprobante as reabrir, resolverComprobante, salir, whatsapp } from '@/app/acciones';
import { armarInicio, avisoDeEstado, cambiarEstado, fechaCorta, fotoDe, mezclar, reabrirComprobante, resolverPagoPendiente, type Estado, type Pedido, type Tablero } from '@/lib/pedidos';
import type { EstadoWa } from '@/lib/whatsapp';
import { Detalle, Frenar } from './detalle';
import { Inicio } from './inicio';
import { Isotipo, LogoWhatsApp } from './marcas';
import { Nuevo } from './nuevo';
import { Pedidos } from './tablero';
import { Cobros } from './vistas';
import { ConectarWhatsApp } from './whatsapp';

type Vista = 'inicio' | 'pedidos' | 'cobros';
type HojaAbierta = { tipo: 'pedido'; id: string; enPlata?: boolean } | { tipo: 'frenar'; id: string } | { tipo: 'nuevo' } | { tipo: 'whatsapp' };
type Wa = { estado: EstadoWa; numero: string | null };
type Aviso = { id: number; texto: string; deshacer?: () => void; dura: number };

type Contexto = {
  pedidos: Pedido[];
  hoy: string;
  tablero: Tablero;
  aplicar: (siguiente: Pedido, texto: string) => void;
  resolverPago: (pedido: Pedido, pagoId: string, confirmar: boolean) => void;
  crear: (pedido: Pedido) => void;
  mover: (id: string, estado: Estado) => void;
  resaltado: string | null;
  esNuevo: (p: Pedido) => boolean;
  abrir: (id: string, enPlata?: boolean) => void;
  nuevo: () => void;
  ir: (v: Vista) => void;
  ahora: () => string;
  id: () => string;
};

const Ctx = createContext<Contexto | null>(null);

export function usePanel(): Contexto {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePanel fuera del panel');
  return c;
}

const CONECTAR = { corto: 'Conectar WhatsApp', largo: 'Conectar WhatsApp' };
const NOMBRE_WA: Record<EstadoWa, { corto: string; largo: string }> = {
  conectado: { corto: 'WhatsApp', largo: 'WhatsApp conectado' },
  caida: { corto: 'WhatsApp caído', largo: 'WhatsApp desconectado' },
  conectando: CONECTAR,
  sin_vincular: CONECTAR,
  sin_configurar: CONECTAR,
};

const ENFOCABLES = 'a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled)';

const VISTAS: { id: Vista; nombre: string; Icono: typeof House }[] = [
  { id: 'inicio', nombre: 'Inicio', Icono: House },
  { id: 'pedidos', nombre: 'Pedidos', Icono: LayoutList },
  { id: 'cobros', nombre: 'Cobros', Icono: Banknote },
];

export function Panel({ inicial, hoy, demo }: { inicial: Pedido[]; hoy: string; demo: boolean }) {
  const router = useRouter();
  const [pedidos, setPedidos] = useState(inicial);
  const [vista, setVista] = useState<Vista>('inicio');
  const [hoja, setHoja] = useState<HojaAbierta | null>(null);
  const [resaltado, setResaltado] = useState<string | null>(null);
  const [vistos, setVistos] = useState<Set<string> | null>(null);
  const [wa, setWa] = useState<Wa | null>(null);
  const [cerrando, setCerrando] = useState(false);
  const [asentado, setAsentado] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const cola = useRef(new Map<string, Promise<unknown>>());
  const pendiente = useRef<string | null>(null);
  const conocidos = useRef(new Set(inicial.map((p) => p.id)));
  const hojaRef = useRef(false);
  useEffect(() => {
    hojaRef.current = hoja != null;
  }, [hoja]);
  const reloj = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef(pedidos);
  useEffect(() => {
    ref.current = pedidos;
  }, [pedidos]);

  const tocados = useRef(new Map<string, number>());
  const pedidoAl = useRef(0);
  const tocar = useCallback((id: string) => void tocados.current.set(id, Date.now()), []);

  useEffect(() => {
    const recientes = new Set(cola.current.keys());
    for (const [id, al] of tocados.current) {
      if (al >= pedidoAl.current) recientes.add(id);
      else tocados.current.delete(id);
    }
    queueMicrotask(() => setPedidos((lista) => mezclar(lista, inicial, recientes)));
  }, [inicial]);

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === 'visible' && cola.current.size === 0) {
        pedidoAl.current = Date.now();
        router.refresh();
      }
    };
    document.addEventListener('visibilitychange', alVolver);
    // Lo que entra por WhatsApp o desde la web aparece solo: se vuelve a pedir cada pocos segundos mientras la pestaña se ve.
    const cada = setInterval(alVolver, 12_000);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      clearInterval(cada);
    };
  }, [router]);

  const avisar = useCallback((texto: string, deshacer?: () => void) => {
    if (reloj.current) clearTimeout(reloj.current);
    const dura = deshacer ? 6000 : 3200;
    const id = Date.now();
    setAviso({ id, texto, deshacer, dura });
    reloj.current = setTimeout(() => setAviso((a) => (a?.id === id ? null : a)), dura);
  }, []);

  // Una tarjeta que cambia de grupo viaja hasta su lugar nuevo: se mide dónde estaba cada una
  // justo antes del cambio y, ya con el orden nuevo pintado, se la anima desde ahí.
  const antes = useRef<Map<string, { x: number; y: number }> | null>(null);
  const medir = useCallback(() => {
    const m = new Map<string, { x: number; y: number }>();
    document.querySelectorAll<HTMLElement>('[data-flip]').forEach((n) => {
      if (!n.offsetParent) return;
      n.getAnimations().forEach((a) => a.id === 'viaje' && a.cancel());
      const r = n.getBoundingClientRect();
      m.set(n.dataset.flip!, { x: r.left, y: r.top + window.scrollY });
    });
    antes.current = m;
  }, []);

  useLayoutEffect(() => {
    const previo = antes.current;
    antes.current = null;
    if (!previo || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll<HTMLElement>('[data-flip]').forEach((n) => {
      if (!n.offsetParent) return;
      const a = previo.get(n.dataset.flip!);
      const r = n.getBoundingClientRect();
      if (!a) {
        n.animate([{ opacity: 0.01, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)', id: 'viaje' });
        return;
      }
      const dx = a.x - r.left;
      const dy = a.y - (r.top + window.scrollY);
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      n.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 5 }, { transform: 'none', zIndex: 5 }], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)', id: 'viaje' });
    });
  }, [pedidos]);

  // La entrada escalonada es de la primera carga: después, cambiar de vista es inmediato.
  useEffect(() => {
    const t = setTimeout(() => setAsentado(true), 900);
    return () => clearTimeout(t);
  }, []);

  const apagar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const llevarA = useRef<string | null>(null);
  const resaltar = useCallback((id: string, llevar: boolean) => {
    if (apagar.current) clearTimeout(apagar.current);
    setResaltado(null);
    requestAnimationFrame(() => {
      llevarA.current = llevar ? id : null;
      setResaltado(id);
    });
    apagar.current = setTimeout(() => setResaltado(null), 2800);
  }, []);

  // Después de pintar y no antes: si la tarjeta estaba detrás de un "Ver más", recién ahora existe.
  useEffect(() => {
    if (!resaltado || llevarA.current !== resaltado) return;
    llevarA.current = null;
    const nodo = [...document.querySelectorAll<HTMLElement>('[data-flip]')].find((n) => n.dataset.flip === resaltado && n.offsetParent);
    nodo?.scrollIntoView({ block: 'center' });
  }, [resaltado]);

  const poner = useCallback((p: Pedido) => {
    tocar(p.id);
    medir();
    setPedidos((lista) => (lista.some((x) => x.id === p.id) ? lista.map((x) => (x.id === p.id ? p : x)) : [p, ...lista]));
  }, [medir, tocar]);

  // Los guardados de un mismo pedido salen en fila: si llegaran cruzados, ganaría el viejo.
  const encolar = useCallback(
    (id: string, tarea: () => Promise<{ ok: boolean }>, alFallar: () => void) => {
      const antes = cola.current.get(id) ?? Promise.resolve();
      const esta: Promise<unknown> = antes
        .then(tarea)
        .then((r) => {
          if (!r.ok) throw new Error('no guardó');
        })
        .catch(() => {
          alFallar();
          avisar('No se guardó. Revisá la conexión y probá de nuevo');
        })
        .finally(() => {
          tocar(id);
          if (cola.current.get(id) === esta) cola.current.delete(id);
        });
      cola.current.set(id, esta);
    },
    [avisar, tocar],
  );
  const mandar = useCallback((p: Pedido, alFallar: () => void) => encolar(p.id, () => guardar(p), alFallar), [encolar]);

  const aplicar = useCallback(
    (siguiente: Pedido, texto: string) => {
      const previo = ref.current.find((x) => x.id === siguiente.id);
      if (!previo || previo === siguiente) return;
      poner(siguiente);
      mandar(siguiente, () => poner(previo));
      navigator.vibrate?.(8);
      if (hojaRef.current) pendiente.current = siguiente.id;
      else resaltar(siguiente.id, false);
      avisar(texto, () => {
        poner(previo);
        mandar(previo, () => poner(siguiente));
        avisar('Deshecho');
      });
    },
    [avisar, mandar, poner, resaltar],
  );

  const resolverPago = useCallback(
    (pedido: Pedido, pagoId: string, confirmar: boolean) => {
      const pendiente = pedido.pagosPorConfirmar.find((x) => x.id === pagoId);
      if (!pendiente) return;
      const resuelto = resolverPagoPendiente(pedido, pagoId, confirmar, new Date().toISOString());
      poner(resuelto);
      encolar(pedido.id, () => resolverComprobante(pedido.id, pagoId, confirmar), () => poner(pedido));
      avisar(confirmar ? 'Pago confirmado' : 'Comprobante descartado', () => {
        const actual = ref.current.find((x) => x.id === pedido.id) ?? resuelto;
        poner(reabrirComprobante(actual, pendiente, new Date().toISOString()));
        encolar(pedido.id, () => reabrir(pedido.id, pendiente), () => poner(actual));
        avisar('Deshecho');
      });
    },
    [avisar, encolar, poner],
  );

  const quitar = useCallback(
    (id: string) => {
      tocar(id);
      medir();
      setPedidos((lista) => lista.filter((x) => x.id !== id));
    },
    [medir, tocar],
  );

  const crear = useCallback(
    (pedido: Pedido) => {
      poner(pedido);
      mandar(pedido, () => quitar(pedido.id));
      setVista('inicio');
      pendiente.current = pedido.id;
      conocidos.current.add(pedido.id);
      avisar('Pedido creado', () => {
        quitar(pedido.id);
        mandar({ ...pedido, archivado: true }, () => poner(pedido));
        avisar('Deshecho');
      });
    },
    [avisar, mandar, poner, quitar],
  );

  const cerrar = useCallback(() => {
    // Con Escape o el "atrás" del celular el campo no pierde el foco, y lo recién escrito se guarda al salir de él.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setCerrando(true);
    setTimeout(() => {
      setHoja(null);
      setCerrando(false);
      const id = pendiente.current;
      pendiente.current = null;
      if (id) resaltar(id, true);
    }, 200);
  }, [resaltar]);

  // El "atrás" del celular cierra la hoja en vez de sacar a la persona del panel.
  const vuelveA = useRef<{ nodo: Element | null; id: string | null } | null>(null);
  const abrirHoja = useCallback((h: NonNullable<typeof hoja>) => {
    if (!history.state?.hoja) history.pushState({ hoja: true }, '');
    vuelveA.current ??= { nodo: document.activeElement, id: 'id' in h ? h.id : null };
    setCerrando(false);
    setHoja(h);
  }, []);

  // Al cerrar, el teclado sigue desde donde estaba. Si la tarjeta cambió de grupo es otro nodo: se la busca por pedido.
  useEffect(() => {
    if (hoja || !vuelveA.current) return;
    const { nodo, id } = vuelveA.current;
    vuelveA.current = null;
    const destino = nodo?.isConnected && nodo !== document.body ? nodo : id && document.querySelector(`[data-flip="${CSS.escape(id)}"] .tarjeta-toque`);
    if (destino instanceof HTMLElement) destino.focus({ preventScroll: true });
  }, [hoja]);

  useEffect(() => {
    const alVolver = () => cerrar();
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, [cerrar]);

  const pedirCierre = useCallback(() => {
    if (history.state?.hoja) history.back();
    else cerrar();
  }, [cerrar]);

  const capa = useRef<HTMLDivElement>(null);
  const alPie = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!hoja) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') pedirCierre();
      if (e.key !== 'Tab') return;
      // El fondo está inerte: falta que el tabulador dé la vuelta adentro. El "Deshacer" del aviso también es parte.
      const nodos = [capa.current, alPie.current].flatMap((n) => [...(n?.querySelectorAll<HTMLElement>(ENFOCABLES) ?? [])]).filter((n) => n.offsetParent);
      const primero = nodos[0];
      const ultimo = nodos.at(-1);
      const en = document.activeElement;
      const adentro = nodos.some((n) => n === en);
      if (e.shiftKey ? en === primero || !adentro : en === ultimo) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primero)?.focus();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [hoja, pedirCierre]);

  const vivos = useMemo(() => pedidos.filter((p) => !p.archivado), [pedidos]);
  const tablero = useMemo(() => armarInicio(vivos, hoy), [vivos, hoy]);

  useEffect(() => {
    let guardados: string[] = [];
    try {
      guardados = JSON.parse(localStorage.getItem('mw-vistos') ?? '[]');
    } catch {}
    const leidos = new Set(guardados);
    queueMicrotask(() => setVistos(leidos));
    const leerWa = () => {
      if (document.visibilityState === 'visible') whatsapp().then((r) => r.ok && setWa((a) => (a?.estado === r.estado && a.numero === r.numero ? a : { estado: r.estado, numero: r.numero })));
    };
    leerWa();
    const cada = setInterval(leerWa, 60_000);
    return () => clearInterval(cada);
  }, []);

  // La cabeza de la hoja ya está bajada cuando se abre la primera.
  useEffect(() => {
    const franjas = new Set(inicial.flatMap((p) => fotoDe(p)?.franja ?? []));
    const t = setTimeout(() => franjas.forEach((src) => (new Image().src = src)), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez, con lo que trajo la primera carga
  }, []);

  const marcarVisto = useCallback((id: string) => {
    setVistos((v) => {
      if (!v || v.has(id)) return v;
      const n = new Set(v).add(id);
      try {
        localStorage.setItem('mw-vistos', JSON.stringify([...n].slice(-300)));
      } catch {}
      return n;
    });
  }, []);

  // Lo que cargó otra persona (o entró por WhatsApp o desde la web) mientras el panel estaba abierto se anuncia.
  useEffect(() => {
    const llegaron = inicial.filter((p) => !conocidos.current.has(p.id));
    conocidos.current = new Set(inicial.map((p) => p.id));
    if (llegaron.length === 0) return;
    avisar(llegaron.length === 1 ? `Pedido nuevo de ${llegaron[0].cliente}` : `${llegaron.length} pedidos nuevos`);
    resaltar(llegaron[0].id, false);
  }, [inicial, avisar, resaltar]);

  const mover = useCallback(
    (id: string, estado: Estado) => {
      const p = ref.current.find((x) => x.id === id);
      if (!p || p.estado === estado) return;
      if (estado === 'frenado') abrirHoja({ tipo: 'frenar', id });
      else aplicar(cambiarEstado(p, estado, new Date().toISOString()), avisoDeEstado(estado));
    },
    [aplicar, abrirHoja],
  );

  const esNuevo = useCallback((p: Pedido) => vistos != null && !vistos.has(p.id) && Date.now() - Date.parse(p.creado) < 36 * 3600 * 1000, [vistos]);

  const valor = useMemo<Contexto>(
    () => ({
      pedidos: vivos,
      hoy,
      tablero,
      aplicar,
      resolverPago,
      crear,
      mover,
      resaltado,
      esNuevo,
      abrir: (id, enPlata) => {
        marcarVisto(id);
        abrirHoja({ tipo: 'pedido', id, enPlata });
      },
      nuevo: () => abrirHoja({ tipo: 'nuevo' }),
      ir: (v) => {
        setVista(v);
        window.scrollTo({ top: 0, behavior: 'instant' });
      },
      ahora: () => new Date().toISOString(),
      id: () => crypto.randomUUID(),
    }),
    [vivos, hoy, tablero, aplicar, resolverPago, crear, mover, resaltado, esNuevo, marcarVisto, abrirHoja],
  );

  // Entre todos y no entre los vivos: el que se acaba de archivar sigue ahí mientras la hoja se va.
  const abierto = hoja?.tipo === 'pedido' || hoja?.tipo === 'frenar' ? pedidos.find((p) => p.id === hoja.id) : null;
  const perdida = (hoja?.tipo === 'pedido' || hoja?.tipo === 'frenar') && !abierto;
  useEffect(() => {
    if (perdida) queueMicrotask(pedirCierre);
  }, [perdida, pedirCierre]);
  const cuentas: Record<Vista, number> = { inicio: tablero.atrasados.length + tablero.hoy.length + tablero.porConfirmar.length, pedidos: 0, cobros: 0 };
  const abrirWa = () => abrirHoja({ tipo: 'whatsapp' });

  async function cerrarSesion() {
    await salir();
    router.replace('/entrar');
  }

  const nombreWa = NOMBRE_WA[wa?.estado ?? 'sin_vincular'];

  return (
    <Ctx.Provider value={valor}>
      <div className="min-h-dvh lg:pl-(--riel)" inert={hoja != null}>
        <aside className="riel oscuro">
          <div className="flex h-[30px] items-center gap-[11px] px-3">
            <Isotipo alto={30} />
            <span className="titulo text-[19px] leading-none !tracking-[-0.02em]">Metalwailers</span>
          </div>
          {demo && <p className="mono mt-2 px-3 text-cal-2">datos de prueba</p>}
          <nav className="mt-9 grid gap-1" aria-label="Secciones">
            {VISTAS.map(({ id, nombre, Icono }) => (
              <button key={id} className="riel-item" aria-current={vista === id ? 'page' : undefined} onClick={() => valor.ir(id)}>
                <Icono size={18} strokeWidth={2} aria-hidden="true" />
                <span className="flex-1">{nombre}</span>
                {cuentas[id] > 0 && <span className="mono">{cuentas[id]}</span>}
              </button>
            ))}
          </nav>
          <button className="boton boton-oxido mt-6 w-full" onClick={valor.nuevo}>
            <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
            Nuevo pedido
          </button>
          <button className="riel-item mt-auto" onClick={abrirWa} aria-label={nombreWa.largo}>
            <LogoWhatsApp size={18} />
            <span className="flex-1">{nombreWa.corto}</span>
            {(wa?.estado === 'conectado' || wa?.estado === 'caida') && <span className="wa-punto" data-e={wa.estado} />}
          </button>
          <button className="riel-item" onClick={cerrarSesion}>
            <LogOut size={18} aria-hidden="true" />
            Salir
          </button>
        </aside>

        <header className="barra oscuro">
          <Isotipo alto={26} />
          <span className="sr-only">Metalwailers</span>
          <span className="mono ml-3.5 text-cal-2">
            {fechaCorta(hoy)}
            {demo && ' · datos de prueba'}
          </span>
          <button className="icono-boton ml-auto" onClick={abrirWa} aria-label={nombreWa.largo}>
            <LogoWhatsApp size={20} />
            <span className="wa-punto absolute top-2.5 right-2.5 ring-2 ring-carbon" data-e={wa?.estado} />
          </button>
          <button className="h-12 rounded-[4px] px-3 text-[15px] font-medium transition-transform duration-150 active:scale-[0.96] active:duration-75" onClick={cerrarSesion}>
            Salir
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1280px] px-4 pt-4 pb-[calc(var(--pie)+36px)] lg:px-10 lg:pt-8 lg:pb-16" data-asentado={asentado || undefined}>
          <div key={vista} className={asentado ? 'vista' : undefined}>
            {vista === 'inicio' && <Inicio />}
            {vista === 'pedidos' && <Pedidos />}
            {vista === 'cobros' && <Cobros />}
          </div>
        </main>

        <nav className="pie" aria-label="Secciones">
          {VISTAS.map(({ id, nombre, Icono }) => (
            <button key={id} className="pestana" aria-current={vista === id ? 'page' : undefined} onClick={() => valor.ir(id)}>
              <Icono size={22} strokeWidth={1.9} aria-hidden="true" />
              {nombre}
              {cuentas[id] > 0 && <span className="absolute top-1.5 right-[calc(50%-18px)] h-[7px] w-[7px] rounded-full bg-oxido" />}
            </button>
          ))}
          <button className="boton boton-oxido ml-1.5 !px-5" data-chico onClick={valor.nuevo}>
            <Plus size={19} strokeWidth={2.4} aria-hidden="true" />
            Nuevo
          </button>
        </nav>
      </div>

      {hoja && (
        <div className={cerrando ? 'cerrando' : undefined} ref={capa}>
          <div className="velo" onClick={pedirCierre} />
          {hoja.tipo === 'nuevo' && <Nuevo cerrar={pedirCierre} />}
          {hoja.tipo === 'pedido' && abierto && <Detalle pedido={abierto} cerrar={pedirCierre} enPlata={hoja.enPlata} />}
          {hoja.tipo === 'frenar' && abierto && <Frenar pedido={abierto} cerrar={pedirCierre} />}
          {hoja.tipo === 'whatsapp' && <ConectarWhatsApp cerrar={pedirCierre} inicial={wa} alCambiar={setWa} />}
        </div>
      )}

      <div role="status" aria-live="polite" ref={alPie}>
        {aviso && (
          <div className="aviso" key={aviso.id} data-hoja={hoja != null} style={{ ['--dura' as string]: `${aviso.dura}ms` }}>
            <span className="aviso-texto">{aviso.texto}</span>
            {aviso.deshacer && (
              <button className="aviso-deshacer" onClick={aviso.deshacer}>
                Deshacer
              </button>
            )}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}

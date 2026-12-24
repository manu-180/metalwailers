'use client';

import { Banknote, House, LayoutList, LogOut, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { guardar, reabrirComprobante as reabrir, resolverComprobante, salir, whatsapp } from '@/app/acciones';
import { NOMBRE_ESTADO, armarInicio, cambiarEstado, mezclar, reabrirComprobante, resolverPagoPendiente, type Estado, type Pedido, type Tablero } from '@/lib/pedidos';
import type { EstadoWa } from '@/lib/whatsapp';
import { Detalle, Frenar, Nuevo } from './hoja';
import { Cobros, Inicio, LogoWhatsApp, Pedidos } from './vistas';
import { ConectarWhatsApp } from './whatsapp';

type Vista = 'inicio' | 'pedidos' | 'cobros';
type HojaAbierta = { tipo: 'pedido'; id: string } | { tipo: 'frenar'; id: string } | { tipo: 'nuevo' } | { tipo: 'whatsapp' };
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
  abrir: (id: string) => void;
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
    const dura = deshacer ? 6500 : 3200;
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
        n.animate([{ opacity: 0.01, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)', id: 'viaje' });
        return;
      }
      const dx = a.x - r.left;
      const dy = a.y - (r.top + window.scrollY);
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      const lejos = Math.abs(dx) + Math.abs(dy) > 120;
      n.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 5 }, { transform: 'none', zIndex: 5 }], { duration: lejos ? 620 : 420, easing: 'cubic-bezier(.22,1,.36,1)', id: 'viaje' });
    });
  }, [pedidos]);

  const principal = useRef<HTMLElement>(null);
  useEffect(() => {
    const t = setTimeout(() => principal.current?.setAttribute('data-asentado', ''), 900);
    return () => clearTimeout(t);
  }, [vista]);

  const apagar = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resaltar = useCallback((id: string, llevar: boolean) => {
    if (apagar.current) clearTimeout(apagar.current);
    setResaltado(null);
    requestAnimationFrame(() => {
      setResaltado(id);
      if (llevar) {
        const nodo = [...document.querySelectorAll<HTMLElement>('[data-flip]')].find((n) => n.dataset.flip === id && n.offsetParent);
        nodo?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    });
    apagar.current = setTimeout(() => setResaltado(null), 2800);
  }, []);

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
    }, 250);
  }, [resaltar]);

  // El "atrás" del celular cierra la hoja en vez de sacar a la persona del panel.
  const abrirHoja = useCallback((h: NonNullable<typeof hoja>) => {
    if (!history.state?.hoja) history.pushState({ hoja: true }, '');
    setCerrando(false);
    setHoja(h);
  }, []);

  useEffect(() => {
    const alVolver = () => cerrar();
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, [cerrar]);

  const pedirCierre = useCallback(() => {
    if (history.state?.hoja) history.back();
    else cerrar();
  }, [cerrar]);

  useEffect(() => {
    if (!hoja) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') pedirCierre();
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
      else aplicar(cambiarEstado(p, estado, new Date().toISOString()), `${p.cliente}: ${NOMBRE_ESTADO[estado].toLowerCase()}`);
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
      abrir: (id) => {
        marcarVisto(id);
        abrirHoja({ tipo: 'pedido', id });
      },
      nuevo: () => abrirHoja({ tipo: 'nuevo' }),
      ir: (v) => {
        setVista(v);
        window.scrollTo({ top: 0 });
      },
      ahora: () => new Date().toISOString(),
      id: () => crypto.randomUUID(),
    }),
    [vivos, hoy, tablero, aplicar, resolverPago, crear, mover, resaltado, esNuevo, marcarVisto, abrirHoja],
  );

  const abierto = hoja?.tipo === 'pedido' || hoja?.tipo === 'frenar' ? vivos.find((p) => p.id === hoja.id) : null;
  const cuentas: Record<Vista, number> = { inicio: tablero.atrasados.length + tablero.hoy.length + tablero.porConfirmar.length, pedidos: 0, cobros: 0 };
  const abrirWa = () => abrirHoja({ tipo: 'whatsapp' });

  async function cerrarSesion() {
    await salir();
    router.replace('/entrar');
  }

  return (
    <Ctx.Provider value={valor}>
      <div className="relative z-10 min-h-dvh lg:pl-[248px]">
        <aside className="oscuro fixed inset-y-0 left-0 hidden w-[248px] flex-col bg-negro p-4 text-white lg:flex" style={{ backgroundImage: 'radial-gradient(420px 260px at 0% 0%, rgb(255 255 255 / .1), transparent 70%)' }}>
          <Marca demo={demo} />
          <nav className="mt-8 grid gap-1" aria-label="Secciones">
            {VISTAS.map(({ id, nombre, Icono }) => (
              <button key={id} className="riel-item" aria-current={vista === id ? 'page' : undefined} onClick={() => valor.ir(id)}>
                <Icono size={18} strokeWidth={2} />
                <span className="flex-1">{nombre}</span>
                {cuentas[id] > 0 && <span className="cuenta">{cuentas[id]}</span>}
              </button>
            ))}
          </nav>
          <button className="boton boton-claro mt-6 w-full" onClick={valor.nuevo}>
            <Plus size={18} strokeWidth={2.4} />
            Nuevo pedido
          </button>
          <button className="riel-item mt-auto" onClick={abrirWa}>
            <LogoWhatsApp size={18} />
            <span className="flex-1">{wa?.estado === 'conectado' ? 'WhatsApp conectado' : wa?.estado === 'caida' ? 'WhatsApp desconectado' : 'Conectar WhatsApp'}</span>
            <span className="wa-punto" data-e={wa?.estado} />
          </button>
          <button className="riel-item" onClick={cerrarSesion}>
            <LogOut size={18} />
            Salir
          </button>
        </aside>

        <header className="oscuro sticky top-0 z-30 flex h-14 items-center justify-between bg-negro pl-4 pr-1 text-white lg:hidden" style={{ paddingTop: 'env(safe-area-inset-top)', height: 'calc(56px + env(safe-area-inset-top))' }}>
          <Marca demo={demo} chica />
          <div className="flex items-center">
            <button className="icono-boton relative" onClick={abrirWa} aria-label={wa?.estado === 'conectado' ? 'WhatsApp conectado' : wa?.estado === 'caida' ? 'WhatsApp desconectado' : 'Conectar WhatsApp'}>
              <LogoWhatsApp size={20} />
              <span className="wa-punto absolute right-2 top-2 ring-2 ring-negro" data-e={wa?.estado} />
            </button>
            <button className="icono-boton" onClick={cerrarSesion} aria-label="Salir">
              <LogOut size={18} />
            </button>
          </div>
        </header>

        <main ref={principal} className="mx-auto w-full max-w-[1180px] px-4 pb-32 pt-5 lg:px-10 lg:pb-16 lg:pt-9" key={vista}>
          {vista === 'inicio' && <Inicio />}
          {vista === 'pedidos' && <Pedidos />}
          {vista === 'cobros' && <Cobros />}
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-linea bg-hueso/90 px-3 pt-1.5 backdrop-blur-xl lg:hidden" style={{ paddingBottom: 'calc(6px + env(safe-area-inset-bottom))' }} aria-label="Secciones">
          <div className="mx-auto flex max-w-[520px] items-center gap-1">
            {VISTAS.map(({ id, nombre, Icono }) => (
              <button key={id} className="pestana" aria-current={vista === id ? 'page' : undefined} onClick={() => valor.ir(id)}>
                <Icono size={21} strokeWidth={1.9} />
                {nombre}
                {cuentas[id] > 0 && <span className="absolute right-[calc(50%-22px)] top-1 h-2 w-2 rounded-full bg-oxido" />}
              </button>
            ))}
            <button className="boton boton-tinta ml-1 h-[52px] px-5" onClick={valor.nuevo}>
              <Plus size={19} strokeWidth={2.4} />
              Nuevo
            </button>
          </div>
        </nav>
      </div>

      {hoja && (
        <div className={cerrando ? 'cerrando' : undefined}>
          <div className="velo" onClick={pedirCierre} />
          {hoja.tipo === 'nuevo' && <Nuevo cerrar={pedirCierre} />}
          {hoja.tipo === 'pedido' && abierto && <Detalle pedido={abierto} cerrar={pedirCierre} />}
          {hoja.tipo === 'frenar' && abierto && <Frenar pedido={abierto} cerrar={pedirCierre} />}
          {hoja.tipo === 'whatsapp' && <ConectarWhatsApp cerrar={pedirCierre} inicial={wa} alCambiar={setWa} />}
        </div>
      )}

      {aviso && (
        <div className="aviso" key={aviso.id} role="status" style={{ ['--dura' as string]: `${aviso.dura}ms`, paddingRight: aviso.deshacer ? 6 : 18, minHeight: 48 }}>
          <span className="truncate">{aviso.texto}</span>
          {aviso.deshacer && (
            <button className="aviso-deshacer" onClick={aviso.deshacer}>
              Deshacer
            </button>
          )}
        </div>
      )}
    </Ctx.Provider>
  );
}

function Marca({ demo, chica }: { demo: boolean; chica?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="" width={chica ? 34 : 44} height={chica ? 34 : 44} />
      <div className="leading-tight">
        <div className="titulo text-[15px] font-semibold tracking-[0.08em]">METAL WAILERS</div>
        <div className="text-[12px] text-white/55">{demo ? 'Pedidos · datos de prueba' : 'Pedidos'}</div>
      </div>
    </div>
  );
}

'use client';

import { Banknote, House, LayoutList, LogOut, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useOffline } from 'next/offline';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { desconectarWhatsApp, guardar, reabrirComprobante as reabrir, resolverComprobante, salir, whatsapp } from '@/app/acciones';
import { crearCola } from '@/lib/cola';
import { armarInicio, avisoDeEstado, cambiarEstado, fechaCorta, fotoDe, mezclar, reabrirComprobante, resolverPagoPendiente, type Estado, type Pedido, type Tablero } from '@/lib/pedidos';
import type { EstadoWa } from '@/lib/whatsapp';
import { AvisoDe, SinConexion, useCorte, type Aviso } from './aviso';
import { Cobros } from './cobros';
import { Detalle, Frenar } from './detalle';
import { useExcluidos } from './excluidos';
import { Inicio } from './inicio';
import { Isotipo, LogoWhatsApp } from './marcas';
import { Nuevo } from './nuevo';
import { Pedidos } from './tablero';
import { enfocar, useViaje } from './viaje';
import { ConectarWhatsApp } from './whatsapp';

type Vista = 'inicio' | 'pedidos' | 'cobros';
type HojaAbierta = { tipo: 'pedido'; id: string; enPlata?: boolean } | { tipo: 'frenar'; id: string } | { tipo: 'nuevo' } | { tipo: 'whatsapp' };
type Wa = { estado: EstadoWa; numero: string | null };

type Contexto = {
  pedidos: Pedido[];
  hoy: string;
  tablero: Tablero;
  aplicar: (siguiente: Pedido, texto: string) => void;
  avisar: (texto: string, deshacer?: () => void) => void;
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
  const sinRed = useOffline();
  const corte = useCorte(sinRed);
  const [cola] = useState(crearCola);
  const [pedidos, setPedidos] = useState(inicial);
  const [vista, setVista] = useState<Vista>('inicio');
  const [hoja, setHoja] = useState<HojaAbierta | null>(null);
  const [resaltado, setResaltado] = useState<string | null>(null);
  const [vistos, setVistos] = useState<Set<string> | null>(null);
  const [wa, setWa] = useState<Wa | null>(null);
  const [cerrando, setCerrando] = useState(false);
  const [asentado, setAsentado] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const pendiente = useRef<string | null>(null);
  const conocidos = useRef(new Set(inicial.map((p) => p.id)));
  const hojaRef = useRef(false);
  useEffect(() => {
    hojaRef.current = hoja != null;
  }, [hoja]);
  const ref = useRef(pedidos);
  useEffect(() => {
    ref.current = pedidos;
  }, [pedidos]);

  // Cómo quedó cada pedido en la base la última vez que se supo: es a lo que se vuelve si algo no se guarda.
  const guardados = useRef(new Map<string, Pedido>());
  const tocados = useRef(new Map<string, number>());
  const pedidoAl = useRef(0);
  const tocar = useCallback((id: string) => void tocados.current.set(id, Date.now()), []);

  useEffect(() => {
    const recientes = new Set(cola.pendientes());
    for (const [id, al] of tocados.current) {
      if (al >= pedidoAl.current) recientes.add(id);
      else tocados.current.delete(id);
    }
    for (const p of inicial) if (!recientes.has(p.id)) guardados.current.set(p.id, p);
    queueMicrotask(() => setPedidos((lista) => mezclar(lista, inicial, recientes)));
  }, [inicial, cola]);

  const estuvoSinRed = useRef(false);
  useEffect(() => {
    if (sinRed) {
      estuvoSinRed.current = true;
      return;
    }
    const alVolver = () => {
      if (document.visibilityState === 'visible' && cola.pendientes().length === 0) {
        pedidoAl.current = Date.now();
        router.refresh();
      }
    };
    if (estuvoSinRed.current) alVolver();
    estuvoSinRed.current = false;
    document.addEventListener('visibilitychange', alVolver);
    // Lo que entra por WhatsApp o desde la web aparece solo: se vuelve a pedir cada pocos segundos mientras la pestaña se ve.
    const cada = setInterval(alVolver, 12_000);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      clearInterval(cada);
    };
  }, [router, cola, sinRed]);

  const turno = useRef(0);
  const anunciar = useCallback((a: Omit<Aviso, 'id'>) => setAviso({ id: ++turno.current, ...a }), []);
  const callar = useCallback(() => setAviso(null), []);
  const avisar = useCallback((texto: string, deshacer?: () => void) => anunciar({ texto, accion: deshacer && { texto: 'Deshacer', hacer: deshacer }, dura: deshacer ? 6000 : 3200 }), [anunciar]);
  const noSeGuardo = useCallback((reintentar: () => void) => anunciar({ texto: 'No se guardó', accion: { texto: 'Reintentar', hacer: reintentar }, dura: null }), [anunciar]);

  const excluidos = useExcluidos(cola, avisar, noSeGuardo);
  const leerExcluidos = excluidos.leer;
  useEffect(() => {
    if (wa?.estado === 'conectado') leerExcluidos();
  }, [wa?.estado, leerExcluidos]);

  const medir = useViaje(pedidos);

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

  const poner = useCallback(
    (p: Pedido) => {
      tocar(p.id);
      const era = ref.current.find((x) => x.id === p.id);
      medir(p.id, era?.estado === 'por_confirmar' && (p.archivado || p.estado !== 'por_confirmar'));
      setPedidos((lista) => (lista.some((x) => x.id === p.id) ? lista.map((x) => (x.id === p.id ? p : x)) : [p, ...lista]));
    },
    [medir, tocar],
  );

  const volver = useCallback(
    (id: string) => {
      const guardado = guardados.current.get(id);
      if (guardado) return poner(guardado);
      tocar(id);
      medir(id);
      setPedidos((lista) => lista.filter((x) => x.id !== id));
    },
    [medir, poner, tocar],
  );

  // Se ve en el momento y se guarda atrás. `decir` es el aviso de que quedó: al reintentar se vuelve a dar.
  const cambiar = useCallback(
    (p: Pedido, decir: () => void) => {
      function hacer() {
        poner(p);
        cola.encolar(p.id, {
          entera: true,
          mandar: () => guardar(p),
          alGuardar: () => {
            tocar(p.id);
            guardados.current.set(p.id, p);
          },
          alFallar: () => {
            volver(p.id);
            noSeGuardo(hacer);
          },
        });
        decir();
      }
      hacer();
    },
    [cola, noSeGuardo, poner, tocar, volver],
  );

  const aplicar = useCallback(
    (siguiente: Pedido, texto: string) => {
      const previo = ref.current.find((x) => x.id === siguiente.id);
      if (!previo || previo === siguiente) return;
      navigator.vibrate?.(10);
      if (hojaRef.current) pendiente.current = siguiente.id;
      else resaltar(siguiente.id, false);
      cambiar(siguiente, () => avisar(texto, () => cambiar(previo, () => avisar('Deshecho'))));
    },
    [avisar, cambiar, resaltar],
  );

  // La lista de comprobantes la tiene el servidor, así que acá no viaja el pedido entero: se le pide que lo resuelva.
  const conComprobante = useCallback(
    (id: string, hacer: (p: Pedido) => Pedido, alReves: (p: Pedido) => Pedido, mandar: () => Promise<{ ok: boolean }>, reintentar: () => void) => {
      const enPantalla = (cambio: (p: Pedido) => Pedido) => {
        const p = ref.current.find((x) => x.id === id);
        return p && cambio(p);
      };
      const hecho = enPantalla(hacer);
      if (hecho) poner(hecho);
      cola.encolar(id, {
        entera: false,
        mandar,
        alGuardar: () => {
          tocar(id);
          const antes = guardados.current.get(id);
          if (antes) guardados.current.set(id, hacer(antes));
        },
        alFallar: (hayOtraEntera) => {
          // Lo que espera atrás ya lleva este pago adentro: sale de nuevo, corregido.
          const corregido = hayOtraEntera && enPantalla(alReves);
          if (corregido) cambiar(corregido, () => {});
          else volver(id);
          noSeGuardo(reintentar);
        },
      });
    },
    [cambiar, cola, noSeGuardo, poner, tocar, volver],
  );

  const resolverPago = useCallback(
    (pedido: Pedido, pagoId: string, confirmar: boolean) => {
      const comprobante = pedido.pagosPorConfirmar.find((x) => x.id === pagoId);
      if (!comprobante) return;
      const ahora = () => new Date().toISOString();
      const resolver = (p: Pedido) => resolverPagoPendiente(p, pagoId, confirmar, ahora());
      const reabrirlo = (p: Pedido) => reabrirComprobante(p, comprobante, ahora());
      function hacer() {
        conComprobante(pedido.id, resolver, reabrirlo, () => resolverComprobante(pedido.id, pagoId, confirmar), hacer);
        avisar(confirmar ? 'Pago confirmado' : 'Comprobante descartado', deshacer);
      }
      function deshacer() {
        conComprobante(pedido.id, reabrirlo, resolver, () => reabrir(pedido.id, comprobante!), deshacer);
        avisar('Deshecho');
      }
      navigator.vibrate?.(10);
      hacer();
    },
    [avisar, conComprobante],
  );

  const crear = useCallback(
    (pedido: Pedido) => {
      setVista('inicio');
      pendiente.current = pedido.id;
      conocidos.current.add(pedido.id);
      cambiar(pedido, () => avisar('Pedido creado', () => cambiar({ ...pedido, archivado: true }, () => avisar('Deshecho'))));
    },
    [avisar, cambiar],
  );

  // Cerrar la pestaña con algo sin guardar lo perdería: el navegador pregunta.
  const desconexion = useRef<(() => void) | null>(null);
  useEffect(() => {
    const alIrse = (e: BeforeUnloadEvent) => {
      if (cola.pendientes().length > 0 || desconexion.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', alIrse);
    return () => window.removeEventListener('beforeunload', alIrse);
  }, [cola]);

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
    if (nodo instanceof HTMLElement && nodo.isConnected && nodo !== document.body) nodo.focus({ preventScroll: true });
    else if (id) enfocar(id);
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
  }, []);

  useEffect(() => {
    if (sinRed) return;
    const leerWa = () => {
      if (document.visibilityState !== 'visible' || desconexion.current) return;
      whatsapp().then(
        (r) => r.ok && !desconexion.current && setWa((a) => (a?.estado === r.estado && a.numero === r.numero ? a : { estado: r.estado, numero: r.numero })),
        () => {},
      );
    };
    leerWa();
    const cada = setInterval(leerWa, 60_000);
    return () => clearInterval(cada);
  }, [sinRed]);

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
      avisar,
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
    [vivos, hoy, tablero, aplicar, avisar, resolverPago, crear, mover, resaltado, esNuevo, marcarVisto, abrirHoja],
  );

  // Entre todos y no entre los vivos: el que se acaba de archivar sigue ahí mientras la hoja se va.
  const abierto = hoja?.tipo === 'pedido' || hoja?.tipo === 'frenar' ? pedidos.find((p) => p.id === hoja.id) : null;
  const perdida = (hoja?.tipo === 'pedido' || hoja?.tipo === 'frenar') && !abierto;
  useEffect(() => {
    if (perdida) queueMicrotask(pedirCierre);
  }, [perdida, pedirCierre]);
  const cuentas: Record<Vista, number> = { inicio: tablero.atrasados.length + tablero.hoy.length + tablero.porConfirmar.length, pedidos: 0, cobros: 0 };

  // WhatsApp no deja volver atrás una desconexión: se la muestra hecha y sale recién cuando ya no se puede deshacer.
  function desconectarWa() {
    const era = wa;
    const hacer = () => {
      clearTimeout(espera);
      desconexion.current = null;
      desconectarWhatsApp()
        .catch(() => ({ ok: false }))
        .then((r) => {
          if (r.ok) return;
          setWa(era);
          avisar('No se pudo desconectar WhatsApp');
        });
    };
    const espera = setTimeout(hacer, 6000);
    desconexion.current = hacer;
    setWa({ estado: 'sin_vincular', numero: null });
    pedirCierre();
    avisar('WhatsApp desconectado', () => {
      clearTimeout(espera);
      desconexion.current = null;
      setWa(era);
      avisar('WhatsApp sigue conectado');
    });
  }

  function abrirWa() {
    if (desconexion.current) {
      desconexion.current();
      callar();
    }
    abrirHoja({ tipo: 'whatsapp' });
  }

  // Lo que falta guardar sale antes: sin sesión, el servidor ya no lo acepta.
  async function cerrarSesion() {
    if (saliendo) return;
    setSaliendo(true);
    desconexion.current?.();
    try {
      await cola.terminar();
      await salir();
      router.replace('/entrar');
    } catch {
      setSaliendo(false);
      avisar('No se pudo salir. Probá de nuevo');
    }
  }

  const nombreWa = NOMBRE_WA[wa?.estado ?? 'sin_vincular'];

  return (
    <Ctx.Provider value={valor}>
      <div className="min-h-dvh lg:pl-(--riel)" data-sin-red={corte} inert={hoja != null}>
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
            {saliendo ? 'Saliendo' : 'Salir'}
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
            {saliendo ? 'Saliendo' : 'Salir'}
          </button>
        </header>
        <SinConexion puesta={corte} cola={cola} />

        <main className="principal mx-auto w-full max-w-[1280px] px-4 pt-4 pb-[calc(var(--pie)+36px)] lg:px-10 lg:pt-8 lg:pb-16" data-asentado={asentado || undefined}>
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
          {hoja.tipo === 'whatsapp' && <ConectarWhatsApp cerrar={pedirCierre} inicial={wa} alCambiar={setWa} desconectar={desconectarWa} excluidos={excluidos} />}
        </div>
      )}

      <div role="status" aria-live="polite" ref={alPie}>
        {aviso && <AvisoDe key={aviso.id} aviso={aviso} conHoja={hoja != null} cerrar={callar} />}
      </div>
    </Ctx.Provider>
  );
}

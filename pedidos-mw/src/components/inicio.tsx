'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { gruposDe, plata, type Grupo } from '@/lib/pedidos';
import { Cambio, Fijo, Marca } from './marcas';
import { usePanel } from './panel';
import { Tarjeta } from './tarjeta';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function fechaLarga(hoy: string) {
  const d = new Date(hoy + 'T12:00:00Z');
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

// Como enlace común, cada toque sumaría un paso al "atrás" del celular.
function llevar(e: MouseEvent, id: string) {
  e.preventDefault();
  const grupo = document.getElementById(id);
  grupo?.scrollIntoView();
  grupo?.focus({ preventScroll: true });
}

function Cifra({ valor, que, a, alTocar, nuevo }: { valor: number | string; que: string; a?: string; alTocar?: () => void; nuevo?: boolean }) {
  const cero = valor === 0;
  const texto = String(valor);
  const adentro = (
    <>
      <span className="cifra parte-numero" style={{ ['--largo' as string]: Math.max(texto.length, 5) }}>
        <Cambio rueda>{texto}</Cambio>
      </span>
      <span className="parte-que">
        {nuevo && !cero && (
          <span className="text-oxido-vivo [&_svg]:text-current">
            <Marca estado="por_confirmar" size={9} />
          </span>
        )}
        {que}
      </span>
    </>
  );
  // En cero sigue siendo el mismo elemento, sin destino: si fuera otro, la cifra saltaría en vez de bajar.
  if (a) {
    return (
      <a className="parte-cifra" data-cero={cero} href={cero ? undefined : `#${a}`} onClick={(e) => !cero && llevar(e, a)}>
        {adentro}
      </a>
    );
  }
  return (
    <button className="parte-cifra" data-cero={cero} disabled={cero} onClick={alTocar}>
      {adentro}
    </button>
  );
}

function Parte() {
  const { tablero: t, hoy, ir } = usePanel();
  const trabados = t.atrasados.length + t.frenados.length;
  return (
    <header className="parte oscuro entra">
      <h1 className="parte-fecha mono max-lg:sr-only text-cal-2">{fechaLarga(hoy)}</h1>
      <div className="parte-cifras">
        <Cifra valor={t.porConfirmar.length} que={t.porConfirmar.length === 1 ? 'nuevo' : 'nuevos'} a="a-confirmar" nuevo />
        <Cifra valor={t.hoy.length} que="para hoy" a="hoy" />
        <Cifra valor={trabados} que={trabados === 1 ? 'trabado' : 'trabados'} a={t.atrasados.length > 0 ? 'atrasados' : 'frenados'} />
        <Cifra valor={t.aCobrar === 0 ? 0 : plata(t.aCobrar)} que="a cobrar" alTocar={() => ir('cobros')} />
      </div>
    </header>
  );
}

function Anclas({ grupos }: { grupos: Grupo[] }) {
  const [activa, setActiva] = useState<string | undefined>(grupos[0]?.id);
  const tira = useRef<HTMLDivElement>(null);
  const tocada = useRef(false);
  const ids = grupos.map((g) => g.id).join();

  useEffect(() => {
    let cuadro = 0;
    const medir = () => {
      cuadro = 0;
      if (tocada.current) return;
      const linea = (tira.current?.getBoundingClientRect().bottom ?? 0) + 40;
      // Los últimos grupos no llegan arriba: con la página al final, el que manda es el último.
      const alFinal = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      let actual: string | undefined;
      for (const id of ids.split(',')) {
        const n = document.getElementById(id);
        if (n && (alFinal || actual === undefined || n.getBoundingClientRect().top <= linea)) actual = id;
      }
      setActiva(actual);
    };
    const alMover = () => {
      cuadro ||= requestAnimationFrame(medir);
    };
    // El grupo que se tocó queda marcado aunque la página no alcance a dejarlo arriba, hasta que la persona la mueva.
    const suelta = () => {
      tocada.current = false;
    };
    window.addEventListener('scroll', alMover, { passive: true });
    window.addEventListener('touchmove', suelta, { passive: true });
    window.addEventListener('wheel', suelta, { passive: true });
    return () => {
      window.removeEventListener('scroll', alMover);
      window.removeEventListener('touchmove', suelta);
      window.removeEventListener('wheel', suelta);
      cancelAnimationFrame(cuadro);
    };
  }, [ids]);

  // Se corre sólo la tira: scrollIntoView también movería la página que la persona está leyendo.
  useEffect(() => {
    const caja = tira.current;
    const n = caja?.querySelector<HTMLElement>('[aria-current="true"]');
    if (caja && n) caja.scrollTo({ left: n.offsetLeft - 16, behavior: 'smooth' });
  }, [activa]);

  return (
    <nav className="anclas lg:hidden" aria-label="Ir a">
      <div className="tira-suelta relative pr-8 pl-1.5" ref={tira}>
        {grupos.map((g) => (
          <a
            key={g.id}
            className="ancla"
            href={`#${g.id}`}
            aria-current={activa === g.id}
            onClick={(e) => {
              tocada.current = true;
              setActiva(g.id);
              llevar(e, g.id);
            }}
          >
            <Fijo>{g.nombre}</Fijo>
            <span className="mono">{g.pedidos.length}</span>
          </a>
        ))}
      </div>
    </nav>
  );
}

const TOPE = 3;

function GrupoDe({ grupo, desde, tope }: { grupo: Grupo; desde: number; tope?: number }) {
  const { resaltado } = usePanel();
  const [abierto, setAbierto] = useState(false);
  const { id, nombre, pedidos } = grupo;
  // Con uno solo escondido, "Ver 1 más" ocupa casi lo mismo que mostrarlo.
  const corta = tope != null && pedidos.length > tope + 1;
  if (!abierto && corta && resaltado && pedidos.slice(tope).some((p) => p.id === resaltado)) setAbierto(true);
  const visibles = corta && !abierto ? pedidos.slice(0, tope) : pedidos;
  return (
    <section id={id} className="grupo" tabIndex={-1} aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className="grupo-titulo" data-flip={`grupo:${id}`}>
        <span className={id === 'atrasados' ? 'text-oxido' : undefined}>{nombre}</span>
        <span className="mono">{pedidos.length}</span>
      </h2>
      <div className="grid grid-cols-1 gap-2">
        {visibles.map((p, i) => (
          <Tarjeta key={p.id} pedido={p} i={desde + i} />
        ))}
        {visibles.length < pedidos.length && (
          <button className="boton boton-texto justify-self-start" onClick={() => setAbierto(true)}>
            Ver {pedidos.length - visibles.length} más
            <ChevronDown size={17} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

const DERECHA = new Set(['frenados', 'para-entregar', 'sin-cobrar']);

export function Inicio() {
  const { tablero, nuevo } = usePanel();
  const grupos = useMemo(() => gruposDe(tablero).filter((g) => g.pedidos.length > 0), [tablero]);

  if (grupos.length === 0) {
    return (
      <div className="grid gap-4">
        <Parte />
        <div className="grid min-h-[46dvh] place-items-center text-center">
          <div>
            <p className="titulo text-[28px] leading-[32px]">Hoy no hay nada pendiente</p>
            <button className="boton mt-6" onClick={nuevo}>
              Cargar un pedido
            </button>
          </div>
        </div>
      </div>
    );
  }

  const columna = (lado: Grupo[]) => {
    let desde = 1;
    return lado.map((g) => {
      const primero = desde;
      desde += g.pedidos.length;
      return <GrupoDe key={g.id} grupo={g} desde={primero} tope={g.id === 'mas-adelante' ? TOPE : undefined} />;
    });
  };

  return (
    <div>
      <Parte />
      <Anclas grupos={grupos} />
      <div className="mt-5 grid grid-cols-1 items-start gap-7 lg:mt-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-8">
        <div className="grid grid-cols-1 gap-7">{columna(grupos.filter((g) => !DERECHA.has(g.id)))}</div>
        <div className="grid grid-cols-1 gap-7">{columna(grupos.filter((g) => DERECHA.has(g.id)))}</div>
      </div>
    </div>
  );
}

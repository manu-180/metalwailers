'use client';

import { Banknote, CalendarDays, Check, TriangleAlert } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cortable, cuando, darPaso, fechaCorta, fotoDe, pagado, pasoDe, plata, saldo, siguienteEtapa, sumarDias, type Pedido } from '@/lib/pedidos';
import { Cambio, EstadoDe, Marca, OrigenDe } from './marcas';
import { usePanel } from './panel';

function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase();
}

export function Miniatura({ pedido }: { pedido: Pedido }) {
  const foto = fotoDe(pedido);
  return (
    <span className="mini" aria-hidden={!foto}>
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura fija de 3 KB, ya optimizada
        <img src={foto.src} alt={foto.nombre} width={48} height={48} decoding="async" draggable={false} />
      ) : (
        iniciales(pedido.cliente)
      )}
    </span>
  );
}

export function Tira({ pedido }: { pedido: Pedido }) {
  const { etapas } = pedido;
  if (etapas.length === 0) return null;
  const sigue = siguienteEtapa(pedido);
  const lugar = sigue ? etapas.indexOf(sigue) + 1 : etapas.length;
  return (
    <div className="tira">
      <span className="tramos" aria-hidden="true">
        {etapas.map((e) => (
          <span key={e.id} className="tramo" data-e={e.hecha ? 'hecha' : e.id === sigue?.id ? 'sigue' : 'falta'} />
        ))}
      </span>
      <span className="tira-etapa">
        <span>{sigue ? sigue.nombre : 'Todo hecho'}</span>
        {etapas.length > 1 && (
          <span className="mono">
            {lugar} de {etapas.length}
          </span>
        )}
      </span>
    </div>
  );
}

export function PlataDe({ pedido }: { pedido: Pedido }) {
  const debe = saldo(pedido);
  if (debe == null || pedido.estado === 'por_confirmar') return null;
  if (debe === 0) {
    return (
      <span className="plata !text-verde">
        <span className="self-center">
          <Marca estado="terminado" />
        </span>
        Pagado
      </span>
    );
  }
  if (pagado(pedido) === 0 && pedido.estado !== 'terminado' && pedido.estado !== 'entregado') return <span className="plata !text-ambar">Sin seña</span>;
  return (
    <span className="plata">
      Debe <span className="cifra">{plata(debe)}</span>
    </span>
  );
}

const conFecha = (p: Pedido) => p.estado === 'pendiente' || p.estado === 'en_proceso' || p.estado === 'frenado';

export function FechaDe({ pedido }: { pedido: Pedido }) {
  const { hoy } = usePanel();
  if (!conFecha(pedido)) return null;
  const c = cuando(pedido.entrega, hoy);
  const Icono = c.tono === 'tarde' ? TriangleAlert : CalendarDays;
  return (
    <span className="fecha mono" data-tono={c.tono}>
      <Icono size={14} strokeWidth={2} aria-hidden="true" />
      {c.texto}
    </span>
  );
}

function CambiarFecha({ pedido }: { pedido: Pedido }) {
  const { hoy, aplicar } = usePanel();
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const c = cuando(pedido.entrega, hoy);
  const Icono = c.tono === 'tarde' ? TriangleAlert : CalendarDays;

  // Cuelga del borde derecho de la fecha, pero sin salirse de la pantalla: al pie abre para arriba y en un celular angosto se corre.
  useLayoutEffect(() => {
    const m = menu.current;
    if (!abierto || !m || !boton.current) return;
    const r = boton.current.getBoundingClientRect();
    const x = Math.max(8, Math.min(r.right + 4, document.documentElement.clientWidth - 8) - m.offsetWidth);
    m.style.left = `${x - r.left}px`;
    m.style.setProperty('--origen', `${r.right - 20 - x}px`);
    const libre = window.innerHeight - parseFloat(getComputedStyle(m).scrollMarginBottom);
    m.dataset.arriba = String(r.bottom + 8 + m.offsetHeight > libre);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    // El toque que cierra el menú no abre además lo que haya debajo. Si fue para correr la página, no hay click que frenar.
    const tragar = (e: MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
    };
    const fuera = (e: PointerEvent) => {
      if (caja.current?.contains(e.target as Node)) return;
      setAbierto(false);
      window.addEventListener('click', tragar, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', tragar, true), 500);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAbierto(false);
        boton.current?.focus();
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const items = [...(caja.current?.querySelectorAll<HTMLElement>('.menu :is(button, input)') ?? [])];
      const en = items.indexOf(document.activeElement as HTMLElement);
      items.at(e.key === 'ArrowDown' ? (en + 1) % items.length : en < 1 ? -1 : en - 1)?.focus();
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
    boton.current?.focus({ preventScroll: true });
    if (entrega !== pedido.entrega) aplicar({ ...pedido, entrega }, entrega ? `Entrega: ${cuando(entrega, hoy).texto.toLowerCase()}` : 'Sin fecha de entrega');
  }

  const rapidas = [
    { t: 'Hoy', f: hoy },
    { t: 'Mañana', f: sumarDias(hoy, 1) },
    { t: 'En una semana', f: sumarDias(hoy, 7) },
  ];

  return (
    <div className="relative flex-none" ref={caja}>
      <button ref={boton} className="fecha mono" data-tono={c.tono} aria-haspopup="menu" aria-expanded={abierto} aria-label={`Fecha de entrega: ${c.texto}. Cambiar`} onClick={() => setAbierto((v) => !v)}>
        <Icono size={14} strokeWidth={2} aria-hidden="true" />
        <span>{c.texto}</span>
      </button>
      {abierto && (
        <div className="menu" ref={menu} role="menu" aria-label="Para cuándo es">
          {rapidas.map((r) => (
            <button key={r.t} className="menu-item" role="menuitemradio" aria-checked={pedido.entrega === r.f} onClick={() => poner(r.f)}>
              {r.t}
              <span className="mono text-pizarra">{fechaCorta(r.f)}</span>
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

export function Nuevo({ pedido }: { pedido: Pedido }) {
  const { esNuevo } = usePanel();
  return pedido.estado !== 'por_confirmar' && esNuevo(pedido) ? <span className="nuevo">Nuevo</span> : null;
}

function Accion({ pedido }: { pedido: Pedido }) {
  const { abrir, aplicar, ahora } = usePanel();
  const paso = pasoDe(pedido);
  if (!paso) return null;

  const dar = () => {
    const r = darPaso(pedido, ahora());
    if (r) aplicar(r.pedido, r.aviso);
  };

  if (paso.que === 'destrabar') {
    return (
      <div className="banda">
        <span className="banda-motivo">{pedido.motivo}</span>
        <button className="boton" onClick={dar}>
          {paso.texto}
        </button>
      </div>
    );
  }

  if (paso.que === 'cobrar') {
    return (
      <div className="tarjeta-accion">
        <button className="boton" onClick={() => abrir(pedido.id, true)}>
          <Banknote size={18} strokeWidth={2} aria-hidden="true" />
          {paso.texto}
        </button>
      </div>
    );
  }

  return (
    <div className="tarjeta-accion" data-par={paso.que === 'confirmar' || undefined}>
      <button className="boton" onClick={dar}>
        {paso.que !== 'confirmar' && <Check size={18} strokeWidth={2.4} aria-hidden="true" />}
        <Cambio>{paso.texto}</Cambio>
      </button>
      {paso.que === 'confirmar' && (
        <button className="boton boton-texto" onClick={() => aplicar({ ...pedido, archivado: true }, 'No era un pedido')}>
          No es un pedido
        </button>
      )}
      {paso.que === 'entregar' && Boolean(saldo(pedido)) && (
        <button className="boton boton-texto" onClick={() => abrir(pedido.id, true)}>
          Cobrar
        </button>
      )}
    </div>
  );
}

// Todo en un solo span: así el origen corre con el texto y el corte de renglones cuenta los dos juntos.
function Pidio({ pedido }: { pedido: Pedido }) {
  const llego = pedido.estado === 'por_confirmar';
  if (!llego && !pedido.descripcion) return null;
  return (
    <p className="tarjeta-pidio">
      <span>
        {llego && <OrigenDe origen={pedido.origen} />}
        {pedido.descripcion}
      </span>
    </p>
  );
}

export function Tarjeta({ pedido, i = 0 }: { pedido: Pedido; i?: number }) {
  const { abrir, resaltado } = usePanel();
  const e = pedido.estado;
  const enTaller = conFecha(pedido);

  return (
    <article className="tarjeta entra" data-flip={pedido.id} data-e={e} data-resalta={resaltado === pedido.id} style={{ ['--i' as string]: Math.min(i, 8) }}>
      <button className="tarjeta-toque" onClick={() => abrir(pedido.id)} aria-label={`Abrir el pedido de ${pedido.cliente}`} />
      <div className="tarjeta-cuerpo">
        <div className="tarjeta-cabeza">
          <Miniatura pedido={pedido} />
          <div className="min-w-0 flex-1 self-center">
            <div className="tarjeta-linea">
              <h3 className="tarjeta-cliente">{cortable(pedido.cliente)}</h3>
              <span className="tarjeta-datos">
                <Nuevo pedido={pedido} />
                {enTaller && <CambiarFecha pedido={pedido} />}
              </span>
            </div>
            <Pidio pedido={pedido} />
          </div>
        </div>
        {enTaller && <Tira pedido={pedido} />}
        {e !== 'por_confirmar' && (
          <div className="tarjeta-pie">
            <EstadoDe estado={e} liso={e === 'frenado'} />
            {pasoDe(pedido)?.que !== 'cobrar' && <PlataDe pedido={pedido} />}
          </div>
        )}
        <Accion pedido={pedido} />
      </div>
    </article>
  );
}

export function Compacta({ pedido, i }: { pedido: Pedido; i: number }) {
  const { abrir, resaltado } = usePanel();
  const [arrastra, setArrastra] = useState(false);
  return (
    <article
      className="tarjeta entra min-w-0"
      data-flip={pedido.id}
      data-resalta={resaltado === pedido.id}
      data-arrastra={arrastra}
      style={{ ['--i' as string]: Math.min(i, 8) }}
      draggable
      onDragStart={(ev) => {
        ev.dataTransfer.setData('text/plain', pedido.id);
        ev.dataTransfer.effectAllowed = 'move';
        // La copia que viaja con el mouse se saca al terminar este evento: apagarla antes la llevaría apagada.
        requestAnimationFrame(() => setArrastra(true));
      }}
      onDragEnd={() => setArrastra(false)}
    >
      <button className="tarjeta-toque" onClick={() => abrir(pedido.id)} aria-label={`Abrir el pedido de ${pedido.cliente}`} />
      <div className="tarjeta-cuerpo gap-2 !p-3">
        <div className="tarjeta-linea" data-compacta>
          <Miniatura pedido={pedido} />
          <h3 className="tarjeta-cliente">{cortable(pedido.cliente)}</h3>
        </div>
        <Pidio pedido={pedido} />
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 empty:hidden">
          <FechaDe pedido={pedido} />
          <PlataDe pedido={pedido} />
        </div>
      </div>
    </article>
  );
}

'use client';

import { Globe } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LLEGO, NOMBRE_ESTADO, plata, type Estado, type Origen } from '@/lib/pedidos';
import { quieto } from './viaje';

const FORMA: Record<Estado, { color?: string; trazo: React.ReactNode }> = {
  por_confirmar: { color: 'text-oxido', trazo: <path d="M7 .8 13.2 7 7 13.2.8 7z" fill="currentColor" /> },
  pendiente: { color: 'text-pizarra', trazo: <circle cx="7" cy="7" r="5.6" fill="none" stroke="currentColor" strokeWidth="1.6" /> },
  en_proceso: {
    color: 'text-tinta',
    trazo: (
      <>
        <circle cx="7" cy="7" r="5.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M7 1.4a5.6 5.6 0 0 1 0 11.2z" fill="currentColor" />
      </>
    ),
  },
  frenado: { trazo: <path d="M3 2h3v10H3zM8 2h3v10H8z" fill="currentColor" /> },
  terminado: { trazo: <path d="m2 7.6 3.3 3.3L12 3.6" fill="none" stroke="currentColor" strokeWidth="2" /> },
  entregado: { color: 'text-acero', trazo: <path d="m.6 7.6 3 3 6-6.8M7 10.2l.6.4 5.8-6.8" fill="none" stroke="currentColor" strokeWidth="1.7" /> },
};

export function Marca({ estado, size = 14 }: { estado: Estado; size?: number }) {
  const { color, trazo } = FORMA[estado];
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" className={color} aria-hidden="true">
      {trazo}
    </svg>
  );
}

export function EstadoDe({ estado, liso }: { estado: Estado; liso?: boolean }) {
  return (
    <span className="estado" data-e={estado} data-liso={liso}>
      <Marca estado={estado} />
      {NOMBRE_ESTADO[estado]}
    </span>
  );
}

const DESDE: Record<Origen, string> = { manual: 'Cargado', whatsapp: 'WhatsApp', web: 'Web' };

export function OrigenDe({ origen }: { origen: Origen }) {
  return (
    <span className="origen" title={LLEGO[origen]}>
      <Marca estado="por_confirmar" size={10} />
      {origen === 'web' && <Globe size={14} strokeWidth={2} aria-hidden="true" />}
      {origen === 'whatsapp' && <LogoWhatsApp size={14} />}
      {DESDE[origen]}
    </span>
  );
}

const cifraDe = (texto: string) => Number(texto.replace(/\D/g, ''));

// Lo que dice un botón o una cifra cambia en su lugar: lo nuevo entra mientras lo de antes se va.
// Con `clave`, sólo cuando cambia ella: un importe que se está escribiendo no se cruza en cada tecla.
export function Cambio({ children, clave = children, rueda }: { children: string; clave?: string; rueda?: boolean }) {
  const [visto, setVisto] = useState({ clave, texto: children });
  const [previo, setPrevio] = useState<string | null>(null);
  if (visto.clave !== clave || visto.texto !== children) {
    if (visto.clave !== clave) setPrevio(visto.texto);
    setVisto({ clave, texto: children });
  }
  return (
    <span className="cambio" data-rueda={rueda && previo != null ? (cifraDe(children) < cifraDe(previo) ? 'baja' : 'sube') : undefined}>
      {previo != null && (
        <span key={`${previo}>${clave}`} className="cambio-sale" aria-hidden="true" onAnimationEnd={() => setPrevio(null)}>
          {previo}
        </span>
      )}
      <span key={clave} className={previo != null ? 'cambio-entra' : undefined}>
        {children}
      </span>
    </span>
  );
}

export function FaltaCobrar({ debe }: { debe: number | null }) {
  const [va, setVa] = useState(debe);
  const [conto, setConto] = useState(false);
  const en = useRef(debe);

  useEffect(() => {
    const desde = en.current;
    if (desde === debe) return;
    const directo = desde == null || debe == null || quieto();
    const empezo = performance.now();
    let cuadro = requestAnimationFrame(function paso(t) {
      const x = directo ? 1 : Math.min(1, Math.max(0, t - empezo) / 420);
      en.current = x === 1 ? debe : Math.round(desde! + (debe! - desde!) * (1 - (1 - x) ** 3));
      setVa(en.current);
      setConto(true);
      if (x < 1) cuadro = requestAnimationFrame(paso);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [debe]);

  if (va == null || debe == null) return <span className="falta cifra">—</span>;
  if (va === 0 && debe === 0) {
    return (
      <span className="falta cifra text-verde" data-conto={conto}>
        <Marca estado="terminado" size={18} />
        Pagado
      </span>
    );
  }
  return <span className="falta cifra">{plata(va)}</span>;
}

export function Avance({ pago, total, children }: { pago: number; total: number; children?: React.ReactNode }) {
  return (
    <span className="avance">
      <span className="avance-barra" aria-hidden="true">
        <span style={{ transform: `scaleX(${total > 0 ? Math.min(1, pago / total) : 0})` }} />
      </span>
      {children || (
        <span className="mono text-pizarra">
          Pagó {plata(pago)} de {plata(total)}
        </span>
      )}
    </span>
  );
}

// Reserva el ancho de la negrita: al elegir otra opción de la fila, nada se corre.
export function Fijo({ children }: { children: string }) {
  return (
    <span className="fijo" data-t={children}>
      {children}
    </span>
  );
}

export function LogoWhatsApp({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

// Los dos trazos del logo, los mismos puntos que usa la web.
export function Isotipo({ alto }: { alto: number }) {
  return (
    <svg viewBox="172 124 220 319" height={alto} width={(alto * 220) / 319} fill="currentColor" aria-hidden="true">
      <path d="M213.4 127 175 265h24.5l33.2-134 30 134h38.4l30-134 33.2 134h24.5l-38.4-138h-39l-29.5 130.5-29.5-130.5z" />
      <path d="M213.4 440 175 302h24.5l33.2 134 30-134h38.4l30 134 33.2-134h24.5l-38.4 138h-39l-29.5-130.5-29.5 130.5z" />
    </svg>
  );
}

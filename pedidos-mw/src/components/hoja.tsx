'use client';

import { Check, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type Ref } from 'react';
import { MOTIVOS, TOPE_DESCRIPCION, TRABAJOS, fechaCorta, ordenarTipos, soloDigitos, sumarDias } from '@/lib/pedidos';
import { enCompu } from './compu';
import { usePanel } from './panel';

type Props = {
  titulo: ReactNode;
  franja?: string;
  bajo?: ReactNode;
  cerrar: () => void;
  children: ReactNode;
  pie?: ReactNode;
  corta?: boolean;
};

export function Hoja({ titulo, franja, bajo, cerrar, children, pie, corta }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const desde = useRef<{ y: number; t: number } | null>(null);
  const idTitulo = useId();

  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = antes;
    };
  }, []);

  // El teclado del celular tapa lo que está pegado abajo: la hoja y el aviso se apoyan encima.
  useEffect(() => {
    const ventana = window.visualViewport;
    if (!ventana) return;
    const medir = () => {
      const tapa = ventana.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - ventana.height - ventana.offsetTop));
      document.documentElement.style.setProperty('--teclado', `${tapa}px`);
    };
    ventana.addEventListener('resize', medir);
    ventana.addEventListener('scroll', medir);
    return () => {
      ventana.removeEventListener('resize', medir);
      ventana.removeEventListener('scroll', medir);
      document.documentElement.style.removeProperty('--teclado');
    };
  }, []);

  function agarrar(e: PointerEvent) {
    if (e.pointerType !== 'touch' || enCompu() || (e.target as Element).closest('button, a')) return;
    desde.current = { y: e.clientY, t: e.timeStamp };
  }

  function arrastrar(e: PointerEvent) {
    if (!desde.current || !ref.current) return;
    ref.current.style.transition = 'none';
    ref.current.style.transform = `translateY(${Math.max(0, e.clientY - desde.current.y)}px)`;
  }

  function soltar(e: PointerEvent) {
    const n = ref.current;
    if (!desde.current || !n) return;
    const bajo = e.clientY - desde.current.y;
    const rapido = bajo > 40 && bajo / Math.max(1, e.timeStamp - desde.current.t) > 0.6;
    desde.current = null;
    n.style.transition = 'transform 200ms var(--ease-sale)';
    const seVa = e.type === 'pointerup' && (bajo > 120 || rapido);
    n.style.transform = seVa ? 'translateY(100%)' : '';
    if (seVa) cerrar();
  }

  return (
    <div className="hoja" data-corta={corta} role="dialog" aria-labelledby={idTitulo} ref={ref} tabIndex={-1}>
      <div className="hoja-placa">
        <header className="hoja-cabeza oscuro" data-franja={franja ? true : undefined} onPointerDown={agarrar} onPointerMove={arrastrar} onPointerUp={soltar} onPointerCancel={soltar}>
          {/* eslint-disable-next-line @next/next/no-img-element -- franja fija de 5 a 14 KB, ya optimizada */}
          {franja && <img className="hoja-franja" src={franja} alt="" width={1040} height={400} draggable={false} />}
          <span className="agarre" aria-hidden="true" />
          <h2 id={idTitulo} className="titulo hoja-titulo">
            {titulo}
          </h2>
          <button className="icono-boton hoja-cerrar" onClick={cerrar} aria-label="Cerrar">
            <X size={22} aria-hidden="true" />
          </button>
        </header>
        {bajo}
        <div className="hoja-cuerpo">{children}</div>
        {pie && <footer className="hoja-pie">{pie}</footer>}
      </div>
    </div>
  );
}

export function Seccion({ titulo, accion, children, ref }: { titulo: string; accion?: ReactNode; children: ReactNode; ref?: Ref<HTMLElement> }) {
  const id = useId();
  return (
    <section className="seccion" aria-labelledby={id} ref={ref}>
      <div className="seccion-titulo">
        <h3 id={id} className="rotulo">
          {titulo}
        </h3>
        {accion}
      </div>
      {children}
    </section>
  );
}

export function aNumero(texto: string): number | null {
  const d = soloDigitos(texto);
  return d ? Number(d) : null;
}

export function CampoPlata({ valor, alCambiar, placeholder = '0', etiqueta, id }: { valor: string; alCambiar: (v: string) => void; placeholder?: string; etiqueta?: string; id?: string }) {
  const n = aNumero(valor);
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-pizarra" aria-hidden="true">
        $
      </span>
      <input id={id} className="campo campo-plata" inputMode="numeric" autoComplete="off" placeholder={placeholder} aria-label={etiqueta} value={n == null ? '' : n.toLocaleString('es-AR')} onChange={(e) => alCambiar(soloDigitos(e.target.value).slice(0, 11))} />
    </div>
  );
}

export function QuePidio({ valor, alCambiar, alSalir, id }: { valor: string; alCambiar: (v: string) => void; alSalir?: () => void; id?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  // Donde el navegador no hace crecer el campo solo, se lo estira a mano.
  useLayoutEffect(() => {
    const n = ref.current;
    if (!n || CSS.supports('field-sizing', 'content')) return;
    n.style.height = 'auto';
    n.style.height = `${n.scrollHeight + 2}px`;
  }, [valor]);
  return <textarea ref={ref} id={id} className="campo campo-largo" rows={2} placeholder="Medidas, material, cantidad" aria-label={id ? undefined : 'Qué pidió'} value={valor} maxLength={TOPE_DESCRIPCION} onChange={(e) => alCambiar(e.target.value)} onBlur={alSalir} />;
}

export function Entrega({ valor, alCambiar }: { valor: string | null; alCambiar: (v: string | null) => void }) {
  const { hoy } = usePanel();
  const rapidas = [
    { t: 'Sin fecha', f: null },
    { t: 'Hoy', f: hoy },
    { t: 'Mañana', f: sumarDias(hoy, 1) },
    { t: 'En una semana', f: sumarDias(hoy, 7) },
  ];
  const otra = !rapidas.some((r) => r.f === valor);
  return (
    <div className="flex flex-wrap gap-2 lg:gap-1.5">
      {rapidas.map((r) => (
        <button type="button" key={r.t} className="opcion" aria-pressed={valor === r.f} onClick={() => alCambiar(r.f)}>
          {r.t}
        </button>
      ))}
      <label className="opcion" data-puesta={otra}>
        {otra ? fechaCorta(valor!) : 'Otro día'}
        <input type="date" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label={otra ? `Entrega: ${fechaCorta(valor!)}. Elegir otro día` : 'Elegir otro día'} value={valor ?? ''} min={sumarDias(hoy, -60)} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => alCambiar(e.target.value || null)} />
      </label>
    </div>
  );
}

export function Trabajos({ tipos, alCambiar }: { tipos: string[]; alCambiar: (t: string[]) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {TRABAJOS.map((t) => {
        const puesto = tipos.includes(t.id);
        return (
          <button type="button" key={t.id} className="trabajo" aria-pressed={puesto} onClick={() => alCambiar(ordenarTipos(puesto ? tipos.filter((x) => x !== t.id) : [...tipos, t.id]))}>
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura fija de 3 KB, ya optimizada */}
            <img className="mini" data-chica src={`/trabajos/${t.id}.webp`} alt="" width={40} height={40} decoding="async" draggable={false} />
            <span className="min-w-0 flex-1">{t.nombre}</span>
            <Check size={18} strokeWidth={2.6} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

export function Motivos({ titulo, elegido, alElegir }: { titulo?: string; elegido?: string | null; alElegir: (m: string) => void }) {
  const [otro, setOtro] = useState('');
  return (
    <div className="motivos">
      {titulo && <p className="mb-3 font-semibold text-ambar">{titulo}</p>}
      <div className="flex flex-wrap gap-2">
        {MOTIVOS.map((m) => (
          <button key={m} type="button" className="opcion" aria-pressed={elegido === m} onClick={() => alElegir(m)}>
            {m}
          </button>
        ))}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (otro.trim()) alElegir(otro.trim());
          setOtro('');
        }}
      >
        <input className="campo min-w-0 flex-1" placeholder="Otro motivo" aria-label="Otro motivo" autoComplete="off" value={otro} onChange={(e) => setOtro(e.target.value)} maxLength={120} />
        <button className="boton" disabled={!otro.trim()}>
          Frenar
        </button>
      </form>
    </div>
  );
}

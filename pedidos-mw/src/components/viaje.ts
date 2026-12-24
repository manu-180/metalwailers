import { useCallback, useLayoutEffect, useRef } from 'react';

const ENTRA = 'cubic-bezier(.22,1,.36,1)';
const SALE = 'cubic-bezier(.32,.72,0,1)';
const ESPERA = 160;

type Antes = { lugares: Map<string, { x: number; y: number }>; espera: number; foco: (string | undefined)[] };

export const enfocar = (id: string) => {
  const n = document.querySelector<HTMLElement>(`button[data-flip="${CSS.escape(id)}"], [data-flip="${CSS.escape(id)}"] .tarjeta-toque`);
  n?.focus({ preventScroll: true });
  return n != null;
};

export const quieto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Sale una copia: la lista de verdad ya cambió y nadie espera a que termine el movimiento.
function despedir(n: HTMLElement, r: DOMRect) {
  const copia = n.cloneNode(true) as HTMLElement;
  delete copia.dataset.flip;
  copia.inert = true;
  copia.setAttribute('aria-hidden', 'true');
  Object.assign(copia.style, { position: 'absolute', left: `${r.left + window.scrollX}px`, top: `${r.top + window.scrollY}px`, width: `${r.width}px`, zIndex: '4', animation: 'none' });
  document.body.append(copia);
  copia.querySelector('.tarjeta-accion')?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scaleY(.4)' }], { duration: ESPERA, easing: SALE, fill: 'forwards' });
  copia.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(-8px)' }], { duration: 240, delay: ESPERA / 2, easing: SALE, fill: 'forwards' }).onfinish = () => copia.remove();
}

// Lo que cambia de lugar viaja: se mide dónde estaba cada cosa justo antes del cambio y, ya con el orden nuevo pintado,
// se la anima desde ahí. Lo que se decide (es un pedido, no es un pedido) no viaja: se va, y lo de abajo sube.
export function useViaje(cambia: unknown) {
  const antes = useRef<Antes | null>(null);

  const medir = useCallback((id: string, seVa = false) => {
    const sinMover = quieto();
    const lugares: Antes['lugares'] = new Map();
    const en = document.activeElement;
    const conFoco = en?.closest<HTMLElement>('.tarjeta');
    const vecina = (conFoco?.nextElementSibling ?? conFoco?.previousElementSibling) as HTMLElement | null | undefined;
    let espera = 0;
    document.querySelectorAll<HTMLElement>('[data-flip]').forEach((n) => {
      if (!n.offsetParent) return;
      n.getAnimations().forEach((a) => a.id === 'viaje' && a.cancel());
      const r = n.getBoundingClientRect();
      if (seVa && n.dataset.flip === id && !sinMover) {
        despedir(n, r);
        espera = ESPERA;
        return;
      }
      lugares.set(n.dataset.flip!, { x: r.left, y: r.top + window.scrollY });
    });
    antes.current = { lugares, espera, foco: en === document.body ? [] : [vecina?.dataset.flip, conFoco?.dataset.flip, id] };
  }, []);

  useLayoutEffect(() => {
    const previo = antes.current;
    antes.current = null;
    // Si lo que tenía el foco se fue, el teclado sigue en la de al lado (o en la que volvió) y no desde el principio de la página.
    if (document.activeElement === document.body) previo?.foco.some((id) => id && enfocar(id));
    if (!previo || quieto()) return;
    const tiempos = { duration: 300, delay: previo.espera, easing: ENTRA, fill: 'backwards', id: 'viaje' } as const;
    document.querySelectorAll<HTMLElement>('[data-flip]').forEach((n) => {
      if (!n.offsetParent) return;
      const a = previo.lugares.get(n.dataset.flip!);
      if (!a) {
        n.animate([{ opacity: 0.01, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], tiempos);
        return;
      }
      const r = n.getBoundingClientRect();
      const dx = a.x - r.left;
      const dy = a.y - (r.top + window.scrollY);
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
      n.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 5 }, { transform: 'none', zIndex: 5 }], tiempos);
    });
  }, [cambia]);

  return medir;
}

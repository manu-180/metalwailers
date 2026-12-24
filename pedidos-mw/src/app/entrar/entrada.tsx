'use client';

import { ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useOffline } from 'next/offline';
import { useEffect, useRef, useState } from 'react';
import { quieto } from '@/components/viaje';
import { entrar } from '../acciones';

type Estado = 'nada' | 'yendo' | 'mal' | 'espera' | 'corte';

const DICE: Record<Estado, string> = {
  nada: '',
  yendo: 'Entrando',
  mal: 'Esa clave no es',
  espera: 'Probaste muchas veces. Esperá un rato y probá de nuevo.',
  corte: 'No se pudo entrar. Fijate la conexión y probá de nuevo.',
};

const SACUDE = ['none', 'translateX(-6px)', 'translateX(6px)', 'translateX(-4px)', 'translateX(2px)', 'none'];

export function Entrada() {
  const router = useRouter();
  const sinRed = useOffline();
  const [clave, setClave] = useState('');
  const [estado, setEstado] = useState<Estado>('nada');
  const caja = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);

  async function probar(valor: string) {
    if (!valor.trim() || estado === 'yendo') return;
    setEstado('yendo');
    const r = await entrar(valor).catch(() => null);
    if (r?.ok) {
      router.replace('/');
      return;
    }
    setEstado(!r ? 'corte' : r.espera ? 'espera' : 'mal');
    if (r && !r.espera && !quieto()) caja.current?.animate({ transform: SACUDE }, { duration: 240, easing: 'ease-out' });
  }

  // El link que se le pasa a Santi trae la clave después del #: así no viaja al servidor ni queda en logs.
  useEffect(() => {
    const leerLink = () => {
      let delLink = window.location.hash.slice(1);
      if (!delLink) return;
      try {
        delLink = decodeURIComponent(delLink);
      } catch {}
      history.replaceState(null, '', window.location.pathname);
      queueMicrotask(() => {
        setClave(delLink);
        probar(delLink);
      });
    };
    if (window.matchMedia('(pointer: fine)').matches) campo.current?.focus();
    leerLink();
    window.addEventListener('hashchange', leerLink);
    return () => window.removeEventListener('hashchange', leerLink);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mientras entra, la luz corre: la misma pieza dice que algo está pasando.
  useEffect(() => {
    for (const a of caja.current?.getAnimations({ subtree: true }) ?? []) {
      if ((a as CSSAnimation).animationName === 'girar') a.updatePlaybackRate(estado === 'yendo' ? 3.5 : 1);
    }
  }, [estado]);

  return (
    <main className="portal oscuro">
      <picture>
        <source media="(min-aspect-ratio: 1/1)" srcSet="/fondos/portada-apaisada.webp" width={2336} height={1312} />
        <img className="portal-luz" src="/fondos/portada-vertical.webp" alt="Metalwailers" width={848} height={1856} fetchPriority="high" />
      </picture>
      <form
        className="portal-forma"
        onSubmit={(e) => {
          e.preventDefault();
          probar(clave);
        }}
      >
        <h1 className="titulo entra text-[40px] leading-[44px]" style={{ ['--i' as string]: 8 }}>
          Pedidos
        </h1>
        <div className="entra mt-5" style={{ ['--i' as string]: 11 }}>
          <div className="clave" data-mal={estado === 'mal'} ref={caja}>
            <input
              ref={campo}
              placeholder="Clave"
              aria-label="Clave"
              aria-invalid={estado === 'mal'}
              aria-describedby="clave-dice"
              type="password"
              autoComplete="current-password"
              autoCapitalize="none"
              value={clave}
              onChange={(e) => {
                setClave(e.target.value);
                if (estado !== 'yendo') setEstado('nada');
              }}
            />
            <button className="boton boton-oxido" data-chico aria-label="Entrar" disabled={!clave.trim()}>
              <ArrowRight size={20} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        </div>
        <p id="clave-dice" className="clave-dice" role="status">
          {!sinRed ? DICE[estado] : estado === 'yendo' ? 'Sin conexión. Cuando vuelva, entrás' : 'Sin conexión'}
        </p>
      </form>
    </main>
  );
}

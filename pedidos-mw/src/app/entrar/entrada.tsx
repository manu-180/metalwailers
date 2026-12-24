'use client';

import { ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { entrar } from '../acciones';

export function Entrada() {
  const router = useRouter();
  const [clave, setClave] = useState('');
  const [mal, setMal] = useState(false);
  const [yendo, empezar] = useTransition();
  const probado = useRef(false);

  function probar(valor: string) {
    if (!valor.trim()) return;
    setMal(false);
    empezar(async () => {
      const r = await entrar(valor);
      if (r.ok) router.replace('/');
      else setMal(true);
    });
  }

  // El link que se le pasa a Santi trae la clave después del #: así no viaja al servidor ni queda en logs.
  useEffect(() => {
    if (probado.current) return;
    probado.current = true;
    const delLink = decodeURIComponent(window.location.hash.slice(1));
    if (!delLink) return;
    history.replaceState(null, '', window.location.pathname);
    queueMicrotask(() => probar(delLink));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="oscuro grid min-h-dvh place-items-center px-5">
      <form
        className="entra w-full max-w-[380px]"
        onSubmit={(e) => {
          e.preventDefault();
          probar(clave);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Metalwailers" width={92} height={92} className="mx-auto" />
        <h1 className="titulo mt-6 text-center text-[34px] font-semibold leading-none">Pedidos</h1>
        <div className="luz mt-9 bg-cal/[.07] p-2">
          <div className="flex items-center gap-2">
            <input
              className="h-[52px] min-w-0 flex-1 bg-transparent px-4 text-[17px] text-cal placeholder:text-cal-2"
              placeholder="Clave"
              aria-label="Clave"
              aria-invalid={mal}
              type="password"
              autoComplete="current-password"
              autoCapitalize="none"
              value={clave}
              onChange={(e) => {
                setClave(e.target.value);
                setMal(false);
              }}
            />
            <button className="boton boton-oxido h-[52px] w-[52px] !p-0" disabled={yendo || !clave.trim()} aria-label="Entrar">
              <ArrowRight size={20} strokeWidth={2.4} />
            </button>
          </div>
        </div>
        <p className="mt-4 h-5 text-center text-sm text-cal-2" role="status">
          {yendo ? 'Entrando' : mal ? 'Esa clave no es. Probá de nuevo' : ''}
        </p>
      </form>
    </main>
  );
}

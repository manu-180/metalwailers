'use client';

import { useTransition } from 'react';
import { Isotipo } from '@/components/marcas';

// `retry` vuelve a pedir los pedidos; `reset` sólo repinta lo mismo que falló.
export default function Fallo({ retry }: { error: Error; retry: () => void }) {
  const [probando, probar] = useTransition();
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="entra grid justify-items-center">
        <Isotipo alto={44} />
        <h1 className="titulo mt-7 max-w-[340px] text-[28px] leading-[32px]">No se pudieron traer los pedidos</h1>
        <p className="mt-3 text-pizarra">Suele ser la conexión</p>
        <button className="boton boton-oxido mt-7 !px-6" onClick={() => probar(() => retry())}>
          {probando ? 'Probando' : 'Probar de nuevo'}
        </button>
      </div>
    </main>
  );
}

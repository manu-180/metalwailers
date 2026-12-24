'use client';

import { CloudOff, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Cola } from '@/lib/cola';

// Sin `dura`, se queda hasta que la persona decide: es lo que no se guardó.
export type Aviso = { id: number; texto: string; accion?: { texto: string; hacer: () => void }; dura: number | null };

export function AvisoDe({ aviso, conHoja, cerrar }: { aviso: Aviso; conHoja: boolean; cerrar: () => void }) {
  const { texto, accion, dura } = aviso;
  const [frenado, setFrenado] = useState(false);
  const resta = useRef(dura ?? 0);

  // Con alguien por tocarlo no se va. Se mira que el mouse se mueva: si el aviso aparece debajo de uno quieto, sigue su curso.
  useEffect(() => {
    if (dura == null || frenado) return;
    const desde = Date.now();
    const t = setTimeout(cerrar, resta.current);
    return () => {
      clearTimeout(t);
      resta.current -= Date.now() - desde;
    };
  }, [dura, frenado, cerrar]);

  return (
    <div
      className="aviso"
      data-hoja={conHoja}
      data-queda={dura == null}
      data-frenado={frenado}
      style={{ ['--dura' as string]: `${dura}ms` }}
      onPointerMove={() => setFrenado(accion != null)}
      onPointerLeave={() => setFrenado(false)}
      onFocus={() => setFrenado(accion != null)}
      onBlur={() => setFrenado(false)}
    >
      <span className="aviso-texto">{texto}</span>
      <span className="flex flex-none items-center">
        {accion && (
          <button className="aviso-accion" onClick={accion.hacer}>
            {accion.texto}
          </button>
        )}
        {dura == null && (
          <button className="icono-boton" aria-label="Cerrar el aviso" onClick={cerrar}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </span>
    </div>
  );
}

const nada = () => 0;

export function SinConexion({ puesta, cola }: { puesta: boolean; cola: Cola }) {
  const esperan = useSyncExternalStore(cola.escuchar, () => cola.pendientes().length, nada);
  return (
    <div className="sin-red oscuro" role="status">
      {puesta && (
        <>
          <CloudOff size={15} strokeWidth={2} aria-hidden="true" />
          {esperan > 0 ? 'Sin conexión. Se guarda todo cuando vuelva' : 'Sin conexión. Ves lo último que cargó'}
        </>
      )}
    </div>
  );
}

// Un corte que vuelve enseguida no se anuncia.
export function useCorte(sinRed: boolean) {
  const [hace, setHace] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setHace(sinRed), sinRed ? 1000 : 0);
    return () => clearTimeout(t);
  }, [sinRed]);
  return sinRed && hace;
}

'use client';

import { X } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { dejarDeExcluir, excluidos, excluirContacto, type Excluido } from '@/app/acciones';
import type { Cola } from '@/lib/cola';
import { Seccion } from './hoja';

const comoSeLlama = (x: Excluido) => x.nombre || `+${x.chat}`;
const cifras = (t: string) => t.replace(/\D/g, '');
export const esTelefono = (t: string) => cifras(t).length >= 8 && cifras(t).length <= 15;

// Como lo va a guardar el servidor: si no, el número cambia a la vista cuando contesta.
const conPais = (t: string) => (t.trim().startsWith('+') || cifras(t).startsWith('54') ? cifras(t) : `549${cifras(t)}`);

export type Excluidos = ReturnType<typeof useExcluidos>;

// Vive en el panel y no en la hoja: la lista ya está cuando se abre, y un Deshacer de después de cerrarla también la mueve.
export function useExcluidos(cola: Cola, avisar: (texto: string, deshacer?: () => void) => void, noSeGuardo: (reintentar: () => void) => void) {
  const [lista, setLista] = useState<Excluido[]>([]);
  const enPantalla = useRef<Excluido[]>([]);
  const guardada = useRef<Excluido[]>([]);
  const esperan = useRef(0);

  const ver = useCallback((l: Excluido[]) => {
    enPantalla.current = l;
    setLista(l);
  }, []);

  const leer = useCallback(() => {
    excluidos().then(
      (r) => {
        if (!r.ok || esperan.current > 0) return;
        guardada.current = r.lista;
        ver(r.lista);
      },
      () => {},
    );
  }, [ver]);

  function cambiar(siguiente: Excluido[], mandar: () => Promise<{ ok: boolean; lista: Excluido[] }>, reintentar: () => void) {
    ver(siguiente);
    esperan.current++;
    return new Promise<Excluido[] | null>((listo) => {
      // Con otro cambio atrás la respuesta todavía no lo trae: la que se muestra es la última.
      const cerrar = (l: Excluido[] | null) => {
        esperan.current--;
        if (esperan.current === 0) ver(guardada.current);
        listo(l);
      };
      cola.encolar('excluidos', {
        entera: false,
        mandar: async () => {
          const r = await mandar();
          if (r.ok) guardada.current = r.lista;
          return r;
        },
        alGuardar: () => cerrar(guardada.current),
        alFallar: () => {
          cerrar(null);
          noSeGuardo(reintentar);
        },
      });
    });
  }

  function sacar(x: Excluido) {
    cambiar(
      enPantalla.current.filter((y) => y.chat !== x.chat),
      () => dejarDeExcluir(x.chat),
      () => sacar(x),
    );
    avisar(`${comoSeLlama(x)} se vuelve a leer`, () => poner(`+${x.chat}`, x.nombre));
  }

  function poner(telefono: string, nombre: string) {
    const nuevo = { chat: conPais(telefono), nombre: nombre.trim() };
    const eran = enPantalla.current;
    const guardando = cambiar(
      [...eran.filter((y) => y.chat !== nuevo.chat), nuevo],
      () => excluirContacto(telefono, nombre),
      () => poner(telefono, nombre),
    );
    avisar(`${comoSeLlama(nuevo)} no se lee más`, async () => {
      const son = await guardando;
      const quedo = son?.find((x) => !eran.some((y) => y.chat === x.chat));
      if (quedo) sacar(quedo);
      else if (son) avisar('Ya estaba en la lista');
    });
  }

  return { lista, leer, sacar, poner };
}

export function NuncaSeLeen({ lista, sacar, poner }: Excluidos) {
  const [numero, setNumero] = useState('');
  const [nombre, setNombre] = useState('');

  return (
    <Seccion titulo="Contactos que nunca se leen">
      <p className="-mt-1.5 mb-3 text-[14px] leading-[19px] text-pizarra">Familia, amigos o quien no quieras que entre al panel.</p>
      {lista.length > 0 && (
        <ul className="bloque mb-2">
          {lista.map((x) => (
            <li key={x.chat} className="flex min-h-12 items-center gap-3 pl-3.5 not-first:border-t not-first:border-linea">
              {x.nombre && <span className="min-w-0 truncate font-medium">{x.nombre}</span>}
              <span className={`mono flex-1 ${x.nombre ? 'text-pizarra' : ''}`}>+{x.chat}</span>
              <button className="icono-boton text-pizarra" aria-label={`Volver a leer a ${comoSeLlama(x)}`} onClick={() => sacar(x)}>
                <X size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          poner(numero, nombre);
          setNumero('');
          setNombre('');
        }}
      >
        <input className="campo min-w-0 flex-1" type="tel" inputMode="tel" autoComplete="off" placeholder="Número" aria-label="Número que no se lee" value={numero} maxLength={30} onChange={(e) => setNumero(e.target.value)} />
        <input className="campo min-w-0 flex-1" autoComplete="off" placeholder="Nombre" aria-label="Nombre del contacto" value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} />
        <button className="boton" disabled={!esTelefono(numero)}>
          Sumar
        </button>
      </form>
    </Seccion>
  );
}

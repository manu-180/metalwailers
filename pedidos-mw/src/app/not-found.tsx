import type { Metadata } from 'next';
import Link from 'next/link';
import { Isotipo } from '@/components/marcas';

export const metadata: Metadata = { title: 'No encontrado · Metalwailers' };

export default function NoEncontrado() {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="entra grid justify-items-center">
        <Isotipo alto={44} />
        <h1 className="titulo mt-7 text-[28px] leading-[32px]">Acá no hay nada</h1>
        <Link className="boton boton-oxido mt-7 !px-6" href="/">
          Ir a los pedidos
        </Link>
      </div>
    </main>
  );
}

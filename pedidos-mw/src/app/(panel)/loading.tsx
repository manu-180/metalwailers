import { Isotipo } from '@/components/marcas';

function TarjetaVacia({ alto, etapas }: { alto: string; etapas?: boolean }) {
  return (
    <div className={`bloque p-3 lg:p-3.5 ${alto}`}>
      <div className="flex gap-3">
        <div className="esqueleto h-12 w-12 flex-none" />
        <div className="grid flex-1 content-start gap-2 pt-1">
          <div className="esqueleto h-4 w-[62%]" />
          <div className="esqueleto h-3 w-[84%]" />
        </div>
      </div>
      {etapas && <div className="esqueleto mt-4 h-1.5 w-full" />}
    </div>
  );
}

function GrupoVacio({ titulo, cuantas, ...tarjeta }: { titulo: string; cuantas: number; alto: string; etapas?: boolean }) {
  return (
    <div>
      <div className={`esqueleto mb-3 h-5 ${titulo}`} />
      <div className="grid gap-2">
        {Array.from({ length: cuantas }, (_, i) => (
          <TarjetaVacia key={i} {...tarjeta} />
        ))}
      </div>
    </div>
  );
}

export default function Cargando() {
  return (
    <div className="min-h-dvh lg:pl-(--riel)">
      <p className="sr-only" role="status">
        Cargando los pedidos
      </p>
      <div className="riel oscuro">
        <div className="flex h-[30px] items-center gap-[11px] px-3">
          <Isotipo alto={30} />
          <span className="titulo text-[19px] leading-none !tracking-[-0.02em]">Metalwailers</span>
        </div>
      </div>
      <div className="barra oscuro">
        <Isotipo alto={26} />
      </div>
      <div className="mx-auto w-full max-w-[1280px] px-4 pt-4 lg:px-10 lg:pt-8">
        <div className="parte oscuro h-[132px]" />
        <div className="mt-5 grid grid-cols-1 items-start gap-7 max-lg:pt-11 lg:mt-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-8">
          <div className="grid grid-cols-1 gap-7">
            <GrupoVacio titulo="w-32" cuantas={3} alto="h-[150px] lg:h-[82px]" />
            <GrupoVacio titulo="w-24" cuantas={2} alto="h-[172px] lg:h-[142px]" etapas />
          </div>
          <div className="hidden gap-7 lg:grid">
            <GrupoVacio titulo="w-28" cuantas={2} alto="h-[142px]" />
            <GrupoVacio titulo="w-36" cuantas={2} alto="h-[142px]" etapas />
          </div>
        </div>
      </div>
      <div className="pie" />
    </div>
  );
}

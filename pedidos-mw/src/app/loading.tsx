export default function Cargando() {
  return (
    <div className="min-h-dvh lg:pl-(--riel)" aria-busy="true" aria-label="Cargando pedidos">
      <div className="riel oscuro" />
      <div className="barra oscuro" />
      <div className="mx-auto max-w-[1180px] px-4 pt-6 lg:px-10 lg:pt-10">
        <div className="esqueleto h-4 w-40" />
        <div className="esqueleto mt-4 h-16 w-72" />
        <div className="mt-10 grid gap-3 lg:grid-cols-[1.25fr_1fr] lg:gap-10">
          <div className="grid gap-3">
            <div className="esqueleto h-40" />
            <div className="esqueleto h-40" />
            <div className="esqueleto h-40" />
          </div>
          <div className="hidden gap-3 lg:grid">
            <div className="esqueleto h-32" />
            <div className="esqueleto h-32" />
          </div>
        </div>
      </div>
    </div>
  );
}

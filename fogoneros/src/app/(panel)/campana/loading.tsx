export default function Cargando() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8" aria-busy="true" aria-label="Cargando">
      <div className="esqueleto h-10 w-44" />
      <div className="esqueleto mt-6 h-72" />
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="esqueleto h-32" />
        ))}
      </div>
      <div className="esqueleto mt-4 h-72" />
    </div>
  );
}

import type { Panel } from '@/lib/tipos';

const fDia = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long' });
const fFecha = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'short' });
const fFechaLarga = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: 'numeric', month: 'long' });

function etiqueta(inicio: string, porHora: boolean, largo: number) {
  if (porHora) return { corta: `${Number(inicio.slice(11, 13))}`, completa: `${inicio.slice(11, 13)}:00 h` };
  const d = new Date(`${inicio}T12:00:00Z`);
  const corta = largo <= 14 ? fDia.format(d).charAt(0).toUpperCase() : fFecha.format(d).replace('.', '');
  return { corta, completa: fFechaLarga.format(d) };
}

export function Grafico({ serie }: { serie: Panel['serie'] }) {
  const porHora = serie[0]?.inicio.includes('T') ?? false;
  const maximo = Math.max(1, ...serie.map((s) => s.leads));
  const total = serie.reduce((s, d) => s + d.leads, 0);
  // Con muchas barras se rotula una de cada tantas contando desde la última, que siempre lleva el suyo.
  const cada = porHora ? 4 : serie.length <= 8 ? 1 : Math.ceil(serie.length / 6);
  const pocas = serie.length <= 31;

  return (
    <section className="placa rounded-2xl p-4">
      <h2 className="text-3xl font-bold">{porHora ? 'Leads por hora' : 'Leads por día'}</h2>

      {total === 0 ? (
        <p className="mt-4 text-tinta-2">No entraron leads en este período.</p>
      ) : (
        <>
          <div
            aria-hidden="true"
            className={`mt-5 grid h-44 items-end ${serie.length > 45 ? 'gap-px' : 'gap-1'}`}
            style={{ gridTemplateColumns: `repeat(${serie.length}, minmax(0, 1fr))` }}
          >
            {serie.map((s, i) => {
              const { corta } = etiqueta(s.inicio, porHora, serie.length);
              const ultima = i === serie.length - 1;
              return (
                <div key={s.inicio} className="flex h-full min-w-0 flex-col items-center justify-end gap-1">
                  {pocas && s.leads > 0 && <span className="text-sm leading-none tabular-nums">{s.leads}</span>}
                  <div
                    title={pocas ? undefined : `${etiqueta(s.inicio, porHora, serie.length).completa}: ${s.leads}`}
                    className={`w-full rounded-t-[3px] ${ultima ? 'bg-brasa' : s.leads > 0 ? 'bg-acero/70' : 'bg-linea'}`}
                    style={{ height: `${Math.max(s.leads > 0 ? 4 : 2, (s.leads / maximo) * 78)}%` }}
                  />
                  <span className="h-4 text-sm leading-none whitespace-nowrap text-tinta-2">
                    {(serie.length - 1 - i) % cada === 0 ? corta : ''}
                  </span>
                </div>
              );
            })}
          </div>
          <table className="sr-only">
            <caption>{porHora ? 'Leads por hora' : 'Leads por día'}</caption>
            <thead>
              <tr>
                <th scope="col">{porHora ? 'Hora' : 'Día'}</th>
                <th scope="col">Leads</th>
              </tr>
            </thead>
            <tbody>
              {serie.map((s) => (
                <tr key={s.inicio}>
                  <th scope="row">{etiqueta(s.inicio, porHora, serie.length).completa}</th>
                  <td>{s.leads}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

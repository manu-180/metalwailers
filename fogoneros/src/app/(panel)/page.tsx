import type { Metadata } from "next";
import { Grafico } from "@/components/inicio/grafico";
import { InterruptorGeneral } from "@/components/inicio/interruptor-general";
import { ParaClaudia } from "@/components/inicio/para-claudia";
import { BloquePeriodo } from "@/components/inicio/periodo";
import { contra, hoyAR, leerRango } from "@/lib/periodo";
import { leerChats, leerPanel } from "@/lib/queries";

export const metadata: Metadata = {
  title: "Inicio",
  description:
    "Cómo viene el WhatsApp de Fogoneros MW y quién espera respuesta.",
  alternates: { canonical: "/" },
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function Variacion({ ahora, antes }: { ahora: number; antes: number }) {
  if (ahora === antes) return <span className="text-tinta-3">Igual</span>;
  if (antes === 0) return <span className="text-exito">Antes no hubo</span>;
  const pct = Math.round(((ahora - antes) / antes) * 100);
  const sube = pct > 0;
  return (
    <span className={`tabular-nums ${sube ? "text-exito" : "text-peligro"}`}>
      <span aria-hidden="true">{sube ? "↑" : "↓"} </span>
      {sube ? "Subió" : "Bajó"} {Math.abs(pct)}%
      <span className="text-tinta-3">
        {" "}
        · antes {antes.toLocaleString("es-AR")}
      </span>
    </span>
  );
}

export default async function PaginaInicio({ searchParams }: Props) {
  const sp = await searchParams;
  const hoy = hoyAR();
  const rango = leerRango(sp.r, hoy) ?? "hoy";
  const [panel, atencion] = await Promise.all([
    leerPanel(rango),
    leerChats(null, true),
  ]);
  const { actual, anterior } = panel;

  const tarjetas = [
    { titulo: "Leads nuevos", clave: "leads" },
    { titulo: "Charlas", clave: "charlas" },
    { titulo: "De la campaña", clave: "campana" },
    { titulo: "Atendidas por Claudia", clave: "claudia" },
  ] as const;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 md:px-8 md:py-8">
      <h1 className="text-5xl font-bold">Inicio</h1>

      <ParaClaudia inicial={atencion} />

      <InterruptorGeneral />

      <BloquePeriodo rango={rango}>
        <section
          aria-label="Ventas del período"
          className="placa flex flex-wrap items-end justify-between gap-x-6 gap-y-3 rounded-2xl border-exito/30 p-4 md:p-5"
        >
          <div className="flex flex-col gap-1.5">
            <p className="font-semibold text-exito">Ventas</p>
            <p className="font-titulo text-7xl leading-none font-bold tabular-nums">
              {actual.ventas.toLocaleString("es-AR")}
            </p>
            <p className="text-sm">
              <Variacion ahora={actual.ventas} antes={anterior.ventas} />
            </p>
          </div>
          <div className="text-right">
            {actual.ventas === 0 ? (
              <p className="max-w-64 text-tinta-2">
                Cuando cierres una, tocá “Marcar venta” en la charla.
              </p>
            ) : (
              <>
                <p className="font-titulo text-4xl leading-none font-bold tabular-nums">
                  $ {Number(actual.ventas_monto).toLocaleString("es-AR")}
                </p>
                <p className="mt-1.5 text-sm text-tinta-2">
                  de {actual.leads.toLocaleString("es-AR")}{" "}
                  {actual.leads === 1 ? "lead nuevo" : "leads nuevos"}
                </p>
              </>
            )}
          </div>
        </section>

        <section
          aria-label="Números del período"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          {tarjetas.map((t) => (
            <div
              key={t.clave}
              className="placa flex flex-col justify-between gap-3 rounded-2xl p-4"
            >
              <p className="text-tinta-2">{t.titulo}</p>
              <div className="flex flex-col gap-1.5">
                <p className="font-titulo text-6xl leading-none font-bold tabular-nums">
                  {actual[t.clave].toLocaleString("es-AR")}
                </p>
                <p className="text-sm">
                  <Variacion
                    ahora={actual[t.clave]}
                    antes={anterior[t.clave]}
                  />
                </p>
              </div>
            </div>
          ))}
        </section>
        <p className="-mt-1 text-sm text-tinta-3">
          Comparado con {contra(rango, hoy)}.
        </p>

        <Grafico serie={panel.serie} />
      </BloquePeriodo>
    </div>
  );
}

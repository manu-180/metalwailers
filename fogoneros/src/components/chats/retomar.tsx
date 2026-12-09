"use client";

import { useState, type FormEvent } from "react";
import { Boton } from "@/components/ui/boton";
import { Campo, CampoTexto } from "@/components/ui/campo";
import { Dialogo } from "@/components/ui/dialogo";
import { IconoCalendario } from "@/components/ui/iconos";
import { hoyEnArgentina, sumarDias } from "@/lib/bot/dia";
import type { ChatVista } from "@/lib/queries";

const fLargo = new Intl.DateTimeFormat("es-AR", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

export const diaLegible = (dia: string) => fLargo.format(new Date(`${dia}T12:00:00Z`));

const ATAJOS = [
  { nombre: "En una semana", dias: 7 },
  { nombre: "En 15 días", dias: 15 },
  { nombre: "En un mes", dias: 30 },
];

export function BotonRetomar({ agendado, onClick }: { agendado: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={agendado ? "Cambiar el día para retomar" : "Retomar más adelante"}
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3 font-semibold transition-[background-color,color,transform] duration-150 ease-salida active:scale-[0.96] md:px-4 ${
        agendado
          ? "border-brasa-texto/60 bg-brasa-fondo text-brasa-texto"
          : "border-control text-tinta-2 hover:text-tinta"
      }`}
    >
      <IconoCalendario tam={20} />
      <span className="max-md:sr-only">Retomar</span>
    </button>
  );
}

export function BandaRetomar({
  chat,
  onCambiar,
}: {
  chat: Pick<ChatVista, "retomar_el" | "retomar_nota">;
  onCambiar: () => void;
}) {
  if (!chat.retomar_el) return null;
  return (
    <div className="flex items-center gap-3 border-t border-linea/70 py-2.5 pr-3 pl-4">
      <IconoCalendario className="shrink-0 text-brasa-texto" />
      <p className="min-w-0 flex-1 leading-snug">
        <span className="block font-semibold text-brasa-texto">
          El bot le escribe el {diaLegible(chat.retomar_el)}
        </span>
        {chat.retomar_nota && (
          <span className="line-clamp-2 text-base text-tinta-2">{chat.retomar_nota}</span>
        )}
      </p>
      <Boton variante="secundario" onClick={onCambiar} className="shrink-0">
        Cambiar
      </Boton>
    </div>
  );
}

type PropsDialogo = {
  abierto: boolean;
  diaInicial: string | null;
  notaInicial: string | null;
  onCerrar: () => void;
  onGuardar: (dia: string, nota: string | null) => void;
  onQuitar: () => void;
};

export function DialogoRetomar({ abierto, diaInicial, notaInicial, onCerrar, onGuardar, onQuitar }: PropsDialogo) {
  const [dia, setDia] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string>();
  const [previo, setPrevio] = useState(false);
  const manana = sumarDias(hoyEnArgentina(new Date()), 1);
  if (abierto !== previo) {
    setPrevio(abierto);
    if (abierto) {
      setDia(diaInicial ?? "");
      setNota(notaInicial ?? "");
      setError(undefined);
    }
  }

  function alGuardar(e: FormEvent) {
    e.preventDefault();
    if (!dia || dia < manana) {
      setError("Elegí un día a partir de mañana.");
      return;
    }
    onGuardar(dia, nota.trim() || null);
  }

  return (
    <Dialogo abierto={abierto} onCerrar={onCerrar} titulo="Retomar más adelante">
      <form onSubmit={alGuardar} className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {ATAJOS.map((a) => {
              const valor = sumarDias(hoyEnArgentina(new Date()), a.dias);
              const elegido = dia === valor;
              return (
                <button
                  key={a.dias}
                  type="button"
                  aria-pressed={elegido}
                  onClick={() => {
                    setDia(valor);
                    setError(undefined);
                  }}
                  className={`min-h-11 rounded-full border px-4 font-semibold transition-[background-color,color,transform] duration-150 ease-salida active:scale-[0.96] ${
                    elegido ? "border-brasa-texto bg-brasa-fondo text-brasa-texto" : "border-control text-tinta-2 hover:text-tinta"
                  }`}
                >
                  {a.nombre}
                </button>
              );
            })}
          </div>
          <Campo
            etiqueta="Día"
            type="date"
            min={manana}
            value={dia}
            onChange={(e) => {
              setDia(e.target.value);
              setError(undefined);
            }}
            error={error}
            ayuda={dia && dia >= manana ? `El bot le escribe el ${diaLegible(dia)}, entre las 10 y las 20.` : undefined}
          />
        </div>
        <CampoTexto
          etiqueta="Qué le decimos (opcional)"
          value={nota}
          maxLength={500}
          onChange={(e) => setNota(e.target.value)}
          placeholder="Ej: que vuelva a ver el Full 100 después de las fiestas"
        />
        <div className="flex flex-wrap items-center justify-end gap-2">
          {diaInicial && (
            <Boton variante="fantasma" className="mr-auto text-peligro" onClick={onQuitar}>
              No retomar
            </Boton>
          )}
          <Boton variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit">
            <IconoCalendario tam={20} />
            Agendar
          </Boton>
        </div>
      </form>
    </Dialogo>
  );
}

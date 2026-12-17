"use client";

import { useState, type FormEvent } from "react";
import { fechaConHora } from "@/components/formato";
import { Boton } from "@/components/ui/boton";
import { Campo } from "@/components/ui/campo";
import { Dialogo } from "@/components/ui/dialogo";
import { IconoTilde } from "@/components/ui/iconos";
import { hoyEnArgentina } from "@/lib/bot/dia";
import type { ChatVista } from "@/lib/queries";
import { diaLegible } from "./retomar";

const fMiles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const soloDigitos = (texto: string) =>
  texto.replace(/\D/g, "").replace(/^0+/, "").slice(0, 11);
const conPuntos = (digitos: string) =>
  digitos ? fMiles.format(Number(digitos)) : "";

export function BotonVenta({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`boton-vendido inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-full bg-exito pr-4 pl-1.5 font-bold max-[380px]:text-[0.9375rem] whitespace-nowrap text-fondo transition-[transform,filter] duration-150 ease-salida hover:brightness-110 active:scale-[0.96] md:pr-5 ${className}`}
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-fondo/15">
        <IconoTilde tam={20} strokeWidth={2.6} />
      </span>
      <span className="truncate">Marcar como vendido</span>
    </button>
  );
}

type ParaSugerir = Pick<ChatVista, "venta_at" | "venta_sugerida_at" | "venta_sugerida_no_at">;

export function ventaSugerida(chat: ParaSugerir): boolean {
  if (chat.venta_at || !chat.venta_sugerida_at) return false;
  return !chat.venta_sugerida_no_at || chat.venta_sugerida_no_at < chat.venta_sugerida_at;
}

type PropsSugerencia = {
  chat: ParaSugerir & Pick<ChatVista, "venta_sugerida_motivo">;
  onVenta: () => void;
  onTodaviaNo: () => void;
};

// La relectura de la charla cree que se cerró una venta. Cada venta marcada es la señal que
// vuelve a Meta, por eso se pide acá, en el chat, y no en otra pantalla.
export function SugerenciaVenta({ chat, onVenta, onTodaviaNo }: PropsSugerencia) {
  if (!ventaSugerida(chat)) return null;
  return (
    <div
      role="status"
      className="sugerencia-venta mx-3 mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-2xl px-4 py-3 lg:mx-4"
    >
      <p className="flex min-w-0 flex-1 basis-60 items-start gap-3 leading-snug">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-exito text-fondo">
          <IconoTilde tam={20} strokeWidth={2.6} />
        </span>
        <span className="min-w-0">
          <span className="block text-lg font-bold text-exito">¿Se cerró la venta?</span>
          <span className="block text-tinta">
            {chat.venta_sugerida_motivo ?? "Parece que esta charla terminó en compra"}
          </span>
        </span>
      </p>
      <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center">
        <Boton variante="secundario" onClick={onTodaviaNo}>
          Todavía no
        </Boton>
        <BotonVenta onClick={onVenta} className="w-full sm:w-auto" />
      </div>
    </div>
  );
}

type PropsPerdido = {
  chat: Pick<
    ChatVista,
    "etiqueta" | "venta_at" | "perdido_motivo" | "perdido_at"
  >;
  onRecuperar: () => void;
};

// Lo marca el bot cuando la persona dice que no; Claudia lo saca con un toque si se equivocó.
export function TarjetaPerdido({ chat, onRecuperar }: PropsPerdido) {
  if (chat.etiqueta !== "descartado" || chat.venta_at) return null;
  return (
    <div className="tarjeta-perdido flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-linea/70 px-4 py-2.5">
      <p className="flex min-w-0 flex-1 basis-56 items-start gap-3 leading-snug">
        <span
          aria-hidden="true"
          className="mt-[0.45em] size-2.5 shrink-0 rounded-full bg-tinta-2/50 ring-4 ring-tinta-2/10"
        />
        <span className="min-w-0">
          <span className="font-semibold text-tinta-2">Venta perdida</span>
          {chat.perdido_motivo && (
            <span className="block text-tinta">{chat.perdido_motivo}</span>
          )}
          <span className="block text-base text-tinta-2">
            El bot ya no le hace seguimiento.
          </span>
          {chat.perdido_at && (
            <span
              suppressHydrationWarning
              className="block text-base text-tinta-2"
            >
              Lo marcó el bot · {fechaConHora(chat.perdido_at)}
            </span>
          )}
        </span>
      </p>
      <Boton variante="secundario" onClick={onRecuperar}>
        No está perdido
      </Boton>
    </div>
  );
}

type PropsBanda = {
  chat: Pick<ChatVista, "venta_at" | "venta_monto" | "venta_por" | "venta_el">;
  onCorregir: () => void;
};

export function BandaVenta({ chat, onCorregir }: PropsBanda) {
  if (!chat.venta_at) return null;
  const monto = chat.venta_monto ? Number(chat.venta_monto) : null;
  const tarde =
    chat.venta_el && chat.venta_el < hoyEnArgentina(new Date(chat.venta_at))
      ? `Fue el ${diaLegible(chat.venta_el)} · `
      : "";
  return (
    <div className="banda-venta flex items-center gap-3 border-t border-exito/30 px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-exito text-fondo">
        <IconoTilde tam={22} strokeWidth={2.6} />
      </span>
      <p className="min-w-0 flex-1">
        <span className="block font-bold text-exito">Venta concretada</span>
        {monto ? (
          <span className="block font-titulo text-3xl leading-tight font-bold tabular-nums lg:text-4xl">
            $ {fMiles.format(monto)}
          </span>
        ) : (
          <span className="block text-tinta-2">Falta cargar el monto</span>
        )}
        <span suppressHydrationWarning className="block text-base text-tinta-2">
          {tarde}
          {chat.venta_por ? `La anotó ${chat.venta_por} · ` : ""}
          {fechaConHora(chat.venta_at)}
        </span>
      </p>
      <Boton variante="secundario" onClick={onCorregir}>
        {monto ? "Corregir" : "Cargar monto"}
      </Boton>
    </div>
  );
}

type PropsDialogo = {
  abierto: boolean;
  // Con venta ya anotada el diálogo corrige el monto y deja sacarla.
  vendida: boolean;
  montoInicial: number | null;
  diaInicial: string | null;
  onCerrar: () => void;
  onGuardar: (monto: number | null, dia: string) => void;
  onSacar: () => void;
};

export function DialogoVenta({
  abierto,
  vendida,
  montoInicial,
  diaInicial,
  onCerrar,
  onGuardar,
  onSacar,
}: PropsDialogo) {
  const [digitos, setDigitos] = useState("");
  const [dia, setDia] = useState("");
  const [previo, setPrevio] = useState(false);
  const hoy = hoyEnArgentina(new Date());
  if (abierto !== previo) {
    setPrevio(abierto);
    if (abierto) {
      setDigitos(montoInicial ? String(Math.round(montoInicial)) : "");
      setDia(diaInicial ?? hoy);
    }
  }

  function alGuardar(e: FormEvent) {
    e.preventDefault();
    onGuardar(digitos ? Number(digitos) : null, dia && dia <= hoy ? dia : hoy);
  }

  return (
    <Dialogo
      abierto={abierto}
      onCerrar={onCerrar}
      titulo={vendida ? "Corregir la venta" : "¿Se concretó la venta?"}
      descripcion={
        vendida
          ? undefined
          : "Queda anotada en esta charla y le avisamos a Santi por WhatsApp."
      }
    >
      <form onSubmit={alGuardar} className="flex flex-col gap-5">
        <label className="block">
          <span className="mb-1.5 block font-semibold">¿Por cuánto fue?</span>
          <span className="flex items-center gap-2 rounded-xl border border-control bg-fondo/60 px-4 transition-shadow focus-within:border-exito focus-within:shadow-[0_0_0_3px_rgb(255_255_255/0.08)]">
            <span
              aria-hidden="true"
              className="font-titulo text-4xl font-bold text-tinta-3"
            >
              $
            </span>
            <input
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={conPuntos(digitos)}
              onChange={(e) => setDigitos(soloDigitos(e.target.value))}
              placeholder="0"
              style={{ outline: "none" }}
              className="min-h-16 w-full min-w-0 bg-transparent font-titulo text-5xl font-bold tabular-nums outline-none placeholder:text-tinta-3"
            />
          </span>
          <span className="mt-1.5 block text-base text-tinta-2">
            Si todavía no lo sabés, dejalo vacío y lo cargás después.
          </span>
        </label>

        <Campo
          etiqueta="¿Cuándo fue?"
          type="date"
          max={hoy}
          value={dia}
          onChange={(e) => setDia(e.target.value)}
          ayuda={dia && dia < hoy ? "A Santi le llega como venta anotada tarde." : undefined}
        />

        <div className="flex flex-wrap items-center justify-end gap-2">
          {vendida && (
            <Boton
              variante="fantasma"
              className="mr-auto text-peligro"
              onClick={onSacar}
            >
              No fue una venta
            </Boton>
          )}
          <Boton variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-exito px-5 font-bold text-fondo transition-[transform,filter] duration-150 ease-salida hover:brightness-110 active:scale-[0.98]"
          >
            <IconoTilde tam={20} strokeWidth={2.4} />
            {vendida ? "Guardar" : "Anotar venta"}
          </button>
        </div>
      </form>
    </Dialogo>
  );
}

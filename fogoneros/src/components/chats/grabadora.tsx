'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { IconoEnviar, IconoMicrofono, IconoPapelera } from '@/components/ui/iconos';

export const MAX_SEGUNDOS = 180;
const MIN_MS = 600;
const BARRAS = 44;
// WebM/Opus es lo más confiable donde existe; Safari sólo graba mp4.
const FORMATOS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

export type AudioGrabado = { blob: Blob; mime: string; url: string; segundos: number };
type Estado = 'quieto' | 'pidiendo' | 'grabando';

export function puedeGrabar(): boolean {
  return typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
}

export function microfonoBloqueado(error: unknown): boolean {
  const nombre = error instanceof DOMException ? error.name : '';
  return nombre === 'NotAllowedError' || nombre === 'SecurityError';
}

// Si Android le negó el micrófono a Chrome, el cartel de Chrome vuelve a salir en bucle y
// getUserMedia nunca se resuelve bien: el grabador del teléfono no pasa por Chrome y sí anda.
export function audioDeArchivo(archivo: File): AudioGrabado {
  const mime = archivo.type || 'audio/mp4';
  return { blob: archivo, mime, url: URL.createObjectURL(archivo), segundos: 0 };
}

export function mensajeDeMicrofono(error: unknown): string {
  const nombre = error instanceof DOMException ? error.name : '';
  if (nombre === 'NotAllowedError' || nombre === 'SecurityError') return 'El navegador no tiene permiso para el micrófono. Tocá el micrófono de nuevo para grabar con el teléfono.';
  if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError') return 'No encontramos un micrófono.';
  if (nombre === 'NotReadableError') return 'El micrófono lo está usando otra aplicación.';
  return 'No pudimos grabar. Probá de nuevo.';
}

export function useGrabadora(alTerminar: (audio: AudioGrabado) => void, alFallar: (error: unknown) => void) {
  const [estado, setEstado] = useState<Estado>('quieto');
  const [segundos, setSegundos] = useState(0);
  const [onda, setOnda] = useState<number[]>([]);
  const grabador = useRef<MediaRecorder | null>(null);
  const flujo = useRef<MediaStream | null>(null);
  const contexto = useRef<AudioContext | null>(null);
  const trozos = useRef<Blob[]>([]);
  const inicio = useRef(0);
  const descartar = useRef(false);
  const reloj = useRef<number | null>(null);
  const cuadro = useRef<number | null>(null);
  const cancelado = useRef(false);
  const callbacks = useRef({ alTerminar, alFallar });

  useEffect(() => {
    callbacks.current = { alTerminar, alFallar };
  });

  const liberar = useCallback(() => {
    if (reloj.current) window.clearInterval(reloj.current);
    if (cuadro.current) cancelAnimationFrame(cuadro.current);
    reloj.current = null;
    cuadro.current = null;
    flujo.current?.getTracks().forEach((t) => t.stop());
    flujo.current = null;
    void contexto.current?.close().catch(() => undefined);
    contexto.current = null;
  }, []);

  useEffect(
    () => () => {
      cancelado.current = true;
      descartar.current = true;
      if (grabador.current?.state === 'recording') grabador.current.stop();
      liberar();
    },
    [liberar],
  );

  const terminar = useCallback((descartando: boolean) => {
    descartar.current = descartando;
    if (grabador.current?.state === 'recording') grabador.current.stop();
  }, []);

  const empezar = useCallback(async () => {
    if (estado !== 'quieto') return;
    setEstado('pidiendo');
    // Un solo sonido a la vez: lo que se estaba escuchando se calla al grabar.
    document.querySelectorAll('audio').forEach((a) => a.pause());
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (cancelado.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      flujo.current = stream;
      const formato = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
      const rec = new MediaRecorder(stream, formato ? { mimeType: formato } : undefined);
      grabador.current = rec;
      trozos.current = [];
      descartar.current = false;

      rec.ondataavailable = (e) => e.data.size > 0 && trozos.current.push(e.data);
      rec.onstop = () => {
        const duracion = Date.now() - inicio.current;
        const mime = rec.mimeType || formato || 'audio/webm';
        const blob = new Blob(trozos.current, { type: mime });
        liberar();
        grabador.current = null;
        setEstado('quieto');
        setSegundos(0);
        setOnda([]);
        if (descartar.current || cancelado.current || duracion < MIN_MS || blob.size === 0) return;
        callbacks.current.alTerminar({ blob, mime, url: URL.createObjectURL(blob), segundos: Math.round(duracion / 1000) });
      };

      const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        contexto.current = ctx;
        const analizador = ctx.createAnalyser();
        analizador.fftSize = 512;
        ctx.createMediaStreamSource(stream).connect(analizador);
        const datos = new Uint8Array(analizador.fftSize);
        let ultimo = 0;
        const medir = (t: number) => {
          if (t - ultimo > 70) {
            ultimo = t;
            analizador.getByteTimeDomainData(datos);
            let pico = 0;
            for (const v of datos) pico = Math.max(pico, Math.abs(v - 128));
            const nivel = Math.min(1, (pico / 128) * 2.2);
            setOnda((o) => [...o.slice(-(BARRAS - 1)), nivel]);
          }
          cuadro.current = requestAnimationFrame(medir);
        };
        cuadro.current = requestAnimationFrame(medir);
      }

      inicio.current = Date.now();
      rec.start(250);
      setEstado('grabando');
      navigator.vibrate?.(12);
      reloj.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - inicio.current) / 1000);
        setSegundos(s);
        if (s >= MAX_SEGUNDOS) terminar(false);
      }, 250);
    } catch (error) {
      liberar();
      setEstado('quieto');
      callbacks.current.alFallar(error);
    }
  }, [estado, liberar, terminar]);

  return { estado, segundos, onda, empezar, enviar: () => terminar(false), cancelar: () => terminar(true) };
}

export function tiempoCorto(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

type BarraProps = { segundos: number; onda: number[]; onCancelar: () => void; onEnviar: () => void };

// Reemplaza a la caja de texto mientras se graba: papelera a la izquierda, onda en vivo
// en el medio y enviar en el mismo lugar donde estaba el botón de siempre.
export function BarraGrabando({ segundos, onda, onCancelar, onEnviar }: BarraProps) {
  const relleno = Array.from({ length: Math.max(0, BARRAS - onda.length) }, () => 0);
  const restante = MAX_SEGUNDOS - segundos;
  return (
    <div role="group" aria-label="Grabando audio" className="flex items-end gap-2">
      <button
        type="button"
        onClick={onCancelar}
        aria-label="Descartar audio"
        className="grid size-12 shrink-0 place-items-center rounded-xl border border-control text-tinta-2 transition-[color,transform,border-color] duration-150 ease-salida hover:border-peligro hover:text-peligro active:scale-95"
      >
        <IconoPapelera />
      </button>
      <div className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl border border-peligro/60 bg-fondo/60 px-3.5">
        <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-peligro motion-reduce:animate-none" aria-hidden="true" />
        <span role="timer" aria-live="off" className="min-w-10 text-base font-semibold tabular-nums">
          {tiempoCorto(segundos)}
        </span>
        <div className="flex h-8 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden" aria-hidden="true">
          {[...relleno, ...onda].map((n, i) => (
            <span
              key={i}
              style={{ height: `${Math.round(12 + n * 88)}%` }}
              className={`w-[3px] shrink-0 rounded-full transition-[height] duration-100 ${n > 0 ? 'bg-brasa-viva' : 'bg-tinta/20'}`}
            />
          ))}
        </div>
        {restante <= 15 && (
          <span className="shrink-0 text-sm font-semibold text-peligro tabular-nums" aria-live="polite">
            {restante}s
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={onEnviar}
        aria-label="Enviar audio"
        className="grid size-12 shrink-0 place-items-center rounded-xl bg-brasa text-sobre-brasa transition-[background-color,transform] duration-150 ease-salida hover:bg-brasa-viva active:scale-95"
      >
        <IconoEnviar />
      </button>
    </div>
  );
}

export function BotonGrabarConTelefono({ alElegir }: { alElegir: (audio: AudioGrabado) => void }) {
  return (
    <label
      aria-label="Grabar audio con el teléfono"
      className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-xl bg-brasa text-sobre-brasa transition-[background-color,transform] duration-150 ease-salida hover:bg-brasa-viva active:scale-95"
    >
      <IconoMicrofono />
      <input
        type="file"
        accept="audio/*"
        capture
        className="sr-only"
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          e.target.value = '';
          if (archivo) alElegir(audioDeArchivo(archivo));
        }}
      />
    </label>
  );
}

export function BotonMicrofono({ onClick, pidiendo }: { onClick: () => void; pidiendo: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pidiendo}
      aria-label="Grabar audio"
      className="grid size-12 shrink-0 place-items-center rounded-xl bg-brasa text-sobre-brasa transition-[background-color,transform,opacity] duration-150 ease-salida hover:bg-brasa-viva active:scale-95 disabled:opacity-55"
    >
      <IconoMicrofono />
    </button>
  );
}

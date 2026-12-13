'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as EventoPuntero } from 'react';
import { IconoCruz, IconoEnviar, IconoMicrofono, IconoPapelera } from '@/components/ui/iconos';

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

export type FaltaMicrofono = 'sitio' | 'telefono' | 'sin-micro' | 'ocupado' | 'otro';

// Chrome dice "denied" sólo si el bloqueo es del sitio. Si el sitio está permitido y falla igual,
// el que no tiene permiso es Chrome en Android: se arregla en los ajustes del teléfono, no del sitio.
export async function diagnosticarMicrofono(error: unknown): Promise<FaltaMicrofono> {
  const nombre = error instanceof DOMException ? error.name : '';
  if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError') return 'sin-micro';
  if (nombre === 'NotReadableError' || nombre === 'AbortError') return 'ocupado';
  if (nombre !== 'NotAllowedError' && nombre !== 'SecurityError') return 'otro';
  try {
    const estado = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    if (estado?.state === 'denied') return 'sitio';
    if (estado) return 'telefono';
  } catch {
    // Safari viejo no conoce "microphone" en permissions.query.
  }
  return 'sitio';
}

export function mensajeDeMicrofono(falta: FaltaMicrofono): string {
  if (falta === 'sin-micro') return 'No encontramos un micrófono en este equipo.';
  if (falta === 'ocupado') return 'El micrófono lo está usando otra aplicación. Cerrala y probá de nuevo.';
  if (falta === 'otro') return 'No pudimos grabar. Probá de nuevo.';
  return 'Falta el permiso del micrófono.';
}

export function useGrabadora(alTerminar: (audio: AudioGrabado) => void, alFallar: (error: unknown) => void, alQuedarCorto?: () => void) {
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
  const callbacks = useRef({ alTerminar, alFallar, alQuedarCorto });
  const estadoVivo = useRef<Estado>('quieto');

  useEffect(() => {
    callbacks.current = { alTerminar, alFallar, alQuedarCorto };
    estadoVivo.current = estado;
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

  useEffect(() => {
    // Al volver a montarse (navegación entre chats, modo estricto) tiene que poder grabar de nuevo.
    cancelado.current = false;
    return () => {
      cancelado.current = true;
      descartar.current = true;
      if (grabador.current?.state === 'recording') grabador.current.stop();
      liberar();
    };
  }, [liberar]);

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
        setEstado('quieto');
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
        if (descartar.current || cancelado.current) return;
        // Antes se descartaba sin decir nada y parecía que el micrófono no andaba.
        if (duracion < MIN_MS || blob.size === 0) {
          callbacks.current.alQuedarCorto?.();
          return;
        }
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

  return { estado, estadoVivo, segundos, onda, empezar, enviar: () => terminar(false), cancelar: () => terminar(true) };
}

const UMBRAL_MANTENER_MS = 300;
const DESLIZAR_PARA_CANCELAR = 96;

// Como en WhatsApp: mantener apretado graba y al soltar se manda; deslizar a la izquierda lo
// descarta. Un toque corto deja grabando hasta tocar enviar. Android no dispara click en una
// pulsación larga, así que mantener sin esto no hacía nada.
export function useMantenerParaGrabar(grabadora: ReturnType<typeof useGrabadora>) {
  const [manteniendo, setManteniendo] = useState(false);
  const [arrastre, setArrastre] = useState(0);
  const inicio = useRef({ t: 0, x: 0 });
  const soltar = useRef<(() => void) | null>(null);

  useEffect(() => () => soltar.current?.(), []);

  function alApretar(e: EventoPuntero<HTMLButtonElement>) {
    if (e.button !== 0 || grabadora.estadoVivo.current !== 'quieto') return;
    e.preventDefault();
    inicio.current = { t: Date.now(), x: e.clientX };
    setArrastre(0);
    setManteniendo(true);
    void grabadora.empezar();

    const mover = (ev: PointerEvent) => {
      const dx = Math.min(0, ev.clientX - inicio.current.x);
      setArrastre(dx);
      if (dx <= -DESLIZAR_PARA_CANCELAR) {
        limpiar();
        navigator.vibrate?.(20);
        grabadora.cancelar();
      }
    };
    const fin = () => {
      limpiar();
      const largo = Date.now() - inicio.current.t >= UMBRAL_MANTENER_MS;
      // Si todavía está saliendo el permiso del micrófono, queda grabando como con un toque.
      if (largo && grabadora.estadoVivo.current === 'grabando') grabadora.enviar();
    };
    function limpiar() {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', fin);
      soltar.current = null;
      setManteniendo(false);
      setArrastre(0);
    }
    soltar.current = limpiar;
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', fin);
  }

  return { manteniendo, arrastre, alApretar };
}

export function tiempoCorto(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

type BarraProps = { segundos: number; onda: number[]; onCancelar: () => void; onEnviar: () => void; manteniendo?: boolean; arrastre?: number };

// Reemplaza a la caja de texto mientras se graba: papelera a la izquierda, onda en vivo
// en el medio y enviar en el mismo lugar donde estaba el botón de siempre.
export function BarraGrabando({ segundos, onda, onCancelar, onEnviar, manteniendo = false, arrastre = 0 }: BarraProps) {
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
        {manteniendo ? (
          <span
            style={{ transform: `translateX(${arrastre * 0.6}px)`, opacity: Math.max(0.25, 1 + arrastre / 120) }}
            className="flex min-w-0 flex-1 items-center justify-end gap-1 overflow-hidden text-sm font-semibold whitespace-nowrap text-tinta-2"
          >
            <span aria-hidden="true" className="deslizar-flecha">‹</span> Cancelar
          </span>
        ) : (
        <div className="flex h-8 min-w-0 flex-1 items-center justify-end gap-[2px] overflow-hidden" aria-hidden="true">
          {[...relleno, ...onda].map((n, i) => (
            <span
              key={i}
              style={{ height: `${Math.round(12 + n * 88)}%` }}
              className={`w-[3px] shrink-0 rounded-full transition-[height] duration-100 ${n > 0 ? 'bg-brasa-viva' : 'bg-tinta/20'}`}
            />
          ))}
        </div>
        )}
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
        className={`grid size-12 shrink-0 place-items-center rounded-xl bg-brasa text-sobre-brasa transition-[background-color,transform] duration-150 ease-salida hover:bg-brasa-viva active:scale-95 ${manteniendo ? 'scale-110' : ''}`}
      >
        {manteniendo ? <IconoMicrofono /> : <IconoEnviar />}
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

export function BotonMicrofono({
  onClick,
  onPointerDown,
  pidiendo,
}: {
  onClick: () => void;
  onPointerDown: (e: EventoPuntero<HTMLButtonElement>) => void;
  pidiendo: boolean;
}) {
  return (
    <button
      type="button"
      // El click sólo para teclado: con dedo o mouse lo maneja onPointerDown.
      onClick={(e) => e.detail === 0 && onClick()}
      onPointerDown={onPointerDown}
      onContextMenu={(e) => e.preventDefault()}
      disabled={pidiendo}
      aria-label="Grabar audio. Tocá para grabar o mantené apretado."
      className="grid size-12 shrink-0 touch-none place-items-center rounded-xl bg-brasa text-sobre-brasa transition-[background-color,transform,opacity] duration-150 ease-salida select-none [-webkit-touch-callout:none] hover:bg-brasa-viva active:scale-95 disabled:opacity-55"
    >
      <IconoMicrofono />
    </button>
  );
}

const PASOS: Record<'sitio' | 'telefono', string> = {
  sitio: 'Arriba, tocá el ícono que está a la izquierda de app.metalwailers.com y prendé Micrófono. Si no lo ves, entrá a Permisos › Micrófono › Permitir.',
  telefono: 'En el teléfono: Ajustes › Aplicaciones › Chrome › Permisos › Micrófono › Permitir. Después volvé acá.',
};

// Sin permiso no hay forma de grabar desde la página: se dice dónde se prende y, mientras
// tanto, queda el grabador del teléfono. Antes era sólo un aviso que se iba y Santi no sabía qué tocar.
export function AyudaMicrofono({
  falta,
  insiste = false,
  onReintentar,
  onCerrar,
  alElegir,
}: {
  falta: 'sitio' | 'telefono';
  insiste?: boolean;
  onReintentar: () => void;
  onCerrar: () => void;
  alElegir: (audio: AudioGrabado) => void;
}) {
  return (
    <div role="alert" className="bandeja-entrada mb-2 rounded-xl border border-control bg-fondo/80 p-3.5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-brasa-fondo text-brasa-texto" aria-hidden="true">
          <IconoMicrofono />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">{insiste ? 'Chrome sigue bloqueando el micrófono' : 'Falta el permiso del micrófono'}</p>
          <p className="mt-0.5 text-base text-tinta-2">{PASOS[falta]}</p>
        </div>
        <button
          type="button"
          onClick={onCerrar}
          aria-label="Cerrar"
          className="grid size-9 shrink-0 place-items-center rounded-lg text-tinta-2 transition-[color,transform] duration-150 ease-salida hover:text-tinta active:scale-95"
        >
          <IconoCruz />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 pl-11">
        <button
          type="button"
          onClick={onReintentar}
          className="min-h-11 rounded-xl bg-brasa px-4 text-base font-semibold text-sobre-brasa transition-[background-color,transform] duration-150 ease-salida hover:bg-brasa-viva active:scale-[.97]"
        >
          Ya lo prendí
        </button>
        <label className="grid min-h-11 cursor-pointer place-items-center rounded-xl border border-control px-4 text-base font-semibold transition-[border-color,transform] duration-150 ease-salida hover:border-brasa-texto active:scale-[.97]">
          Grabar con el teléfono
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
      </div>
    </div>
  );
}

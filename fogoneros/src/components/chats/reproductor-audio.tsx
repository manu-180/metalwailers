'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const BARRAS = 36;
const VELOCIDADES = [1, 1.5, 2];

// Evolution no manda la onda del audio: se dibuja una estable por mensaje para que no cambie al recargar.
function onda(semilla: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
  return Array.from({ length: BARRAS }, (_, i) => {
    h = Math.imul(h ^ (h >>> 13), 1274126177) + i;
    const base = 0.28 + ((h >>> 0) % 1000) / 1000 * 0.72;
    const envolvente = 0.65 + 0.35 * Math.sin((i / BARRAS) * Math.PI);
    return Math.min(1, base * envolvente + 0.12);
  });
}

function tiempo(s: number) {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

type Props = { src: string; semilla: string; onError: () => void };

export function ReproductorAudio({ src, semilla, onError }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [suena, setSuena] = useState(false);
  const [actual, setActual] = useState(0);
  const [total, setTotal] = useState(0);
  const [veloc, setVeloc] = useState(0);
  const barras = useMemo(() => onda(semilla), [semilla]);
  const avance = total > 0 ? Math.min(1, actual / total) : 0;

  useEffect(() => {
    const a = audio.current;
    return () => a?.pause();
  }, []);

  function alternar() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      // Un solo audio a la vez, como en WhatsApp.
      document.querySelectorAll('audio').forEach((o) => o !== a && o.pause());
      void a.play().catch(() => undefined);
    } else a.pause();
  }

  function buscar(fraccion: number) {
    const a = audio.current;
    if (!a || !(total > 0)) return;
    a.currentTime = Math.max(0, Math.min(1, fraccion)) * total;
    setActual(a.currentTime);
  }

  function alPuntero(e: PointerEvent<HTMLDivElement>) {
    if (e.type === 'pointermove' && e.buttons !== 1) return;
    const r = e.currentTarget.getBoundingClientRect();
    buscar((e.clientX - r.left) / r.width);
  }

  function alTeclado(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') buscar((actual + 5) / total);
    else if (e.key === 'ArrowLeft') buscar((actual - 5) / total);
    else return;
    e.preventDefault();
  }

  function cambiarVelocidad() {
    const siguiente = (veloc + 1) % VELOCIDADES.length;
    setVeloc(siguiente);
    if (audio.current) audio.current.playbackRate = VELOCIDADES[siguiente];
  }

  return (
    <div className="flex w-72 max-w-full items-center gap-3 py-0.5">
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onError={onError}
        onLoadedMetadata={(e) => {
          const a = e.currentTarget;
          if (Number.isFinite(a.duration)) return setTotal(a.duration);
          // Lo que graba MediaRecorder (WebM) no trae la duración: saltar al final obliga al
          // navegador a calcularla y dispara durationchange.
          a.currentTime = 1e101;
          a.addEventListener('timeupdate', () => (a.currentTime = 0), { once: true });
        }}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setTotal(e.currentTarget.duration)}
        onTimeUpdate={(e) => setActual(e.currentTarget.currentTime)}
        onPlay={() => setSuena(true)}
        onPause={() => setSuena(false)}
        onEnded={() => {
          setSuena(false);
          setActual(0);
        }}
      />

      <button
        type="button"
        onClick={alternar}
        aria-label={suena ? 'Pausar audio' : 'Escuchar audio'}
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-brasa text-fondo transition-transform duration-150 ease-out hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tinta"
      >
        {suena ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="6" y="5" width="4.2" height="14" rx="1.2" />
            <rect x="13.8" y="5" width="4.2" height="14" rx="1.2" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="translate-x-px">
            <path d="M8 5.6v12.8a1 1 0 0 0 1.5.86l10.4-6.4a1 1 0 0 0 0-1.72L9.5 4.74A1 1 0 0 0 8 5.6Z" />
          </svg>
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div
          role="slider"
          tabIndex={0}
          aria-label="Posición del audio"
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(actual)}
          aria-valuetext={`${tiempo(actual)} de ${tiempo(total)}`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            alPuntero(e);
          }}
          onPointerMove={alPuntero}
          onKeyDown={alTeclado}
          className="flex h-9 cursor-pointer touch-none items-center gap-[2px] rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tinta"
        >
          {barras.map((alto, i) => {
            const hecha = (i + 0.5) / BARRAS <= avance;
            return (
              <span
                key={i}
                style={{ height: `${Math.round(alto * 100)}%` }}
                className={`w-full min-w-[2px] rounded-full transition-colors duration-150 ${hecha ? 'bg-brasa-viva' : 'bg-tinta/30'}`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-base text-tinta-2 tabular-nums">
          <span>{suena || actual > 0 ? tiempo(actual) : tiempo(total)}</span>
          <button
            type="button"
            onClick={cambiarVelocidad}
            aria-label={`Velocidad ${VELOCIDADES[veloc]}x`}
            className="min-h-7 min-w-11 cursor-pointer rounded-full border border-linea px-2 text-sm font-semibold text-tinta transition-colors duration-150 hover:border-control"
          >
            {VELOCIDADES[veloc]}x
          </button>
        </div>
      </div>
    </div>
  );
}

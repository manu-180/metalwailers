'use client';

import { useState, type MouseEvent } from 'react';
import { horaCorta } from '@/components/formato';
import { IconoDocumento, IconoLapiz, IconoPapelera } from '@/components/ui/iconos';
import type { MensajeVista } from '@/lib/queries';
import { useEnsenar } from './ensenar';
import { ReproductorAudio } from './reproductor-audio';

export type MensajeLocal = MensajeVista & { local?: boolean; fallo?: boolean; reintentado?: boolean; progreso?: number };

type Props = {
  mensaje: MensajeLocal;
  url?: string;
  onRenovar: () => boolean;
  onReintentar: () => void;
  elegido?: boolean;
  onElegir?: () => void;
  onEliminar?: () => void;
};

const COLOR = { cliente: 'bg-cliente', bot: 'bg-bot', humano: 'bg-humano' };
const ETIQUETA = { bot: 'Bot', humano: 'Claudia' };

export function Burbuja({ mensaje: m, url, onRenovar, onReintentar, elegido = false, onElegir, onEliminar }: Props) {
  const { abrir, notasDe } = useEnsenar();
  const propio = m.autor !== 'cliente';
  const respuesta = (m.texto ?? m.transcripcion ?? '').trim();
  const ensenable = m.autor === 'bot' && Boolean(respuesta);
  const cuantas = ensenable ? notasDe(m.id).length : 0;
  const fallo = m.estado === 'error' || m.fallo;
  const borrable = Boolean(onEliminar);
  const tocable = borrable || ensenable;

  function alTocar(e: MouseEvent<HTMLDivElement>) {
    if (!tocable || window.getSelection()?.toString()) return;
    if ((e.target as HTMLElement).closest('audio,video,a,button,[role=slider]')) return;
    if (borrable) onElegir?.();
    else abrir({ mensajeId: m.id, texto: respuesta });
  }

  if (m.borrado_at) {
    return (
      <div className={`flex flex-col ${propio ? 'items-end' : 'items-start'}`}>
        <p className="burbuja-borrada flex max-w-[min(34rem,88%)] items-center gap-1.5 rounded-2xl rounded-br-md border border-linea px-3.5 py-2.5 text-tinta-2 italic">
          <IconoPapelera tam={16} className="shrink-0" />
          Eliminaste este mensaje
        </p>
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${propio ? 'items-end' : 'items-start'}`}>
      <div
        onClick={alTocar}
        className={`max-w-[min(34rem,88%)] rounded-2xl border px-3.5 py-2.5 transition-colors duration-150 ${COLOR[m.autor]} ${
          propio ? 'rounded-br-md' : 'rounded-bl-md'
        } ${tocable ? 'cursor-pointer border-transparent hover:border-control' : 'border-transparent'} ${
          elegido ? 'border-control!' : ''
        } ${fallo ? 'border-peligro!' : ''}`}
      >
        {m.autor !== 'cliente' && (
          <p className={`mb-0.5 text-base font-semibold ${m.autor === 'bot' ? 'text-brasa-texto' : 'text-acero'}`}>
            {ETIQUETA[m.autor]}
          </p>
        )}
        <Contenido mensaje={m} url={url} onRenovar={onRenovar} />
        <p className="mt-1 text-right text-base text-tinta-2" suppressHydrationWarning>
          {propio && m.estado === 'enviando' ? (m.progreso !== undefined && m.progreso < 1 ? `Subiendo ${Math.round(m.progreso * 100)}%` : 'Enviando…') : horaCorta(m.creado)}
        </p>
      </div>

      {fallo && (
        <p role="alert" className="mt-1 flex flex-wrap items-center justify-end gap-x-2 text-base font-semibold text-peligro">
          No se pudo enviar
          {m.autor === 'humano' && !m.reintentado && (
            <button type="button" onClick={onReintentar} className="min-h-11 rounded-lg px-1 underline underline-offset-4">
              Reintentar
            </button>
          )}
        </p>
      )}

      {elegido && onEliminar ? (
        <div className="acciones-mensaje mt-1 flex flex-wrap justify-end gap-1.5">
          {ensenable && (
            <button
              type="button"
              onClick={() => abrir({ mensajeId: m.id, texto: respuesta })}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-linea bg-placa px-3.5 text-base font-semibold text-tinta transition-[transform,border-color] duration-150 hover:border-control active:scale-[.97]"
            >
              <IconoLapiz tam={16} />
              {cuantas > 0 ? (cuantas === 1 ? '1 nota' : `${cuantas} notas`) : 'Enseñar'}
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={onEliminar}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-peligro/50 bg-placa px-3.5 text-base font-semibold text-peligro transition-[transform,border-color] duration-150 hover:border-peligro active:scale-[.97]"
          >
            <IconoPapelera tam={16} />
            Eliminar para todos
          </button>
        </div>
      ) : ensenable && (
        <button
          type="button"
          onClick={() => abrir({ mensajeId: m.id, texto: respuesta })}
          aria-label={cuantas > 0 ? `Enseñarle al bot, esta respuesta tiene ${cuantas === 1 ? '1 nota' : `${cuantas} notas`}` : 'Enseñarle al bot sobre esta respuesta'}
          className="group flex min-h-11 items-center"
        >
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-base font-semibold transition-colors duration-150 ${
              cuantas > 0
                ? 'border-brasa/60 bg-brasa-fondo text-brasa-texto'
                : 'border-linea text-tinta-2 group-hover:border-control group-hover:text-tinta'
            }`}
          >
            <IconoLapiz tam={15} />
            {cuantas > 0 ? (cuantas === 1 ? '1 nota' : `${cuantas} notas`) : 'Enseñar'}
          </span>
        </button>
      )}
    </div>
  );
}

function Contenido({ mensaje: m, url, onRenovar }: { mensaje: MensajeLocal; url?: string; onRenovar: () => boolean }) {
  const texto = m.texto?.trim();
  return (
    <div className="flex flex-col gap-1.5">
      {m.tipo !== 'texto' && (
        <div className="relative">
          <Medio mensaje={m} url={url} onRenovar={onRenovar} />
          {m.progreso !== undefined && m.progreso < 1 && (
            <div
              role="progressbar"
              aria-label="Subiendo"
              aria-valuenow={Math.round(m.progreso * 100)}
              className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-black/45"
            >
              <div className="h-full rounded-full bg-brasa-viva transition-[width] duration-200" style={{ width: `${Math.max(4, m.progreso * 100)}%` }} />
            </div>
          )}
        </div>
      )}
      {texto && <p className="whitespace-pre-wrap">{texto}</p>}
      {m.tipo === 'audio' && m.transcripcion && (
        <p className="border-l-2 border-control pl-2.5 whitespace-pre-wrap text-tinta-2">{m.transcripcion}</p>
      )}
    </div>
  );
}

function Medio({ mensaje: m, url, onRenovar }: { mensaje: MensajeLocal; url?: string; onRenovar: () => boolean }) {
  const [roto, setRoto] = useState(false);

  // La URL firmada dura 15 minutos: si venció se pide otra una vez antes de darla por perdida.
  const alFallar = () => {
    if (!onRenovar()) setRoto(true);
  };

  const nombres = { audio: 'El audio', imagen: 'La foto', video: 'El video', documento: 'El archivo', sticker: 'El sticker' };
  const nombre = nombres[m.tipo as keyof typeof nombres];
  if (!nombre) return <p className="text-tinta-2">Este mensaje no se puede ver acá.</p>;
  if (roto || !url) {
    if (!m.media_path || roto) return <p className="text-tinta-2">{nombre} no se pudo cargar.</p>;
    return <div className="esqueleto h-11 w-56 max-w-full" />;
  }

  if (m.tipo === 'audio') return <ReproductorAudio src={url} semilla={m.id} onError={alFallar} />;
  if (m.tipo === 'video') {
    return <video controls preload="metadata" playsInline src={url} onError={alFallar} className="max-h-80 rounded-lg" />;
  }
  if (m.tipo === 'documento') {
    return (
      <a
        href={url}
        download={m.media_nombre ?? true}
        className="flex min-h-11 items-center gap-2 rounded-lg font-semibold underline underline-offset-4"
      >
        <IconoDocumento className="shrink-0" />
        {m.media_nombre ?? 'Bajar archivo'}
      </a>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={m.tipo === 'sticker' ? 'Abrir sticker' : 'Abrir foto'}>
      {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada de 15 minutos: no sirve pasarla por el optimizador */}
      <img
        src={url}
        alt={m.tipo === 'sticker' ? 'Sticker' : m.autor === 'cliente' ? 'Foto que mandó el cliente' : 'Foto enviada'}
        loading="lazy"
        onError={alFallar}
        className={`rounded-lg ${m.tipo === 'sticker' ? 'size-32 object-contain' : 'max-h-80 object-cover'}`}
      />
    </a>
  );
}

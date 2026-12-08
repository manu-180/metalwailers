'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { IconoCruz, IconoDocumento, IconoMas } from '@/components/ui/iconos';
import { MAX_ADJUNTO_BYTES, MAX_ADJUNTOS, pesoLindo, tipoDeAdjunto, tipoParaSubir, type TipoAdjunto } from '@/lib/adjuntos';

export type Pendiente = { id: string; archivo: File; url: string; tipo: TipoAdjunto };

const LADO_MAXIMO = 2560;
const COMPRIMIR_DESDE = 1_500_000;

// Una foto del teléfono pesa 4-8 MB y WhatsApp la recomprime igual: se achica antes de subir,
// y un HEIC del iPhone se pasa a JPEG para que llegue como foto y no como archivo.
async function prepararImagen(archivo: File): Promise<File> {
  const heic = /image\/hei[cf]/i.test(archivo.type) || /\.hei[cf]$/i.test(archivo.name);
  const comprimible = /^image\/(jpeg|png|webp)$/i.test(archivo.type) && archivo.size > COMPRIMIR_DESDE;
  if (!heic && !comprimible) return archivo;
  try {
    const bitmap = await createImageBitmap(archivo);
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(bitmap.width * escala);
    lienzo.height = Math.round(bitmap.height * escala);
    lienzo.getContext('2d')?.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.86));
    if (!blob || (!heic && blob.size >= archivo.size)) return archivo;
    return new File([blob], archivo.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return archivo;
  }
}

export async function aPendientes(archivos: File[], yaHay: number): Promise<{ nuevos: Pendiente[]; aviso: string | null }> {
  let aviso: string | null = null;
  const lugar = Math.max(0, MAX_ADJUNTOS - yaHay);
  if (archivos.length > lugar) aviso = `Podés mandar hasta ${MAX_ADJUNTOS} archivos por vez.`;
  const nuevos: Pendiente[] = [];
  for (const crudo of archivos.slice(0, lugar)) {
    const archivo = crudo.type.startsWith('image/') || /\.hei[cf]$/i.test(crudo.name) ? await prepararImagen(crudo) : crudo;
    if (archivo.size === 0) continue;
    if (archivo.size > MAX_ADJUNTO_BYTES) {
      aviso = `${archivo.name} pesa ${pesoLindo(archivo.size)}: el máximo es 25 MB.`;
      continue;
    }
    nuevos.push({ id: crypto.randomUUID(), archivo, url: URL.createObjectURL(archivo), tipo: tipoDeAdjunto(archivo.type, archivo.size) });
  }
  return { nuevos, aviso };
}

// XHR y no fetch: fetch todavía no informa el avance de una subida.
export function subirArchivo(url: string, archivo: File, alAvanzar: (fraccion: number) => void): Promise<void> {
  return new Promise((resolver, rechazar) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('content-type', tipoParaSubir(archivo.type));
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => e.lengthComputable && alAvanzar(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolver() : rechazar(new Error(`subida ${xhr.status}`)));
    xhr.onerror = () => rechazar(new Error('red'));
    xhr.send(archivo);
  });
}

function IconoClip({ tam = 22 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.3-8.3a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6" />
    </svg>
  );
}

function IconoGaleria({ tam = 22 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="9.5" r="1.6" />
      <path d="m20.5 15.5-4.6-4.6a1 1 0 0 0-1.4 0L6 19.5" />
    </svg>
  );
}

function IconoCamara({ tam = 22 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2h5.6l1.5 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5Z" />
      <circle cx="12" cy="12.8" r="3.4" />
    </svg>
  );
}

export function IconoPlay({ tam = 18 }: { tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.3-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5Z" />
    </svg>
  );
}

type Opcion = { clave: string; texto: string; icono: ReactNode; accept: string; capture?: boolean; multiple: boolean };

const OPCIONES: Opcion[] = [
  { clave: 'galeria', texto: 'Fotos y videos', icono: <IconoGaleria />, accept: 'image/*,video/*', multiple: true },
  { clave: 'camara', texto: 'Cámara', icono: <IconoCamara />, accept: 'image/*,video/*', capture: true, multiple: false },
  { clave: 'archivo', texto: 'Documento', icono: <IconoDocumento />, accept: '*/*', multiple: true },
];

export function BotonAdjuntar({ alElegir, deshabilitado }: { alElegir: (archivos: File[]) => void; deshabilitado?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    function fuera(e: PointerEvent) {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setAbierto(false);
        boton.current?.focus();
      }
    }
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  return (
    <div ref={caja} className="relative shrink-0">
      <button
        ref={boton}
        type="button"
        aria-label="Adjuntar fotos, videos o archivos"
        aria-expanded={abierto}
        aria-haspopup="menu"
        disabled={deshabilitado}
        onClick={() => setAbierto((a) => !a)}
        className={`grid size-12 place-items-center rounded-xl border text-tinta-2 transition-[color,border-color,background-color,transform] duration-150 ease-salida hover:text-tinta active:scale-95 disabled:opacity-55 ${
          abierto ? 'border-brasa-texto bg-brasa-fondo text-brasa-texto' : 'border-control'
        }`}
      >
        <span className={`transition-transform duration-200 ease-salida ${abierto ? '-rotate-45' : ''}`}>
          <IconoClip />
        </span>
      </button>
      <div
        role="menu"
        aria-label="Qué querés mandar"
        className={`absolute bottom-[calc(100%+0.5rem)] left-0 z-20 w-60 origin-bottom-left rounded-2xl border border-linea bg-placa p-1.5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.55)] transition-[opacity,transform] duration-200 ease-salida motion-reduce:transition-none ${
          abierto ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none translate-y-1.5 scale-95 opacity-0'
        }`}
      >
        {OPCIONES.map((o) => (
          <label
            key={o.clave}
            role="menuitem"
            tabIndex={abierto ? 0 : -1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.click();
              }
            }}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 text-base font-semibold text-tinta transition-colors duration-150 hover:bg-fondo/70 focus-visible:bg-fondo/70"
          >
            <span className="grid size-9 place-items-center rounded-lg bg-fondo/70 text-brasa-texto">{o.icono}</span>
            {o.texto}
            <input
              type="file"
              className="sr-only"
              tabIndex={-1}
              accept={o.accept}
              multiple={o.multiple}
              {...(o.capture ? { capture: 'environment' as const } : {})}
              onChange={(e) => {
                const elegidos = Array.from(e.target.files ?? []);
                e.target.value = '';
                setAbierto(false);
                if (elegidos.length) alElegir(elegidos);
              }}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function Bandeja({
  pendientes,
  onSacar,
  onSumar,
}: {
  pendientes: Pendiente[];
  onSacar: (id: string) => void;
  onSumar: (archivos: File[]) => void;
}) {
  return (
    <div className="bandeja-entrada mb-2 rounded-2xl border border-linea bg-fondo/50 p-2">
      <ul className="flex gap-2 overflow-x-auto [scrollbar-width:none]" aria-label="Para mandar">
        {pendientes.map((p) => (
          <li key={p.id} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-placa">
            {p.tipo === 'imagen' ? (
              // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:)
              <img src={p.url} alt={p.archivo.name} className="size-full object-cover" />
            ) : p.archivo.type.startsWith('video/') ? (
              <>
                <video src={p.url} muted playsInline preload="metadata" className="size-full object-cover" />
                <span className="absolute inset-0 grid place-items-center">
                  <span className="grid size-8 place-items-center rounded-full bg-black/55 pl-0.5 text-white">
                    <IconoPlay tam={14} />
                  </span>
                </span>
              </>
            ) : (
              <div className="flex size-full flex-col justify-between p-2">
                <IconoDocumento tam={20} className="text-brasa-texto" />
                <span className="flex flex-col">
                  <span className="truncate text-xs font-semibold text-tinta">{p.archivo.name}</span>
                  <span className="text-[11px] text-tinta-2 tabular-nums">{pesoLindo(p.archivo.size)}</span>
                </span>
              </div>
            )}
            {p.tipo !== 'documento' && (
              <span className="absolute bottom-1 left-1 rounded-md bg-black/55 px-1 text-[11px] font-semibold text-white tabular-nums">
                {pesoLindo(p.archivo.size)}
              </span>
            )}
            <button
              type="button"
              onClick={() => onSacar(p.id)}
              aria-label={`Sacar ${p.archivo.name}`}
              className="absolute top-0 right-0 flex size-9 items-start justify-end p-1"
            >
              <span className="grid size-6 place-items-center rounded-full bg-black/65 text-white transition-transform duration-150 active:scale-90">
                <IconoCruz tam={14} />
              </span>
            </button>
          </li>
        ))}
        {pendientes.length < MAX_ADJUNTOS && (
          <li className="shrink-0">
            <label
              aria-label="Sumar más archivos"
              className="grid size-20 cursor-pointer place-items-center rounded-xl border border-dashed border-control text-tinta-2 transition-colors duration-150 hover:border-brasa-texto hover:text-brasa-texto"
            >
              <IconoMas />
              <input
                type="file"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const elegidos = Array.from(e.target.files ?? []);
                  e.target.value = '';
                  if (elegidos.length) onSumar(elegidos);
                }}
              />
            </label>
          </li>
        )}
      </ul>
    </div>
  );
}

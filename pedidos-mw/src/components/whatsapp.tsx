'use client';

import { Check, Copy, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { conectarWhatsApp, whatsapp } from '@/app/acciones';
import type { EstadoWa } from '@/lib/whatsapp';
import { esTelefono, NuncaSeLeen, type Excluidos } from './excluidos';
import { Hoja } from './hoja';
import { LogoWhatsApp } from './marcas';
import { usePanel } from './panel';

type Modo = 'qr' | 'codigo';
type Wa = { estado: EstadoWa; numero: string | null };

const MODOS: { id: Modo; nombre: string }[] = [
  { id: 'qr', nombre: 'Escanear el código' },
  { id: 'codigo', nombre: 'Desde este celular' },
];

const TITULO = (
  <span className="flex items-center gap-2.5">
    <span className="text-wa">
      <LogoWhatsApp size={24} />
    </span>
    WhatsApp
  </span>
);

export function ConectarWhatsApp({ cerrar, inicial, alCambiar, desconectar, excluidos }: { cerrar: () => void; inicial: Wa | null; alCambiar: (v: Wa) => void; desconectar: () => void; excluidos: Excluidos }) {
  const { avisar } = usePanel();
  const yaSeSabe = inicial?.estado === 'conectado' || inicial?.estado === 'sin_configurar';
  const [estado, setEstado] = useState<EstadoWa | 'cargando' | 'error'>(inicial && yaSeSabe ? inicial.estado : 'cargando');
  const [numero, setNumero] = useState(inicial?.numero ?? null);
  const [qr, setQr] = useState<string | null>(null);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [modo, setModo] = useState<Modo>(() => (window.matchMedia('(pointer: coarse)').matches ? 'codigo' : 'qr'));
  const [telefono, setTelefono] = useState('');
  const [pidiendo, setPidiendo] = useState(false);
  const [mal, setMal] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [caida] = useState(inicial?.estado === 'caida');
  const [pedirQr] = useState(!yaSeSabe);
  const vivo = useRef(true);
  const contar = useRef(alCambiar);
  useEffect(() => {
    contar.current = alCambiar;
  }, [alCambiar]);

  const recibir = useCallback((r: Awaited<ReturnType<typeof whatsapp>>) => {
    if (!vivo.current) return;
    if (!r.ok) {
      setEstado((e) => (e === 'cargando' ? 'error' : e));
      return;
    }
    setEstado(r.estado);
    setNumero(r.numero);
    if (r.qr) setQr(r.qr);
    if (r.codigo) setCodigo(r.codigo);
    contar.current({ estado: r.estado, numero: r.numero });
  }, []);

  const fallar = useCallback(() => {
    if (vivo.current) setEstado((e) => (e === 'cargando' ? 'error' : e));
  }, []);

  useEffect(() => {
    vivo.current = true;
    if (pedirQr) conectarWhatsApp().then(recibir, fallar);
    return () => {
      vivo.current = false;
    };
  }, [pedirQr, recibir, fallar]);

  // El QR vence cada pocos segundos y nada avisa cuando el teléfono terminó de vincular:
  // mientras la hoja está abierta y sin conectar se vuelve a preguntar.
  useEffect(() => {
    if (estado !== 'conectando') return;
    const cada = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      (modo === 'qr' ? conectarWhatsApp() : whatsapp()).then((r) => {
        if (r.ok && modo === 'codigo' && r.estado !== 'conectado') return;
        recibir(r);
      }, fallar);
    }, 5000);
    return () => clearInterval(cada);
  }, [estado, modo, recibir, fallar]);

  async function pedirCodigo() {
    if (pidiendo) return;
    setPidiendo(true);
    setMal(false);
    const r = await conectarWhatsApp(telefono).catch(() => null);
    if (!vivo.current) return;
    setPidiendo(false);
    if (!r?.ok || (r.estado === 'conectando' && !r.codigo)) setMal(true);
    else recibir(r);
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => vivo.current && setCopiado(false), 1800);
    } catch {
      avisar('No se pudo copiar. Escribilo a mano');
    }
  }

  if (estado === 'conectado') {
    return (
      <Hoja titulo={TITULO} cerrar={cerrar} corta>
        <p className="mt-5 flex items-center gap-2.5 font-semibold">
          <span className="wa-punto" data-e="conectado" />
          Conectado
          {numero && <span className="mono ml-auto font-normal text-pizarra">{numero}</span>}
        </p>
        <p className="mt-2 text-[14px] leading-[19px] text-pizarra">Sólo escucha: desde acá nunca se manda un mensaje. Lo que no es trabajo no se guarda.</p>
        <NuncaSeLeen {...excluidos} />
        <button className="boton boton-texto mx-auto mt-4 -mb-3 flex" onClick={desconectar}>
          Desconectar
        </button>
      </Hoja>
    );
  }

  if (estado === 'sin_configurar' || estado === 'error') {
    return (
      <Hoja titulo={TITULO} cerrar={cerrar} corta>
        <p className="titulo mt-6 text-[20px] leading-[25px]">{estado === 'error' ? 'No pudimos hablar con WhatsApp' : 'WhatsApp todavía no está habilitado en este panel'}</p>
        {estado === 'error' && (
          <button
            className="boton mt-5 w-full"
            onClick={() => {
              setEstado('cargando');
              conectarWhatsApp().then(recibir, fallar);
            }}
          >
            Probar de nuevo
          </button>
        )}
      </Hoja>
    );
  }

  return (
    <Hoja titulo={TITULO} cerrar={cerrar} corta>
      {caida && (
        <p className="mt-5 flex items-start gap-2.5 font-semibold text-oxido">
          <TriangleAlert className="mt-px flex-none" size={19} strokeWidth={2} aria-hidden="true" />
          Se cortó la conexión. Hasta que lo vuelvas a conectar no entra ningún pedido por WhatsApp
        </p>
      )}
      <div className="segmento mt-5 mb-5" role="group" aria-label="Cómo conectar" style={{ ['--n' as string]: MODOS.length, ['--en' as string]: MODOS.findIndex((m) => m.id === modo) }}>
        {MODOS.map((m) => (
          <button key={m.id} type="button" className="segmento-opcion" aria-pressed={modo === m.id} onClick={() => setModo(m.id)}>
            {m.nombre}
          </button>
        ))}
      </div>

      {modo === 'qr' ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- el QR llega como data URL y cambia cada pocos segundos */}
          <div className="qr">{qr ? <img src={qr} alt="Código QR para vincular WhatsApp" width={300} height={300} /> : <div className="esqueleto h-full w-full" />}</div>
          <p className="mx-auto mt-4 max-w-[320px] text-center text-[14px] leading-[20px] text-pizarra">
            En WhatsApp: <b className="font-semibold text-tinta">Dispositivos vinculados</b>, <b className="font-semibold text-tinta">Vincular un dispositivo</b> y apuntá al código.
          </p>
        </>
      ) : codigo ? (
        <div className="aparece">
          <div className="codigo" role="img" aria-label={`Código ${codigo}`}>
            {codigo
              .replace(/[^A-Za-z0-9]/g, '')
              .split('')
              .map((l, i) => (
                <span key={i} style={{ ['--i' as string]: i }}>
                  {l}
                </span>
              ))}
          </div>
          <button
            className="boton mx-auto mt-4 flex"
            onClick={() => copiar(codigo.replace(/[^A-Za-z0-9]/g, ''))}
          >
            {copiado ? <Check size={17} strokeWidth={2.4} aria-hidden="true" /> : <Copy size={17} strokeWidth={2} aria-hidden="true" />}
            {copiado ? 'Copiado' : 'Copiar código'}
          </button>
          <p className="mx-auto mt-4 max-w-[330px] text-center text-[14px] leading-[20px] text-pizarra">
            En WhatsApp: <b className="font-semibold text-tinta">Dispositivos vinculados</b>, <b className="font-semibold text-tinta">Vincular un dispositivo</b>, <b className="font-semibold text-tinta">Vincular con el número de teléfono</b> y pegá el código.
          </p>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            pedirCodigo();
          }}
        >
          <label className="apoyo" htmlFor="wa-numero">
            Tu número de WhatsApp
          </label>
          <input
            id="wa-numero"
            className="campo"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="11 2345-6789"
            value={telefono}
            maxLength={30}
            aria-invalid={mal}
            onChange={(e) => {
              setTelefono(e.target.value);
              setMal(false);
            }}
          />
          {mal && (
            <p className="mt-2 text-[14px] font-medium text-oxido" role="alert">
              No salió el código. Revisá el número y probá de nuevo
            </p>
          )}
          <button className="boton boton-oxido mt-4 w-full" disabled={!esTelefono(telefono) || pidiendo}>
            {pidiendo ? 'Pidiendo el código' : 'Pedir el código'}
          </button>
        </form>
      )}
    </Hoja>
  );
}

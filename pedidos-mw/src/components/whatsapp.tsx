'use client';

import { Check, Copy, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { conectarWhatsApp, dejarDeExcluir, desconectarWhatsApp, excluidos, excluirContacto, whatsapp, type Excluido } from '@/app/acciones';
import type { EstadoWa } from '@/lib/whatsapp';
import { Hoja } from './hoja';
import { LogoWhatsApp } from './marcas';

type Modo = 'qr' | 'codigo';

export function ConectarWhatsApp({ cerrar, inicial, alCambiar }: { cerrar: () => void; inicial: { estado: EstadoWa; numero: string | null } | null; alCambiar: (v: { estado: EstadoWa; numero: string | null }) => void }) {
  const [estado, setEstado] = useState<EstadoWa | 'cargando' | 'error'>(inicial?.estado === 'conectado' || inicial?.estado === 'sin_configurar' ? inicial.estado : 'cargando');
  const [numero, setNumero] = useState(inicial?.numero ?? null);
  const [qr, setQr] = useState<string | null>(null);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [modo, setModo] = useState<Modo>(() => (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches ? 'codigo' : 'qr'));
  const [telefono, setTelefono] = useState('');
  const [pidiendo, setPidiendo] = useState(false);
  const [mal, setMal] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [saliendo, setSaliendo] = useState<'no' | 'duda' | 'si'>('no');
  const [caida] = useState(inicial?.estado === 'caida');
  const [lista, setLista] = useState<Excluido[]>([]);
  const [nuevoNumero, setNuevoNumero] = useState('');
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [malExcluido, setMalExcluido] = useState(false);
  const [sacado, setSacado] = useState<Excluido | null>(null);
  const vivo = useRef(true);
  const avisar = useRef(alCambiar);
  useEffect(() => {
    avisar.current = alCambiar;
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
    avisar.current({ estado: r.estado, numero: r.numero });
  }, []);

  useEffect(() => {
    vivo.current = true;
    if (inicial?.estado !== 'conectado' && inicial?.estado !== 'sin_configurar') conectarWhatsApp().then(recibir);
    return () => {
      vivo.current = false;
    };
  }, [inicial?.estado, recibir]);

  // El QR vence cada pocos segundos y nada avisa cuando el teléfono terminó de vincular:
  // mientras la hoja está abierta y sin conectar se vuelve a preguntar.
  useEffect(() => {
    if (estado !== 'conectando') return;
    const cada = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      (modo === 'qr' ? conectarWhatsApp() : whatsapp()).then((r) => {
        if (r.ok && modo === 'codigo' && r.estado !== 'conectado') return;
        recibir(r);
      });
    }, 5000);
    return () => clearInterval(cada);
  }, [estado, modo, recibir]);

  useEffect(() => {
    if (estado === 'conectado') excluidos().then((r) => vivo.current && r.ok && setLista(r.lista));
  }, [estado]);

  async function excluir() {
    const r = await excluirContacto(nuevoNumero, nuevoNombre);
    if (!vivo.current) return;
    if (!r.ok) return setMalExcluido(true);
    setMalExcluido(false);
    setNuevoNumero('');
    setNuevoNombre('');
    setLista(r.lista);
  }

  async function quitarExcluido(x: Excluido) {
    const antes = lista;
    setLista((l) => l.filter((y) => y.chat !== x.chat));
    const r = await dejarDeExcluir(x.chat);
    if (!vivo.current) return;
    setLista(r.ok ? r.lista : antes);
    if (r.ok) setSacado(x);
  }

  async function volverAExcluir(x: Excluido) {
    setSacado(null);
    const r = await excluirContacto(`+${x.chat}`, x.nombre ?? '');
    if (vivo.current && r.ok) setLista(r.lista);
  }

  useEffect(() => {
    if (!sacado) return;
    const t = setTimeout(() => setSacado(null), 8000);
    return () => clearTimeout(t);
  }, [sacado]);

  async function pedirCodigo() {
    if (pidiendo) return;
    setPidiendo(true);
    setMal(false);
    const r = await conectarWhatsApp(telefono);
    if (!vivo.current) return;
    setPidiendo(false);
    if (!r.ok || (r.estado === 'conectando' && !r.codigo)) setMal(true);
    else recibir(r);
  }

  async function desconectar() {
    setSaliendo('si');
    const r = await desconectarWhatsApp();
    if (!vivo.current) return;
    setSaliendo('no');
    if (!r.ok) return;
    setQr(null);
    setCodigo(null);
    setEstado('cargando');
    avisar.current({ estado: 'sin_vincular', numero: null });
    conectarWhatsApp().then(recibir);
  }

  const titulo = (
    <span className="flex items-center gap-2.5">
      <span className="text-verde">
        <LogoWhatsApp size={24} />
      </span>
      WhatsApp
    </span>
  );

  if (estado === 'conectado') {
    return (
      <Hoja titulo={titulo} cerrar={cerrar} corta>
        <div className="bloque mt-5 flex items-center gap-3.5 p-4">
          <span className="grid h-11 w-11 flex-none place-items-center rounded-[4px] bg-verde-fondo text-verde">
            <Check size={22} strokeWidth={2.6} />
          </span>
          <div className="min-w-0">
            <p className="text-[17px] font-semibold">Conectado</p>
            {numero && <p className="cifra text-[14px] text-pizarra">{numero}</p>}
          </div>
        </div>
        <p className="mt-3 text-[14px] text-pizarra">Sólo escucha: desde acá nunca se manda un mensaje. Lo que no es trabajo no se guarda.</p>

        <p className="rotulo mt-6 mb-1">Contactos que nunca se leen</p>
        <p className="mb-2 text-[13px] text-pizarra">Familia, amigos o quien no quieras que entre al panel.</p>
        {lista.length > 0 && (
          <ul className="bloque mb-3 divide-y divide-linea">
            {lista.map((x) => (
              <li key={x.chat} className="flex items-center gap-2 px-3 py-1.5">
                <span className="min-w-0 flex-1 truncate">
                  {x.nombre ? `${x.nombre} · ` : ''}
                  <span className="cifra text-pizarra">+{x.chat}</span>
                </span>
                <button className="icono-boton text-pizarra" aria-label={`Volver a leer a ${x.nombre || x.chat}`} onClick={() => quitarExcluido(x)}>
                  <X size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {sacado && (
          <div role="status" className="bloque entra mb-3 flex items-center gap-2 py-0.5 pr-1 pl-3">
            <span className="min-w-0 flex-1 truncate">{sacado.nombre || `+${sacado.chat}`} se vuelve a leer</span>
            <button type="button" className="boton boton-texto" onClick={() => volverAExcluir(sacado)}>
              Deshacer
            </button>
          </div>
        )}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            excluir();
          }}
        >
          <input className="campo min-w-0 flex-1" type="tel" inputMode="tel" placeholder="Número" aria-label="Número a excluir" value={nuevoNumero} maxLength={30} aria-invalid={malExcluido} onChange={(e) => setNuevoNumero(e.target.value)} />
          <input className="campo min-w-0 flex-1" placeholder="Nombre" aria-label="Nombre del contacto" value={nuevoNombre} maxLength={40} onChange={(e) => setNuevoNombre(e.target.value)} />
          <button className="boton" disabled={nuevoNumero.replace(/\D/g, '').length < 8}>
            Sumar
          </button>
        </form>
        {malExcluido && <p className="mt-1.5 text-[13px] font-medium text-oxido">No se pudo sumar. Revisá el número.</p>}
        <div className="mt-5 flex justify-center">
          {saliendo === 'no' ? (
            <button className="boton boton-texto text-pizarra" onClick={() => setSaliendo('duda')}>
              Desconectar
            </button>
          ) : (
            <div className="flex gap-2">
              <button className="boton" onClick={() => setSaliendo('no')} disabled={saliendo === 'si'}>
                Dejarlo conectado
              </button>
              <button className="boton" onClick={desconectar} disabled={saliendo === 'si'}>
                {saliendo === 'si' ? 'Desconectando' : 'Sí, desconectar'}
              </button>
            </div>
          )}
        </div>
      </Hoja>
    );
  }

  if (estado === 'sin_configurar' || estado === 'error') {
    return (
      <Hoja titulo={titulo} cerrar={cerrar} corta>
        <p className="bloque mt-5 p-4 text-[15px]">{estado === 'error' ? 'No pudimos hablar con WhatsApp. Probá de nuevo en un rato.' : 'Todavía no está habilitado en este panel.'}</p>
      </Hoja>
    );
  }

  return (
    <Hoja titulo={titulo} cerrar={cerrar} corta>
      {caida && <p className="bloque mt-5 p-3.5 text-[14px] font-medium text-oxido">Se cayó la conexión con el WhatsApp. Mientras no se vuelva a vincular no entra ningún pedido.</p>}
      <div className="mt-5 mb-4 flex gap-2" role="radiogroup" aria-label="Cómo conectar">
        <button className="opcion flex-1" role="radio" aria-checked={modo === 'qr'} onClick={() => setModo('qr')}>
          Escanear el código
        </button>
        <button className="opcion flex-1" role="radio" aria-checked={modo === 'codigo'} onClick={() => setModo('codigo')}>
          Desde este celular
        </button>
      </div>

      {modo === 'qr' ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- el QR llega como data URL y cambia cada pocos segundos */}
          <div className="qr">{qr ? <img src={qr} alt="Código QR para vincular WhatsApp" width={300} height={300} /> : <div className="esqueleto h-full w-full" />}</div>
          <p className="mx-auto mt-4 max-w-[320px] text-center text-[14px] text-pizarra">
            En WhatsApp: <b className="font-semibold text-tinta">Dispositivos vinculados</b>, <b className="font-semibold text-tinta">Vincular un dispositivo</b> y apuntá al código.
          </p>
        </>
      ) : codigo ? (
        <div className="entra">
          <div className="codigo" aria-label={`Código ${codigo}`}>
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
            onClick={() => {
              navigator.clipboard?.writeText(codigo.replace(/[^A-Za-z0-9]/g, ''));
              setCopiado(true);
              setTimeout(() => vivo.current && setCopiado(false), 1800);
            }}
          >
            {copiado ? <Check size={16} strokeWidth={2.6} /> : <Copy size={16} />}
            {copiado ? 'Copiado' : 'Copiar código'}
          </button>
          <p className="mx-auto mt-4 max-w-[330px] text-center text-[14px] text-pizarra">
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
          <label className="rotulo mb-2" htmlFor="wa-numero">
            Tu número de WhatsApp
          </label>
          <input id="wa-numero" className="campo" type="tel" inputMode="tel" autoComplete="tel" placeholder="11 2345-6789" value={telefono} maxLength={30} aria-invalid={mal} onChange={(e) => setTelefono(e.target.value)} />
          {mal && <p className="mt-1.5 text-[13px] font-medium text-oxido">No salió el código. Revisá el número y probá de nuevo.</p>}
          <button className="boton boton-oxido mt-3 w-full" disabled={telefono.replace(/\D/g, '').length < 8 || pidiendo}>
            {pidiendo ? 'Pidiendo el código' : 'Pedir el código'}
          </button>
        </form>
      )}
    </Hoja>
  );
}

'use client';

import { Check, Phone, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LLEGO,
  MEDIOS,
  MOTIVOS,
  NOMBRE_ESTADO,
  TOPE_DESCRIPCION,
  TRABAJOS,
  anotarPago,
  cambiarEstado,
  etapasDe,
  fechaCorta,
  linkLlamar,
  linkWhatsApp,
  ordenarTipos,
  plata,
  quitarPago,
  saldo,
  soloDigitos,
  sumarDias,
  tildarEtapa,
  type Estado,
  type Pedido,
} from '@/lib/pedidos';
import { usePanel } from './panel';
import { BotonWhatsApp, Foto, Tramos } from './vistas';

export function Hoja({ titulo, bajada, cerrar, children, pie, corta }: { titulo: ReactNode; bajada?: ReactNode; cerrar: () => void; children: ReactNode; pie?: ReactNode; corta?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.body.style.overflow = antes;
    };
  }, []);
  return (
    <div className="hoja" data-corta={corta} role="dialog" aria-modal="true" ref={ref} tabIndex={-1}>
      <div className="mx-auto mt-2 h-1 w-9 flex-none rounded-full bg-black/15 lg:hidden" />
      <div className="flex flex-none items-start justify-between gap-3 px-5 pb-3 pt-3 lg:pt-5">
        <div className="min-w-0">
          <h2 className="titulo truncate text-[24px] font-semibold leading-tight">{titulo}</h2>
          {bajada}
        </div>
        <button className="icono-boton -mr-2 -mt-1 flex-none" onClick={cerrar} aria-label="Cerrar">
          <X size={20} />
        </button>
      </div>
      <div className="hoja-cuerpo">{children}</div>
      {pie && (
        <div className="flex-none border-t border-linea bg-hueso px-5 pt-3" style={{ paddingBottom: 'calc(14px + env(safe-area-inset-bottom))' }}>
          {pie}
        </div>
      )}
    </div>
  );
}

function Rotulo({ children, derecha }: { children: ReactNode; derecha?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between first:mt-1">
      <span className="rotulo !mb-0">{children}</span>
      {derecha}
    </div>
  );
}

function aNumero(texto: string): number | null {
  const d = soloDigitos(texto);
  return d ? Number(d) : null;
}

function CampoPlata({ valor, alCambiar, placeholder, etiqueta, id }: { valor: string; alCambiar: (v: string) => void; placeholder?: string; etiqueta: string; id?: string }) {
  const n = aNumero(valor);
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-3">$</span>
      <input id={id} className="campo cifra !pl-8" inputMode="numeric" placeholder={placeholder ?? '0'} aria-label={etiqueta} value={n == null ? '' : n.toLocaleString('es-AR')} onChange={(e) => alCambiar(soloDigitos(e.target.value).slice(0, 11))} />
    </div>
  );
}

function Entrega({ valor, alCambiar }: { valor: string | null; alCambiar: (v: string | null) => void }) {
  const { hoy } = usePanel();
  const rapidas = [
    { t: 'Hoy', f: hoy },
    { t: 'Mañana', f: sumarDias(hoy, 1) },
    { t: 'En una semana', f: sumarDias(hoy, 7) },
  ];
  const otra = valor != null && !rapidas.some((r) => r.f === valor);
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="chip" aria-pressed={valor == null} onClick={() => alCambiar(null)}>
        Sin fecha
      </button>
      {rapidas.map((r) => (
        <button type="button" key={r.t} className="chip" aria-pressed={valor === r.f} onClick={() => alCambiar(r.f)}>
          {r.t}
        </button>
      ))}
      <label className="chip relative cursor-pointer" aria-pressed={otra}>
        {otra ? fechaCorta(valor!) : 'Otro día'}
        <input type="date" className="absolute inset-0 cursor-pointer opacity-0" aria-label="Elegir otro día" value={valor ?? ''} min={sumarDias(hoy, -60)} onChange={(e) => alCambiar(e.target.value || null)} />
      </label>
    </div>
  );
}

function Trabajos({ tipos, alCambiar }: { tipos: string[]; alCambiar: (t: string[]) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {TRABAJOS.map((t) => {
        const puesto = tipos.includes(t.id);
        return (
          <button type="button" key={t.id} className="trabajo" aria-pressed={puesto} onClick={() => alCambiar(ordenarTipos(puesto ? tipos.filter((x) => x !== t.id) : [...tipos, t.id]))}>
            <span className="trabajo-tilde">
              <Check size={14} strokeWidth={3.2} />
            </span>
            <span className="foto" data-t="grande">
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura fija de 10 KB */}
              <img src={`/procesos/${t.id}.webp`} alt="" width={160} height={160} loading="lazy" decoding="async" />
            </span>
            {t.nombre}
          </button>
        );
      })}
    </div>
  );
}

function Motivos({ titulo, elegido, alElegir }: { titulo?: string; elegido?: string | null; alElegir: (m: string) => void }) {
  const [otro, setOtro] = useState('');
  return (
    <div className="rounded-[18px] bg-oxido-fondo p-3.5">
      {titulo && <p className="mb-2.5 text-[14px] font-semibold text-oxido">{titulo}</p>}
      <div className="flex flex-wrap gap-2">
        {MOTIVOS.map((m) => (
          <button key={m} className="chip" aria-pressed={elegido === m} onClick={() => alElegir(m)}>
            {m}
          </button>
        ))}
      </div>
      <form
        className="mt-2.5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (otro.trim()) alElegir(otro.trim());
          setOtro('');
        }}
      >
        <input className="campo min-w-0 flex-1" placeholder="Otro motivo" aria-label="Otro motivo" value={otro} onChange={(e) => setOtro(e.target.value)} maxLength={120} />
        <button className="boton" disabled={!otro.trim()}>
          Frenar
        </button>
      </form>
    </div>
  );
}

export function Frenar({ pedido, cerrar }: { pedido: Pedido; cerrar: () => void }) {
  const { aplicar, ahora } = usePanel();
  return (
    <Hoja titulo="Por qué se frena" bajada={<p className="mt-1 truncate text-[14px] text-tinta-2">{pedido.cliente}</p>} cerrar={cerrar} corta>
      <Motivos
        alElegir={(m) => {
          aplicar(cambiarEstado(pedido, 'frenado', ahora(), m), `${pedido.cliente}: frenado, ${m.toLowerCase()}`);
          cerrar();
        }}
      />
    </Hoja>
  );
}

const ELEGIBLES: Estado[] = ['pendiente', 'en_proceso', 'frenado', 'terminado', 'entregado'];

function Comprobantes({ pedido }: { pedido: Pedido }) {
  const { resolverPago } = usePanel();
  if (pedido.pagosPorConfirmar.length === 0) return null;
  return (
    <ul className="mt-3 divide-y divide-linea border-t border-linea">
      {pedido.pagosPorConfirmar.map((x) => (
        <li key={x.id} className="py-2.5">
          <p className="text-[13px] font-semibold text-ambar">Comprobante por confirmar</p>
          <p className="mt-0.5">
            <span className="cifra font-semibold">{plata(x.monto)}</span>
            <span className="text-[13px] text-tinta-3">
              {' '}
              · {fechaCorta(x.fecha)}
              {x.banco ? ` · ${x.banco}` : ''}
            </span>
          </p>
          <div className="mt-2 flex gap-2">
            <button className="boton boton-tinta flex-1" onClick={() => resolverPago(pedido, x.id, true)}>
              Confirmar pago
            </button>
            <button className="boton flex-1" onClick={() => resolverPago(pedido, x.id, false)}>
              No es
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Detalle({ pedido, cerrar }: { pedido: Pedido; cerrar: () => void }) {
  const { aplicar, ahora, id } = usePanel();
  const [frenando, setFrenando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [nuevaEtapa, setNuevaEtapa] = useState('');
  const [monto, setMonto] = useState('');
  const [medio, setMedio] = useState<string>(MEDIOS[0]);
  const [descripcion, setDescripcion] = useState(pedido.descripcion);
  const [precio, setPrecio] = useState(pedido.presupuesto == null ? '' : String(pedido.presupuesto));
  const debe = saldo(pedido);
  const wa = linkWhatsApp(pedido.telefono);
  const { hoy } = usePanel();

  const [visto, setVisto] = useState(pedido);
  if (visto !== pedido) {
    setVisto(pedido);
    if (visto.descripcion !== pedido.descripcion) setDescripcion(pedido.descripcion);
    if (visto.presupuesto !== pedido.presupuesto) setPrecio(pedido.presupuesto == null ? '' : String(pedido.presupuesto));
  }

  function elegirEstado(e: Estado) {
    if (e === 'frenado') {
      setFrenando(true);
      return;
    }
    setFrenando(false);
    if (e !== pedido.estado) aplicar(cambiarEstado(pedido, e, ahora()), `${pedido.cliente}: ${NOMBRE_ESTADO[e].toLowerCase()}`);
  }

  function frenar(motivo: string) {
    const m = motivo.trim();
    if (!m) return;
    aplicar(cambiarEstado(pedido, 'frenado', ahora(), m), `Frenado: ${m}`);
    setFrenando(false);
  }

  function guardarPrecio() {
    const n = aNumero(precio);
    if (n !== pedido.presupuesto) aplicar({ ...pedido, presupuesto: n }, n == null ? 'Precio quitado' : `Precio ${plata(n)}`);
  }

  function cobrar() {
    const n = aNumero(monto) ?? debe;
    if (!n) return;
    aplicar(anotarPago(pedido, { id: id(), monto: n, fecha: hoy, medio }, ahora()), `Pago de ${plata(n)} anotado`);
    setMonto('');
  }

  function sumarEtapa() {
    const nombre = nuevaEtapa.trim();
    if (!nombre) return;
    aplicar({ ...pedido, etapas: [...pedido.etapas, { id: id(), nombre, hecha: false, hechaEl: null }] }, `Etapa ${nombre} agregada`);
    setNuevaEtapa('');
  }

  const marcado = frenando ? 'frenado' : pedido.estado;

  return (
    <Hoja
      titulo={
        <span className="flex items-center gap-3">
          <Foto pedido={pedido} chica />
          <span className="min-w-0 truncate">{pedido.cliente}</span>
        </span>
      }
      cerrar={cerrar}
      bajada={
        <div className="mt-2.5 flex flex-wrap items-center gap-2 empty:hidden">
          {pedido.telefono && <span className="mr-1 basis-full text-[14px] text-tinta-2 lg:basis-auto">{pedido.telefono}</span>}
          {wa && <BotonWhatsApp href={wa} />}
          {pedido.telefono && (
            <a className="boton boton-chico" href={linkLlamar(pedido.telefono)}>
              <Phone size={15} />
              Llamar
            </a>
          )}
        </div>
      }
    >
      {pedido.estado === 'por_confirmar' ? (
        <div className="bloque mt-1 p-4">
          <p className="text-[14px] font-semibold text-ambar">{LLEGO[pedido.origen]}, falta confirmarlo</p>
          <div className="mt-3 flex gap-2">
            <button className="boton boton-tinta flex-1" onClick={() => aplicar(cambiarEstado(pedido, 'pendiente', ahora()), `${pedido.cliente}: confirmado`)}>
              Es un pedido
            </button>
            <button
              className="boton flex-1"
              onClick={() => {
                aplicar({ ...pedido, archivado: true }, 'Descartado');
                cerrar();
              }}
            >
              No es un pedido
            </button>
          </div>
          <Comprobantes pedido={pedido} />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Estado">
            {ELEGIBLES.map((e) => (
              <button key={e} role="radio" className="chip !px-3" aria-checked={marcado === e} onClick={() => elegirEstado(e)}>
                {NOMBRE_ESTADO[e]}
              </button>
            ))}
          </div>
          {(frenando || pedido.estado === 'frenado') && (
            <div className="entra mt-3">
              <Motivos titulo={frenando ? 'Por qué se frena' : `Frenado: ${pedido.motivo}`} elegido={frenando ? null : pedido.motivo} alElegir={frenar} />
            </div>
          )}
        </>
      )}

      <Rotulo>Qué pidió</Rotulo>
      <textarea
        className="campo block resize-none"
        rows={3}
        style={{ fieldSizing: 'content' } as React.CSSProperties}
        placeholder="Medidas, material, cantidad"
        aria-label="Qué pidió"
        value={descripcion}
        maxLength={TOPE_DESCRIPCION}
        onChange={(e) => setDescripcion(e.target.value)}
        onBlur={() => {
          if (descripcion.trim() !== pedido.descripcion) aplicar({ ...pedido, descripcion: descripcion.trim() }, 'Guardado');
        }}
      />

      <Rotulo
        derecha={
          <button className="boton boton-chico boton-fantasma -mr-2" onClick={() => setEditando((v) => !v)}>
            {editando ? 'Listo' : 'Editar'}
          </button>
        }
      >
        Etapas
      </Rotulo>
      {editando ? (
        <div className="bloque entra p-3.5">
          <Trabajos tipos={pedido.tipos} alCambiar={(tipos) => aplicar({ ...pedido, tipos, etapas: etapasDe(tipos, id, pedido.etapas) }, 'Etapas cambiadas')} />
          {pedido.etapas.filter((e) => !TRABAJOS.some((t) => t.nombre === e.nombre)).map((e) => (
            <div key={e.id} className="mt-2 flex items-center justify-between rounded-[12px] bg-hueso py-1 pl-3.5 pr-1">
              <span className="font-medium">{e.nombre}</span>
              <button className="icono-boton" aria-label={`Quitar ${e.nombre}`} onClick={() => aplicar({ ...pedido, etapas: pedido.etapas.filter((x) => x.id !== e.id) }, `Etapa ${e.nombre} quitada`)}>
                <Trash2 size={17} />
              </button>
            </div>
          ))}
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sumarEtapa();
            }}
          >
            <input className="campo min-w-0 flex-1" placeholder="Otra etapa, por ejemplo Embalar" aria-label="Otra etapa" value={nuevaEtapa} onChange={(e) => setNuevaEtapa(e.target.value)} maxLength={50} />
            <button className="boton !px-3.5" disabled={!nuevaEtapa.trim()} aria-label="Agregar etapa">
              <Plus size={18} />
            </button>
          </form>
        </div>
      ) : pedido.etapas.length === 0 ? (
        <button className="boton w-full" onClick={() => setEditando(true)}>
          <Plus size={17} />
          Armar las etapas
        </button>
      ) : (
        <div className="bloque p-1.5">
          {pedido.etapas.length > 1 && (
            <div className="px-3.5 pb-2 pt-3">
              <Tramos pedido={pedido} />
            </div>
          )}
          {pedido.etapas.map((e) => (
            <button key={e.id} className="etapa" role="checkbox" aria-checked={e.hecha} onClick={() => aplicar(tildarEtapa(pedido, e.id, ahora()), e.hecha ? `${e.nombre}: vuelve a faltar` : `${e.nombre}: listo`)}>
              <span className="casilla">
                <Check size={16} strokeWidth={3} color="#fff" />
              </span>
              <span className="etapa-nombre flex-1">{e.nombre}</span>
              {e.hechaEl && <span className="text-[12.5px] text-tinta-3">{fechaCorta(e.hechaEl)}</span>}
            </button>
          ))}
        </div>
      )}

      <Rotulo>Entrega</Rotulo>
      <Entrega valor={pedido.entrega} alCambiar={(entrega) => entrega !== pedido.entrega && aplicar({ ...pedido, entrega }, entrega ? `Entrega ${fechaCorta(entrega)}` : 'Sin fecha de entrega')} />

      <Rotulo>Plata</Rotulo>
      <div className="bloque p-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-[13px] text-tinta-3" htmlFor="precio">
              Precio
            </label>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                guardarPrecio();
              }}
              onBlur={guardarPrecio}
            >
              <CampoPlata id="precio" etiqueta="Precio" valor={precio} alCambiar={setPrecio} placeholder="Sin precio" />
            </form>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] text-tinta-3">Falta cobrar</p>
            <p className={`cifra flex h-12 items-center text-[26px] font-semibold ${debe ? '' : 'text-verde'}`}>{debe == null ? '—' : debe === 0 ? 'Pagado' : plata(debe)}</p>
          </div>
        </div>

        <Comprobantes pedido={pedido} />

        {pedido.pagos.length > 0 && (
          <ul className="mt-3 divide-y divide-linea border-t border-linea">
            {pedido.pagos.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-1.5">
                <span className="cifra font-semibold">{plata(x.monto)}</span>
                <span className="flex-1 text-[13px] text-tinta-3">
                  {x.medio} · {fechaCorta(x.fecha)}
                </span>
                <button className="icono-boton -mr-2 text-tinta-3" aria-label={`Quitar el pago de ${plata(x.monto)}`} onClick={() => aplicar(quitarPago(pedido, x.id, ahora()), 'Pago quitado')}>
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}

        {debe !== 0 && (
          <form
            className="mt-3 border-t border-linea pt-3.5"
            onSubmit={(e) => {
              e.preventDefault();
              cobrar();
            }}
          >
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <CampoPlata etiqueta="Monto que pagó" valor={monto} alCambiar={setMonto} placeholder={debe ? debe.toLocaleString('es-AR') : 'Monto'} />
              </div>
              <button className="boton boton-tinta" disabled={!(aNumero(monto) ?? debe)}>
                Anotar pago
              </button>
            </div>
            <div className="mt-2 flex gap-2" role="radiogroup" aria-label="Cómo pagó">
              {MEDIOS.map((m) => (
                <button type="button" key={m} role="radio" className="chip !min-h-9 !px-3 !text-[13px]" aria-checked={medio === m} onClick={() => setMedio(m)}>
                  {m}
                </button>
              ))}
            </div>
          </form>
        )}
      </div>

      {pedido.historial.length > 0 && (
        <>
          <Rotulo>Lo último</Rotulo>
          <ul className="grid gap-1.5 text-[13.5px] text-tinta-2">
            {pedido.historial
              .slice(-5)
              .reverse()
              .map((m, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{m.que}</span>
                  <span className="flex-none text-tinta-3">{fechaCorta(m.at)}</span>
                </li>
              ))}
          </ul>
        </>
      )}

      {pedido.estado !== 'por_confirmar' && (
        <button
          className="boton boton-fantasma mx-auto mt-7 flex text-tinta-3"
          onClick={() => {
            aplicar({ ...pedido, archivado: true }, 'Pedido borrado');
            cerrar();
          }}
        >
          <Trash2 size={16} />
          Borrar pedido
        </button>
      )}
    </Hoja>
  );
}

export function Nuevo({ cerrar }: { cerrar: () => void }) {
  const { crear, pedidos, ahora, id, hoy } = usePanel();
  const [cliente, setCliente] = useState('');
  const [telefono, setTelefono] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipos, setTipos] = useState<string[]>([]);
  const [entrega, setEntrega] = useState<string | null>(null);
  const [precio, setPrecio] = useState('');
  const [sena, setSena] = useState('');
  const [falta, setFalta] = useState(false);

  const conocidos = [...new Map(pedidos.map((p) => [p.cliente.toLowerCase(), p])).values()];
  const q = cliente.trim().toLowerCase();
  const sugeridos = q.length >= 2 ? conocidos.filter((p) => p.cliente.toLowerCase().includes(q) && p.cliente.toLowerCase() !== q).slice(0, 3) : [];

  function guardar() {
    if (!cliente.trim()) {
      setFalta(true);
      return;
    }
    const t = ahora();
    const pagoInicial = aNumero(sena);
    crear({
      id: id(),
      numero: null,
      cliente: cliente.trim(),
      telefono: telefono.trim(),
      descripcion: descripcion.trim(),
      tipos,
      etapas: etapasDe(tipos, id),
      estado: 'pendiente',
      estadoAntes: null,
      motivo: null,
      presupuesto: aNumero(precio),
      pagos: pagoInicial ? [{ id: id(), monto: pagoInicial, fecha: hoy, medio: 'Transferencia' }] : [],
      pagosPorConfirmar: [],
      entrega,
      origen: 'manual',
      historial: [{ at: t, que: LLEGO.manual }],
      archivado: false,
      creado: t,
    });
    cerrar();
  }

  return (
    <Hoja
      titulo="Nuevo pedido"
      cerrar={cerrar}
      pie={
        <button className="boton boton-tinta h-[52px] w-full text-[16px]" onClick={guardar}>
          Crear pedido
        </button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
      >
        <Rotulo>Cliente</Rotulo>
        <input
          className="campo"
          placeholder="Nombre o empresa"
          aria-label="Cliente"
          aria-invalid={falta && !cliente.trim()}
          autoFocus
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="next"
          value={cliente}
          maxLength={100}
          onChange={(e) => {
            setCliente(e.target.value);
            setFalta(false);
          }}
        />
        {falta && !cliente.trim() && <p className="mt-1.5 text-[13px] font-medium text-oxido">Falta el nombre del cliente</p>}
        {sugeridos.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {sugeridos.map((p) => (
              <button
                type="button"
                key={p.id}
                className="chip"
                onClick={() => {
                  setCliente(p.cliente);
                  setTelefono(p.telefono);
                }}
              >
                {p.cliente}
              </button>
            ))}
          </div>
        )}
        <input className="campo mt-2" placeholder="Teléfono" aria-label="Teléfono" type="tel" inputMode="tel" autoComplete="off" value={telefono} maxLength={30} onChange={(e) => setTelefono(e.target.value)} />

        <Rotulo>Qué pidió</Rotulo>
        <textarea className="campo block resize-none" rows={2} style={{ fieldSizing: 'content' } as React.CSSProperties} placeholder="20 chapas de 3 mm cortadas según plano" aria-label="Qué pidió" value={descripcion} maxLength={TOPE_DESCRIPCION} onChange={(e) => setDescripcion(e.target.value)} />

        <Rotulo>Trabajos</Rotulo>
        <Trabajos tipos={tipos} alCambiar={setTipos} />

        <Rotulo>Entrega</Rotulo>
        <Entrega valor={entrega} alCambiar={setEntrega} />

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div>
            <span className="rotulo">Precio</span>
            <CampoPlata etiqueta="Precio" valor={precio} alCambiar={setPrecio} placeholder="Si ya se pasó" />
          </div>
          <div>
            <span className="rotulo">Seña</span>
            <CampoPlata etiqueta="Seña" valor={sena} alCambiar={setSena} placeholder="Si ya pagó" />
          </div>
        </div>
        <button type="submit" hidden />
      </form>
    </Hoja>
  );
}

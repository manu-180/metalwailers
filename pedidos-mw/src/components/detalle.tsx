'use client';

import { Archive, Check, Phone, Plus, X } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import {
  LLEGO,
  MEDIOS,
  NOMBRE_ESTADO,
  TRABAJOS,
  anotarPago,
  avisoDeEstado,
  cambiarEstado,
  darPaso,
  etapasDe,
  fechaCorta,
  fotoDe,
  linkLlamar,
  linkWhatsApp,
  pagado,
  pasoDe,
  plata,
  quitarPago,
  saldo,
  siguienteEtapa,
  tildar,
  type Estado,
  type Pedido,
} from '@/lib/pedidos';
import { CampoPlata, Entrega, Hoja, Motivos, QuePidio, Seccion, Trabajos, aNumero } from './hoja';
import { Avance, LogoWhatsApp, Marca } from './marcas';
import { usePanel } from './panel';

const ELEGIBLES: Estado[] = ['pendiente', 'en_proceso', 'frenado', 'terminado', 'entregado'];

function Contacto({ telefono }: { telefono: string }) {
  const wa = linkWhatsApp(telefono);
  return (
    <div className="contacto">
      <span className="mono min-w-0 flex-1 truncate">{telefono}</span>
      {wa && (
        <a className="enlace" href={wa} target="_blank" rel="noreferrer">
          <LogoWhatsApp size={18} />
          WhatsApp
        </a>
      )}
      <a className="enlace" href={linkLlamar(telefono)}>
        <Phone size={17} strokeWidth={2} aria-hidden="true" />
        Llamar
      </a>
    </div>
  );
}

function Comprobantes({ pedido }: { pedido: Pedido }) {
  const { resolverPago } = usePanel();
  return pedido.pagosPorConfirmar.map((x) => (
    <section key={x.id} className="bloque mt-5 p-4" aria-label="Comprobante por confirmar">
      <p className="text-[14px] font-semibold text-ambar">Comprobante por confirmar</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className="cifra text-[24px] leading-[30px]">{plata(x.monto)}</span>
        <span className="mono text-pizarra">
          {fechaCorta(x.fecha)}
          {x.banco && ` · ${x.banco}`}
        </span>
      </p>
      <div className="mt-3 flex gap-1">
        <button className="boton flex-1" onClick={() => resolverPago(pedido, x.id, true)}>
          Confirmar pago
        </button>
        <button className="boton boton-texto" onClick={() => resolverPago(pedido, x.id, false)}>
          No es
        </button>
      </div>
    </section>
  ));
}

export function Frenar({ pedido, cerrar }: { pedido: Pedido; cerrar: () => void }) {
  const { aplicar, ahora } = usePanel();
  return (
    <Hoja titulo="Por qué se frena" cerrar={cerrar} corta>
      <p className="mt-5 mb-3 truncate font-semibold">{pedido.cliente}</p>
      <Motivos
        alElegir={(m) => {
          aplicar(cambiarEstado(pedido, 'frenado', ahora(), m), avisoDeEstado('frenado'));
          cerrar();
        }}
      />
    </Hoja>
  );
}

function Etapas({ pedido }: { pedido: Pedido }) {
  const { aplicar, ahora, id } = usePanel();
  const [editando, setEditando] = useState(false);
  const [nueva, setNueva] = useState('');
  const sigue = siguienteEtapa(pedido);
  const propias = pedido.etapas.filter((e) => !TRABAJOS.some((t) => t.nombre === e.nombre));

  function sumar() {
    const nombre = nueva.trim();
    if (!nombre) return;
    aplicar({ ...pedido, etapas: [...pedido.etapas, { id: id(), nombre, hecha: false, hechaEl: null }] }, `Se sumó ${nombre.toLowerCase()}`);
    setNueva('');
  }

  return (
    <Seccion
      titulo="Etapas"
      accion={
        <button className="boton boton-texto -mr-4" aria-expanded={editando} onClick={() => setEditando((v) => !v)}>
          {editando ? 'Cerrar' : 'Editar'}
        </button>
      }
    >
      {editando ? (
        <div className="aparece">
          <Trabajos tipos={pedido.tipos} alCambiar={(tipos) => aplicar({ ...pedido, tipos, etapas: etapasDe(tipos, id, pedido.etapas) }, 'Etapas cambiadas')} />
          {propias.map((e) => (
            <div key={e.id} className="bloque mt-2 flex items-center justify-between pl-3.5">
              <span className="min-w-0 truncate font-medium">{e.nombre}</span>
              <button className="icono-boton text-pizarra" aria-label={`Quitar ${e.nombre}`} onClick={() => aplicar({ ...pedido, etapas: pedido.etapas.filter((x) => x.id !== e.id) }, `Se quitó ${e.nombre.toLowerCase()}`)}>
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          ))}
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sumar();
            }}
          >
            <input className="campo min-w-0 flex-1" placeholder="Otra etapa, como Embalar" aria-label="Otra etapa" autoComplete="off" value={nueva} onChange={(e) => setNueva(e.target.value)} maxLength={50} />
            <button className="boton" disabled={!nueva.trim()}>
              Sumar
            </button>
          </form>
        </div>
      ) : pedido.etapas.length === 0 ? (
        <button className="boton w-full" onClick={() => setEditando(true)}>
          <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
          Armar las etapas
        </button>
      ) : (
        <div className="bloque">
          {pedido.etapas.map((e) => (
            <button
              key={e.id}
              className="etapa"
              role="checkbox"
              aria-checked={e.hecha}
              data-e={e.hecha ? 'hecha' : e.id === sigue?.id ? 'sigue' : 'falta'}
              onClick={() => {
                const r = tildar(pedido, e.id, ahora());
                if (r) aplicar(r.pedido, r.aviso);
              }}
            >
              <span className="casilla">
                <Check size={17} strokeWidth={3} aria-hidden="true" />
              </span>
              <span className="etapa-nombre">{e.nombre}</span>
              {e.hechaEl && <span className="mono text-pizarra">{fechaCorta(e.hechaEl)}</span>}
            </button>
          ))}
        </div>
      )}
    </Seccion>
  );
}

function LoUltimo({ pedido }: { pedido: Pedido }) {
  const [todo, setTodo] = useState(false);
  const movimientos = pedido.historial.slice().reverse();
  return (
    <Seccion
      titulo="Lo último"
      accion={
        movimientos.length > 3 && (
          <button className="boton boton-texto -mr-4" aria-expanded={todo} onClick={() => setTodo((v) => !v)}>
            {todo ? 'Ver menos' : 'Ver todo'}
          </button>
        )
      }
    >
      <ul className="grid gap-2">
        {movimientos.slice(0, todo ? undefined : 3).map((m, i) => (
          <li key={i} className="flex items-baseline justify-between gap-4 text-[15px] leading-[21px]">
            <span className="min-w-0">{m.que}</span>
            <span className="mono flex-none text-pizarra">{fechaCorta(m.at)}</span>
          </li>
        ))}
      </ul>
    </Seccion>
  );
}

export function Detalle({ pedido, cerrar, enPlata }: { pedido: Pedido; cerrar: () => void; enPlata?: boolean }) {
  const { aplicar, ahora, id, hoy } = usePanel();
  const [frenando, setFrenando] = useState(false);
  const [monto, setMonto] = useState('');
  const [medio, setMedio] = useState<string>(MEDIOS[0]);
  const [descripcion, setDescripcion] = useState(pedido.descripcion);
  const [precio, setPrecio] = useState(pedido.presupuesto == null ? '' : String(pedido.presupuesto));
  const laPlata = useRef<HTMLElement>(null);
  const debe = saldo(pedido);
  const total = pedido.presupuesto ?? 0;
  const paso = pasoDe(pedido);
  const llego = pedido.estado === 'por_confirmar';
  const cobra = aNumero(monto) ?? debe;

  const [visto, setVisto] = useState(pedido);
  if (visto !== pedido) {
    setVisto(pedido);
    if (visto.descripcion !== pedido.descripcion) setDescripcion(pedido.descripcion);
    if (visto.presupuesto !== pedido.presupuesto) setPrecio(pedido.presupuesto == null ? '' : String(pedido.presupuesto));
  }

  useLayoutEffect(() => {
    if (enPlata) laPlata.current?.scrollIntoView({ block: 'end', behavior: 'instant' });
  }, [enPlata]);

  function elegirEstado(e: Estado) {
    setFrenando(e === 'frenado');
    if (e !== 'frenado' && e !== pedido.estado) aplicar(cambiarEstado(pedido, e, ahora()), avisoDeEstado(e));
  }

  function guardarPrecio() {
    const n = aNumero(precio);
    if (n !== pedido.presupuesto) aplicar({ ...pedido, presupuesto: n }, n == null ? 'Quedó sin precio' : `Precio: ${plata(n)}`);
  }

  function cobrar() {
    if (!cobra) return;
    aplicar(anotarPago(pedido, { id: id(), monto: cobra, fecha: hoy, medio }, ahora()), `Cobraste ${plata(cobra)}`);
    setMonto('');
  }

  function dar() {
    if (paso?.que === 'cobrar') return cobrar();
    const r = darPaso(pedido, ahora());
    if (r) aplicar(r.pedido, r.aviso);
  }

  function archivar(aviso: string) {
    aplicar({ ...pedido, archivado: true }, aviso);
    cerrar();
  }

  const pie = paso && (
    <>
      <button className="boton boton-oxido min-w-0 flex-1" onClick={dar}>
        {(paso.que === 'etapa' || paso.que === 'listo' || paso.que === 'entregar') && <Check size={19} strokeWidth={2.4} aria-hidden="true" />}
        <span className="truncate">{paso.que === 'cobrar' ? `Cobrar ${plata(cobra ?? 0)}` : paso.texto}</span>
      </button>
      {llego && (
        <button className="boton boton-texto" onClick={() => archivar('No era un pedido')}>
          No es un pedido
        </button>
      )}
    </>
  );

  return (
    <Hoja titulo={pedido.cliente} franja={fotoDe(pedido)?.franja} bajo={pedido.telefono && <Contacto telefono={pedido.telefono} />} cerrar={cerrar} pie={pie}>
      {llego && (
        <p className="mt-5 flex items-center gap-2 font-semibold">
          <Marca estado="por_confirmar" size={12} />
          {LLEGO[pedido.origen]}
          <span className="mono ml-auto font-normal text-pizarra">{fechaCorta(pedido.creado)}</span>
        </p>
      )}

      <Comprobantes pedido={pedido} />

      {!llego && (
        <div className="mt-5">
          <div className="segmento" role="group" aria-label="Estado" style={{ ['--n' as string]: ELEGIBLES.length, ['--en' as string]: ELEGIBLES.indexOf(frenando ? 'frenado' : pedido.estado) }}>
            {ELEGIBLES.map((e) => (
              <button key={e} type="button" className="segmento-estado" aria-pressed={e === (frenando ? 'frenado' : pedido.estado)} onClick={() => elegirEstado(e)}>
                <Marca estado={e} />
                {NOMBRE_ESTADO[e]}
              </button>
            ))}
          </div>
          {(frenando || pedido.estado === 'frenado') && (
            <div className="aparece mt-2">
              <Motivos
                titulo={pedido.estado === 'frenado' ? undefined : 'Por qué se frena'}
                elegido={pedido.motivo}
                alElegir={(m) => {
                  aplicar(cambiarEstado(pedido, 'frenado', ahora(), m), pedido.estado === 'frenado' ? `Frenado: ${m.toLowerCase()}` : avisoDeEstado('frenado'));
                  setFrenando(false);
                }}
              />
            </div>
          )}
        </div>
      )}

      <Seccion titulo="Qué pidió">
        <QuePidio
          valor={descripcion}
          alCambiar={setDescripcion}
          alSalir={() => {
            if (descripcion.trim() !== pedido.descripcion) aplicar({ ...pedido, descripcion: descripcion.trim() }, 'Se guardó lo que pidió');
          }}
        />
      </Seccion>

      <Etapas pedido={pedido} />

      <Seccion titulo="Entrega">
        <Entrega valor={pedido.entrega} alCambiar={(entrega) => entrega !== pedido.entrega && aplicar({ ...pedido, entrega }, entrega ? `Entrega: ${fechaCorta(entrega)}` : 'Sin fecha de entrega')} />
      </Seccion>

      <Seccion titulo="Plata" ref={laPlata}>
        <div className="bloque p-4">
          <div className="grid grid-cols-2 gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                guardarPrecio();
              }}
              onBlur={guardarPrecio}
            >
              <label className="apoyo" htmlFor="precio">
                Precio
              </label>
              <CampoPlata id="precio" valor={precio} alCambiar={setPrecio} placeholder="Sin precio" />
            </form>
            <div>
              <p className="apoyo">Falta cobrar</p>
              <p className={`cifra flex h-12 items-center text-[24px] lg:h-11 ${debe === 0 ? 'gap-2 text-verde' : ''}`}>
                {debe === 0 && <Marca estado="terminado" size={18} />}
                {debe == null ? '—' : debe === 0 ? 'Pagado' : plata(debe)}
              </p>
            </div>
          </div>

          {total > 0 && (
            <div className="mt-4">
              <Avance pago={pagado(pedido)} total={total} />
            </div>
          )}

          {pedido.pagos.length > 0 && (
            <ul className="mt-3 border-t border-linea">
              {pedido.pagos.map((x) => (
                <li key={x.id} className="flex min-h-12 items-center gap-3 border-b border-linea">
                  <span className="cifra text-[17px]">{plata(x.monto)}</span>
                  <span className="min-w-0 flex-1 truncate text-[14px] text-pizarra">
                    {x.medio} <span className="mono ml-1">{fechaCorta(x.fecha)}</span>
                  </span>
                  <button className="icono-boton -mr-3 text-pizarra" aria-label={`Quitar el pago de ${plata(x.monto)}`} onClick={() => aplicar(quitarPago(pedido, x.id, ahora()), `Se quitó el pago de ${plata(x.monto)}`)}>
                    <X size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {debe !== 0 && (
            <form
              className="mt-4 grid gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                cobrar();
              }}
            >
              <label className="apoyo !mb-0" htmlFor="monto">
                Pagó
              </label>
              <div className="flex gap-2">
                <div className="min-w-0 flex-1">
                  <CampoPlata id="monto" valor={monto} alCambiar={setMonto} placeholder={debe ? debe.toLocaleString('es-AR') : '0'} />
                </div>
                {paso?.que !== 'cobrar' && (
                  <button className="boton" disabled={!cobra}>
                    Anotar pago
                  </button>
                )}
              </div>
              <div className="segmento" role="group" aria-label="Cómo pagó" style={{ ['--n' as string]: MEDIOS.length, ['--en' as string]: MEDIOS.indexOf(medio as (typeof MEDIOS)[number]) }}>
                {MEDIOS.map((m) => (
                  <button key={m} type="button" className="segmento-opcion" aria-pressed={medio === m} onClick={() => setMedio(m)}>
                    {m}
                  </button>
                ))}
              </div>
            </form>
          )}
        </div>
      </Seccion>

      {pedido.historial.length > 0 && <LoUltimo pedido={pedido} />}

      {!llego && (
        <button className="boton boton-texto mx-auto mt-6 flex" onClick={() => archivar('Pedido archivado')}>
          <Archive size={17} strokeWidth={2} aria-hidden="true" />
          Archivar pedido
        </button>
      )}
    </Hoja>
  );
}

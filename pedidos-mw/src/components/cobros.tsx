'use client';

import { useMemo, useState } from 'react';
import { fechaCorta, pagado, plata, saldo, type Pedido } from '@/lib/pedidos';
import { Avance, EstadoDe, Marca } from './marcas';
import { usePanel } from './panel';

const ultimoPago = (p: Pedido) => p.pagos.reduce((m, x) => (x.fecha > m ? x.fecha : m), '');

function Grupo({ id, titulo, pedidos, tope, children }: { id: string; titulo: string; pedidos: Pedido[]; tope?: number; children: (p: Pedido) => React.ReactNode }) {
  const [todos, setTodos] = useState(false);
  if (pedidos.length === 0) return null;
  const visibles = todos || !tope || pedidos.length <= tope + 1 ? pedidos : pedidos.slice(0, tope);
  return (
    <section className="min-w-0" aria-labelledby={id}>
      <h2 id={id} className="grupo-titulo">
        {titulo}
        <span className="mono">{pedidos.length}</span>
      </h2>
      <div className="bloque">{visibles.map(children)}</div>
      {visibles.length < pedidos.length && (
        <button className="boton boton-texto mt-1" onClick={() => setTodos(true)}>
          Ver {pedidos.length - visibles.length} más
        </button>
      )}
    </section>
  );
}

function Debe({ pedido, i }: { pedido: Pedido; i: number }) {
  const { abrir, resaltado } = usePanel();
  const pago = pagado(pedido);
  const sinSena = pago === 0 && pedido.estado !== 'terminado' && pedido.estado !== 'entregado';
  return (
    <button className="cobro entra" data-flip={pedido.id} data-resalta={resaltado === pedido.id} style={{ ['--i' as string]: Math.min(i, 8) }} onClick={() => abrir(pedido.id, true)}>
      <span className="cobro-quien">
        <span className="cobro-cliente">{pedido.cliente}</span>
        <EstadoDe estado={pedido.estado} />
      </span>
      <Avance pago={pago} total={pedido.presupuesto ?? 0}>
        {sinSena && <span className="text-[14px] leading-[19px] font-medium text-ambar">Sin seña</span>}
      </Avance>
      <span className="cobro-saldo cifra">{plata(saldo(pedido) ?? 0)}</span>
    </button>
  );
}

export function Cobros() {
  const { pedidos, tablero, abrir, hoy, resaltado } = usePanel();
  const ciertos = useMemo(() => pedidos.filter((p) => p.estado !== 'por_confirmar'), [pedidos]);
  const deben = useMemo(() => ciertos.filter((p) => (saldo(p) ?? 0) > 0).sort((a, b) => (saldo(b) ?? 0) - (saldo(a) ?? 0)), [ciertos]);
  const pagaron = useMemo(
    () => ciertos.filter((p) => p.pagos.length > 0 && saldo(p) === 0).sort((a, b) => ultimoPago(b).localeCompare(ultimoPago(a)) || a.cliente.localeCompare(b.cliente, 'es')),
    [ciertos],
  );
  const sinPrecio = ciertos.filter((p) => p.presupuesto == null && p.estado !== 'entregado');
  const mes = hoy.slice(0, 7);
  const cobrado = useMemo(() => pedidos.flatMap((p) => p.pagos).reduce((s, x) => (x.fecha.startsWith(mes) ? s + x.monto : s), 0), [pedidos, mes]);

  return (
    <div className="grid grid-cols-1 gap-7 lg:gap-9">
      <h1 className="sr-only">Cobros</h1>
      <dl className="cobros-total entra">
        <div>
          <dt className="rotulo">A cobrar</dt>
          <dd className="cifra text-[length:min(48px,13cqi)] leading-[52px] lg:text-[80px] lg:leading-[84px]">{plata(tablero.aCobrar)}</dd>
        </div>
        <div className="cobros-mes">
          <dt className="rotulo">Cobrado este mes</dt>
          <dd className="cifra text-[22px] leading-[26px] text-verde lg:text-[28px] lg:leading-[32px]">{plata(cobrado)}</dd>
        </div>
      </dl>

      {deben.length === 0 ? (
        <p className="titulo text-[20px] leading-[24px]">Nadie debe nada</p>
      ) : (
        <section className="bloque" aria-label="Quién debe">
          {deben.map((p, i) => (
            <Debe key={p.id} pedido={p} i={i + 1} />
          ))}
        </section>
      )}

      <div className="grid grid-cols-1 items-start gap-7 empty:hidden lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:gap-8">
        <Grupo id="sin-precio" titulo="Sin precio cargado" pedidos={sinPrecio}>
          {(p) => (
            <button key={p.id} className="cobro-corto" data-flip={p.id} data-resalta={resaltado === p.id} onClick={() => abrir(p.id, true)}>
              <span className="cobro-cliente">{p.cliente}</span>
              <span className="flex-none text-[15px] font-semibold text-pizarra">Poner precio</span>
            </button>
          )}
        </Grupo>
        <Grupo id="ya-pagaron" titulo="Ya pagaron" pedidos={pagaron} tope={8}>
          {(p) => (
            <button key={p.id} className="cobro-corto" data-flip={p.id} data-resalta={resaltado === p.id} onClick={() => abrir(p.id, true)}>
              <span className="min-w-0">
                <span className="cobro-cliente">{p.cliente}</span>
                <span className="mono block text-pizarra">{fechaCorta(ultimoPago(p))}</span>
              </span>
              <span className="flex flex-none items-center gap-2 text-verde">
                <Marca estado="terminado" />
                <span className="cifra text-[17px]">{plata(p.presupuesto ?? 0)}</span>
              </span>
            </button>
          )}
        </Grupo>
      </div>
    </div>
  );
}

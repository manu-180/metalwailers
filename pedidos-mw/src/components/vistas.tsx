'use client';

import { Check } from 'lucide-react';
import { useMemo } from 'react';
import { fechaCorta, pagado, plata, saldo, type Pedido } from '@/lib/pedidos';
import { EstadoDe } from './marcas';
import { usePanel } from './panel';
import { Miniatura } from './tarjeta';

function Vacio({ texto }: { texto: string }) {
  return <p className="py-6 text-pizarra">{texto}</p>;
}

export function Cobros() {
  const { pedidos, tablero, abrir, hoy } = usePanel();
  const deben = useMemo(() => pedidos.filter((p) => p.estado !== 'por_confirmar' && (saldo(p) ?? 0) > 0).sort((a, b) => (saldo(b) ?? 0) - (saldo(a) ?? 0)), [pedidos]);
  const pagaron = useMemo(() => {
    const ultimo = (p: Pedido) => p.pagos.reduce((m, x) => (x.fecha > m ? x.fecha : m), '');
    return pedidos
      .filter((p) => p.estado !== 'por_confirmar' && p.presupuesto != null && p.pagos.length > 0 && (saldo(p) ?? 1) <= 0)
      .sort((a, b) => ultimo(b).localeCompare(ultimo(a)) || a.cliente.localeCompare(b.cliente, 'es'))
      .map((p) => ({ p, cuando: ultimo(p) }));
  }, [pedidos]);
  const mes = hoy.slice(0, 7);
  const cobradoMes = useMemo(() => pedidos.flatMap((p) => p.pagos).filter((x) => x.fecha.startsWith(mes)).reduce((s, x) => s + x.monto, 0), [pedidos, mes]);
  const sinPrecio = pedidos.filter((p) => p.presupuesto == null && p.estado !== 'por_confirmar' && p.estado !== 'entregado');

  return (
    <div className="grid grid-cols-1 gap-8">
      <header className="entra flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div>
          <p className="text-[15px] font-semibold text-pizarra">A cobrar</p>
          <p className="cifra mt-1 text-[52px] font-semibold leading-[0.95] lg:text-[72px]">{plata(tablero.aCobrar)}</p>
        </div>
        <div className="lg:text-right">
          <p className="text-[15px] font-semibold text-pizarra">Cobrado este mes</p>
          <p className="cifra mt-1 text-[28px] font-semibold leading-none text-verde lg:text-[32px]">{plata(cobradoMes)}</p>
        </div>
      </header>

      {deben.length === 0 ? (
        <Vacio texto="Nadie debe nada" />
      ) : (
        <div className="bloque divide-y divide-linea overflow-hidden">
          {deben.map((p, i) => {
            const pago = pagado(p);
            const total = p.presupuesto ?? 0;
            return (
              <button key={p.id} className="entra grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-3.5 gap-y-2 px-4 py-3.5 text-left transition-colors active:bg-hundido/60 lg:grid-cols-[auto_1.2fr_1fr_auto] hover:bg-tinta/[.03]" style={{ ['--i' as string]: Math.min(i, 10) }} onClick={() => abrir(p.id)}>
                <Miniatura pedido={p} />
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-semibold">{p.cliente}</span>
                  <span className="mt-1 flex items-center gap-2">
                    <EstadoDe estado={p.estado} />
                    {pago === 0 && <span className="text-[13px] font-semibold text-ambar">Sin seña</span>}
                  </span>
                </span>
                <span className="cifra text-right text-[20px] font-semibold lg:order-last lg:min-w-[150px]">{plata(saldo(p) ?? 0)}</span>
                <span className="col-span-3 lg:col-span-1">
                  <span className="block h-1.5 overflow-hidden bg-hundido">
                    <span className="block h-full origin-left bg-tinta" style={{ width: `${total ? Math.round((pago / total) * 100) : 0}%` }} />
                  </span>
                  <span className="mt-1 block text-[13px] text-pizarra">
                    Pagó {plata(pago)} de {plata(total)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {pagaron.length > 0 && (
        <section>
          <h2 className="titulo mb-3 flex items-baseline gap-2 text-[19px] font-semibold">
            Ya pagaron
            <span className="cifra text-[15px] font-medium text-pizarra">{pagaron.length}</span>
          </h2>
          <div className="bloque divide-y divide-linea overflow-hidden">
            {pagaron.slice(0, 20).map(({ p, cuando }) => (
              <button key={p.id} className="grid min-h-[64px] w-full grid-cols-[auto_1fr_auto] items-center gap-x-3.5 px-4 py-2.5 text-left transition-colors active:bg-hundido/60 hover:bg-tinta/[.03]" onClick={() => abrir(p.id)}>
                <Miniatura pedido={p} />
                <span className="min-w-0">
                  <span className="block truncate text-[16px] font-semibold">{p.cliente}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-[13px] text-pizarra">
                    <EstadoDe estado={p.estado} />
                    Pagó todo el {fechaCorta(cuando)}
                  </span>
                </span>
                <span className="flex items-center gap-2 text-verde">
                  <Check size={16} strokeWidth={3} aria-hidden="true" />
                  <span className="cifra text-[18px] font-semibold">{plata(p.presupuesto ?? 0)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {sinPrecio.length > 0 && (
        <section>
          <h2 className="titulo mb-3 flex items-baseline gap-2 text-[19px] font-semibold">
            Sin precio cargado
            <span className="cifra text-[15px] font-medium text-pizarra">{sinPrecio.length}</span>
          </h2>
          <div className="bloque divide-y divide-linea overflow-hidden">
            {sinPrecio.map((p) => (
              <button key={p.id} className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 text-left active:bg-hundido/60" onClick={() => abrir(p.id)}>
                <span className="truncate font-semibold">{p.cliente}</span>
                <span className="text-[13px] font-medium text-pizarra">Poner precio</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

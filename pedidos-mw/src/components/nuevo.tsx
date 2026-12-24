'use client';

import { useState } from 'react';
import { LLEGO, MEDIOS, etapasDe } from '@/lib/pedidos';
import { CampoPlata, Entrega, Hoja, QuePidio, Seccion, Trabajos, aNumero } from './hoja';
import { usePanel } from './panel';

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
      document.getElementById('cliente')?.focus();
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
      pagos: pagoInicial ? [{ id: id(), monto: pagoInicial, fecha: hoy, medio: MEDIOS[0] }] : [],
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
        <button className="boton boton-oxido flex-1" type="submit" form="nuevo-pedido">
          Crear pedido
        </button>
      }
    >
      <form
        id="nuevo-pedido"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
      >
        <div className="mt-5 grid gap-4 lg:grid-cols-[3fr_2fr] lg:gap-3">
          <div>
            <label className="rotulo mb-2" htmlFor="cliente">
              Cliente
            </label>
            <input
              id="cliente"
              className="campo"
              placeholder="Nombre o empresa"
              aria-invalid={falta}
              aria-describedby={falta ? 'cliente-falta' : undefined}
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
          </div>
          <div>
            <label className="rotulo mb-2" htmlFor="telefono">
              Teléfono
            </label>
            <input id="telefono" className="campo" type="tel" inputMode="tel" autoComplete="off" value={telefono} maxLength={30} onChange={(e) => setTelefono(e.target.value)} />
          </div>
        </div>
        {falta && (
          <p id="cliente-falta" role="alert" className="mt-2 text-[14px] font-medium text-oxido">
            Falta el nombre del cliente
          </p>
        )}
        {sugeridos.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Clientes que ya están">
            {sugeridos.map((p) => (
              <button
                type="button"
                key={p.id}
                className="opcion max-w-full"
                onClick={() => {
                  setCliente(p.cliente);
                  setTelefono(p.telefono);
                }}
              >
                <span className="truncate">{p.cliente}</span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-5">
          <label className="rotulo mb-2" htmlFor="que-pidio">
            Qué pidió
          </label>
          <QuePidio id="que-pidio" valor={descripcion} alCambiar={setDescripcion} />
        </div>

        <Seccion titulo="Trabajos">
          <Trabajos tipos={tipos} alCambiar={setTipos} />
        </Seccion>

        <Seccion titulo="Entrega">
          <Entrega valor={entrega} alCambiar={setEntrega} />
        </Seccion>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div>
            <label className="rotulo mb-2" htmlFor="precio-nuevo">
              Precio
            </label>
            <CampoPlata id="precio-nuevo" valor={precio} alCambiar={setPrecio} />
          </div>
          <div>
            <label className="rotulo mb-2" htmlFor="sena">
              Seña
            </label>
            <CampoPlata id="sena" valor={sena} alCambiar={setSena} />
          </div>
        </div>
      </form>
    </Hoja>
  );
}

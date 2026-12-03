'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition, type ReactNode } from 'react';
import { IconoCalendario, IconoVolver } from '@/components/ui/iconos';
import {
  MAX_DIAS,
  RANGOS,
  armarRango,
  cantidadDias,
  diasEntre,
  esPreset,
  extremos,
  hoyAR,
  nombreRango,
  periodo,
  type Dia,
  type Rango,
} from '@/lib/periodo';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

// Cambia el período en la URL y mientras llegan los números nuevos deja los viejos atenuados:
// el botón responde al toque, nunca hay pantalla en blanco.
export function BloquePeriodo({ rango, children }: { rango: Rango; children: ReactNode }) {
  const router = useRouter();
  const ruta = usePathname();
  const [pendiente, iniciar] = useTransition();
  const [elegido, setElegido] = useState(rango);
  const [visto, setVisto] = useState(rango);
  if (visto !== rango) {
    setVisto(rango);
    setElegido(rango);
  }

  function elegir(r: Rango) {
    setElegido(r);
    iniciar(() => router.replace(r === 'hoy' ? ruta : `${ruta}?r=${r}`, { scroll: false }));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative flex flex-wrap items-center gap-2">
        <SelectorRango rango={elegido} pendiente={pendiente} onRango={elegir} />
        <SelectorFechas rango={elegido} pendiente={pendiente} onRango={elegir} />
      </div>
      <div
        aria-busy={pendiente}
        className={`flex flex-col gap-4 transition-opacity duration-200 ${pendiente ? 'opacity-55' : ''}`}
      >
        {children}
      </div>
    </div>
  );
}

function Punto() {
  return <span aria-hidden="true" className="size-1.5 animate-pulso rounded-full bg-brasa" />;
}

function SelectorRango({ rango, pendiente, onRango }: { rango: Rango; pendiente: boolean; onRango: (r: Rango) => void }) {
  const preset = esPreset(rango);
  // Con fechas del calendario la píldora se apaga donde estaba, para volver desde ahí.
  const [ultimo, setUltimo] = useState(() => (preset ? RANGOS.indexOf(rango) : 0));
  if (preset && RANGOS.indexOf(rango) !== ultimo) setUltimo(RANGOS.indexOf(rango));
  return (
    <div
      role="group"
      aria-label="Período"
      className="relative grid min-w-0 flex-1 grid-cols-4 rounded-full border border-linea bg-placa p-1 sm:flex-none"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/4)] rounded-full bg-alta shadow-[inset_0_1px_0_rgb(255_255_255/0.07)] transition-[transform,opacity] duration-300 ease-salida ${
          preset ? '' : 'opacity-0'
        }`}
        style={{ transform: `translateX(${ultimo * 100}%)` }}
      />
      {RANGOS.map((r) => {
        const activo = r === rango;
        return (
          <button
            key={r}
            type="button"
            aria-pressed={activo}
            onClick={() => onRango(r)}
            className={`relative z-10 inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-1.5 text-[0.95rem] font-medium transition-[color,transform] duration-200 active:scale-[0.96] sm:px-4 sm:text-[1.0625rem] ${
              activo ? 'text-tinta' : 'text-tinta-3 hover:text-tinta'
            }`}
          >
            {nombreRango(r)}
            {activo && pendiente ? <Punto /> : null}
          </button>
        );
      })}
    </div>
  );
}

type Mes = { anio: number; mes: number };

const mesDe = (d: Dia): Mes => ({ anio: Number(d.slice(0, 4)), mes: Number(d.slice(5, 7)) - 1 });

function moverMes(m: Mes, n: number): Mes {
  const total = m.anio * 12 + m.mes + n;
  return { anio: Math.floor(total / 12), mes: total % 12 };
}

const diaDe = (m: Mes, dia: number): Dia => `${m.anio}-${String(m.mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

function celdas(m: Mes): (Dia | null)[] {
  const largo = new Date(Date.UTC(m.anio, m.mes + 1, 0)).getUTCDate();
  const corrimiento = (new Date(Date.UTC(m.anio, m.mes, 1)).getUTCDay() + 6) % 7;
  return [...Array<null>(corrimiento).fill(null), ...Array.from({ length: largo }, (_, i) => diaDe(m, i + 1))];
}

function SelectorFechas({ rango, pendiente, onRango }: { rango: Rango; pendiente: boolean; onRango: (r: Rango) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [hoy, setHoy] = useState(() => hoyAR());
  const [mes, setMes] = useState<Mes>(() => mesDe(hoyAR()));
  // El primer toque marca un día y espera el segundo, que cierra el tramo. El tercero arranca de nuevo.
  const [ancla, setAncla] = useState<Dia | null>(null);
  const [encima, setEncima] = useState<Dia | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const id = useId();
  const elegido = !esPreset(rango);

  useEffect(() => {
    if (!abierto) return;
    const afuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('pointerdown', afuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', afuera);
      document.removeEventListener('keydown', esc);
    };
  }, [abierto]);

  function abrir() {
    if (abierto) return setAbierto(false);
    const h = hoyAR();
    setHoy(h);
    setMes(mesDe(elegido ? extremos(rango, h).fin : h));
    setAncla(null);
    setEncima(null);
    setAbierto(true);
  }

  function tocar(d: Dia) {
    if (ancla) {
      onRango(armarRango(ancla, d, hoy));
      setAncla(null);
    } else {
      onRango(armarRango(d, d, hoy));
      setAncla(d);
    }
  }

  const marcado = ancla
    ? encima
      ? { inicio: ancla < encima ? ancla : encima, fin: ancla < encima ? encima : ancla, tentativo: true }
      : { inicio: ancla, fin: ancla, tentativo: false }
    : { ...extremos(rango, hoy), tentativo: false };
  const esteMes = mesDe(hoy);
  const enElUltimo = mes.anio === esteMes.anio && mes.mes === esteMes.mes;
  const dias = cantidadDias(rango, hoy);

  return (
    // Sin `relative`: el calendario se ancla a la fila del selector, que no se mueve cuando este
    // botón cambia de ancho al elegir fechas (si no, el mes salta entre un toque y otro).
    <div ref={caja} className="shrink-0">
      <button
        type="button"
        aria-expanded={abierto}
        aria-controls={id}
        aria-label={elegido ? `Fechas elegidas: ${nombreRango(rango)}. Cambiar` : 'Elegir fechas en el calendario'}
        onClick={abrir}
        className={`inline-flex h-13 items-center gap-2 rounded-full border font-medium transition-[color,background-color,transform] duration-200 active:scale-[0.96] ${
          elegido
            ? 'border-brasa/60 bg-brasa-fondo pr-4 pl-3.5 text-tinta'
            : 'w-13 justify-center border-linea bg-placa text-tinta-2 hover:text-tinta'
        }`}
      >
        <IconoCalendario tam={20} />
        {elegido ? <span className="whitespace-nowrap tabular-nums">{nombreRango(rango)}</span> : null}
        {elegido && pendiente ? <Punto /> : null}
      </button>

      {abierto ? (
        <div
          id={id}
          role="dialog"
          aria-label="Elegir fechas"
          className="absolute top-15 left-0 z-30 w-[min(21rem,calc(100vw-2rem))] animate-entra rounded-3xl border border-linea bg-placa p-3 shadow-[0_24px_48px_-16px_rgb(0_0_0/0.75)]"
        >
          <div className="flex items-center justify-between px-1 pb-2">
            <button
              type="button"
              aria-label="Mes anterior"
              onClick={() => setMes((m) => moverMes(m, -1))}
              className="inline-flex size-10 items-center justify-center rounded-full text-tinta-2 transition-[background-color,transform] duration-150 hover:bg-alta hover:text-tinta active:scale-[0.92]"
            >
              <IconoVolver tam={18} />
            </button>
            <p className="font-semibold" aria-live="polite">
              {MESES[mes.mes]} <span className="font-normal text-tinta-3">{mes.anio}</span>
            </p>
            <button
              type="button"
              aria-label="Mes siguiente"
              disabled={enElUltimo}
              onClick={() => setMes((m) => moverMes(m, 1))}
              className="inline-flex size-10 items-center justify-center rounded-full text-tinta-2 transition-[background-color,transform] duration-150 hover:bg-alta hover:text-tinta active:scale-[0.92] disabled:pointer-events-none disabled:opacity-30"
            >
              <IconoVolver tam={18} className="rotate-180" />
            </button>
          </div>

          <div className="grid grid-cols-7 pb-1 text-center text-xs font-medium tracking-[0.08em] text-tinta-3" aria-hidden="true">
            {SEMANA.map((s, i) => (
              <span key={i}>{s}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-y-1" onPointerLeave={() => setEncima(null)}>
            {celdas(mes).map((d, i) => {
              if (!d) return <span key={`v${i}`} />;
              const futuro = d > hoy;
              const lejos = ancla !== null && Math.abs(diasEntre(ancla, d)) + 1 > MAX_DIAS;
              const dentro = d >= marcado.inicio && d <= marcado.fin;
              const extremo = d === marcado.inicio || d === marcado.fin;
              const col = i % 7;
              const banda = dentro && marcado.inicio !== marcado.fin;
              return (
                <div key={d} className="relative h-10">
                  {banda ? (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-0.5 ${d === marcado.inicio ? 'left-1/2' : 'left-0'} ${d === marcado.fin ? 'right-1/2' : 'right-0'} ${
                        col === 0 && d !== marcado.inicio ? 'rounded-l-full' : ''
                      } ${col === 6 && d !== marcado.fin ? 'rounded-r-full' : ''} ${marcado.tentativo ? 'bg-brasa/15' : 'bg-alta'}`}
                    />
                  ) : null}
                  <button
                    type="button"
                    disabled={futuro || lejos}
                    aria-pressed={dentro}
                    aria-label={`${Number(d.slice(8))} de ${MESES[mes.mes].toLowerCase()}${d === hoy ? ', hoy' : ''}`}
                    onClick={() => tocar(d)}
                    onPointerEnter={() => ancla && setEncima(d)}
                    onFocus={() => ancla && setEncima(d)}
                    className={`relative mx-auto flex size-10 items-center justify-center rounded-full text-base tabular-nums transition-[background-color,color,transform] duration-150 active:scale-[0.9] disabled:pointer-events-none disabled:text-control/60 ${
                      extremo && !marcado.tentativo
                        ? 'bg-brasa font-semibold text-sobre-brasa'
                        : extremo
                          ? 'bg-brasa-viva font-semibold text-sobre-brasa'
                          : dentro
                            ? 'text-tinta hover:bg-linea'
                            : 'text-tinta-2 hover:bg-alta'
                    }`}
                  >
                    {Number(d.slice(8))}
                    {d === hoy && !extremo ? <span className="absolute bottom-1 size-1 rounded-full bg-brasa" aria-hidden="true" /> : null}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 border-t border-linea px-1 pt-3">
            <p className="min-w-0 text-sm leading-snug text-tinta-2" aria-live="polite">
              {ancla ? (
                <>
                  <span className="font-medium text-tinta">{periodo(armarRango(ancla, ancla, hoy)).replace(/^el /, '')}</span>
                  <br />
                  Tocá otro día para el tramo.
                </>
              ) : (
                <>
                  <span className="font-medium text-tinta">{dias === 1 ? '1 día' : `${dias} días`}</span>
                  <br />
                  Tocá un día, o dos para un tramo.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              className="h-11 shrink-0 rounded-full bg-brasa px-5 font-semibold text-sobre-brasa transition-transform duration-150 active:scale-[0.96]"
            >
              Listo
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

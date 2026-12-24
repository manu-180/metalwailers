export const ESTADOS = ['por_confirmar', 'pendiente', 'en_proceso', 'frenado', 'terminado', 'entregado'] as const;
export type Estado = (typeof ESTADOS)[number];

export const NOMBRE_ESTADO: Record<Estado, string> = {
  por_confirmar: 'A confirmar',
  pendiente: 'Sin empezar',
  en_proceso: 'En proceso',
  frenado: 'Frenado',
  terminado: 'Listo',
  entregado: 'Entregado',
};

// El orden es el del taller: así se arman las etapas de un pedido con varios trabajos.
export const TRABAJOS = [
  { id: 'laser', nombre: 'Corte láser' },
  { id: 'plasma', nombre: 'Corte plasma' },
  { id: 'guillotina', nombre: 'Guillotinado' },
  { id: 'punzonado', nombre: 'Punzonado' },
  { id: 'plegado', nombre: 'Plegado' },
  { id: 'curvado', nombre: 'Curvado' },
  { id: 'cilindrado', nombre: 'Cilindrado' },
  { id: 'soldadura', nombre: 'Soldadura' },
  { id: 'pintura', nombre: 'Pintura a horno' },
] as const;
export type TrabajoId = (typeof TRABAJOS)[number]['id'];
const IDS_TRABAJO = TRABAJOS.map((t) => t.id) as readonly string[];

export const MOTIVOS = [
  'Falta material',
  'Falta plano o medida',
  'Falta seña',
  'Espera al cliente',
  'Máquina rota',
] as const;

export const MEDIOS = ['Transferencia', 'Efectivo', 'Otro'] as const;

export type Etapa = { id: string; nombre: string; hecha: boolean; hechaEl: string | null };
export type Pago = { id: string; monto: number; fecha: string; medio: string };
export type Movimiento = { at: string; que: string };
// Un comprobante que llegó por WhatsApp: no suma a lo cobrado hasta que alguien lo confirma.
export type PagoPendiente = { id: string; monto: number; fecha: string; banco: string | null };

export type Origen = 'manual' | 'whatsapp' | 'web';

// La primera línea del historial. El check de la base sólo admite manual y whatsapp, así que un pedido de la
// web se guarda como manual y se reconoce por esta línea: si se cambia el texto, los ya cargados pierden su origen.
export const LLEGO: Record<Origen, string> = { manual: 'Pedido cargado', whatsapp: 'Llegó por WhatsApp', web: 'Llegó desde la web' };

export type Pedido = {
  id: string;
  numero: number | null;
  cliente: string;
  telefono: string;
  descripcion: string;
  tipos: string[];
  etapas: Etapa[];
  estado: Estado;
  estadoAntes: Estado | null;
  motivo: string | null;
  presupuesto: number | null;
  pagos: Pago[];
  pagosPorConfirmar: PagoPendiente[];
  entrega: string | null;
  origen: Origen;
  historial: Movimiento[];
  archivado: boolean;
  creado: string;
};

export type Foto = { src: string; franja: string; nombre: string };

// La foto es la del proceso que sigue: es lo que hay que hacer ahora.
export function fotoDe(p: Pick<Pedido, 'etapas' | 'tipos'>): Foto | null {
  const sigue = p.etapas.find((e) => !e.hecha && TRABAJOS.some((t) => t.nombre === e.nombre));
  const trabajo = (sigue && TRABAJOS.find((t) => t.nombre === sigue.nombre)) ?? TRABAJOS.find((t) => t.id === ordenarTipos(p.tipos).at(-1));
  return trabajo ? { src: `/trabajos/${trabajo.id}.webp`, franja: `/trabajos/${trabajo.id}-franja.webp`, nombre: trabajo.nombre } : null;
}

export function nombreTrabajo(id: string): string {
  return TRABAJOS.find((t) => t.id === id)?.nombre ?? id;
}

export function ordenarTipos(tipos: string[]): string[] {
  return [...new Set(tipos)].filter((t) => IDS_TRABAJO.includes(t)).sort((a, b) => IDS_TRABAJO.indexOf(a) - IDS_TRABAJO.indexOf(b));
}

export function etapasDe(tipos: string[], nuevoId: () => string, previas: Etapa[] = []): Etapa[] {
  const porNombre = new Map(previas.map((e) => [e.nombre, e]));
  const delTipo = ordenarTipos(tipos).map((t) => {
    const nombre = nombreTrabajo(t);
    return porNombre.get(nombre) ?? { id: nuevoId(), nombre, hecha: false, hechaEl: null };
  });
  const nombres = new Set<string>(TRABAJOS.map((t) => t.nombre));
  const propias = previas.filter((e) => !nombres.has(e.nombre));
  return [...delTipo, ...propias];
}

export function progreso(p: Pick<Pedido, 'etapas'>) {
  const total = p.etapas.length;
  const hechas = p.etapas.filter((e) => e.hecha).length;
  return { hechas, total };
}

export function siguienteEtapa(p: Pick<Pedido, 'etapas'>): Etapa | null {
  return p.etapas.find((e) => !e.hecha) ?? null;
}

export function pagado(p: Pick<Pedido, 'pagos'>): number {
  return p.pagos.reduce((s, x) => s + x.monto, 0);
}

export function saldo(p: Pick<Pedido, 'pagos' | 'presupuesto'>): number | null {
  if (p.presupuesto == null) return null;
  return Math.max(0, p.presupuesto - pagado(p));
}

export function origenDe(columna: string, historial: Movimiento[]): Origen {
  if (columna === 'whatsapp') return 'whatsapp';
  return vinoDeLaWeb(historial) ? 'web' : 'manual';
}

export const vinoDeLaWeb = (historial: Movimiento[]) => historial[0]?.que === LLEGO.web;

export function origenEnBase(origen: Origen): 'manual' | 'whatsapp' {
  return origen === 'web' ? 'manual' : origen;
}

// Medio emoji es JSON inválido para Postgres: rechaza la fila entera.
export function recortar(texto: string, largo: number): string {
  return texto.slice(0, largo).replace(/[\uD800-\uDBFF]$/, '');
}

// Lo que admiten el campo "Qué pidió" y el guardado: un pedido con un texto más largo no se podría volver a guardar.
export const TOPE_DESCRIPCION = 2000;

export function enTope(descripcion: string): string {
  return descripcion.length > TOPE_DESCRIPCION ? `${recortar(descripcion, TOPE_DESCRIPCION - 1)}…` : descripcion;
}

export function sumarAlHistorial(historial: Movimiento[], at: string, que: string): Movimiento[] {
  const todo = [...historial, { at, que: recortar(que, 200) }];
  return todo.length > 60 ? [todo[0], ...todo.slice(-59)] : todo;
}

function anotar(p: Pedido, que: string, ahora: string): Movimiento[] {
  return sumarAlHistorial(p.historial, ahora, que);
}

export function tildarEtapa(p: Pedido, etapaId: string, ahora: string): Pedido {
  const etapa = p.etapas.find((e) => e.id === etapaId);
  if (!etapa) return p;
  const hecha = !etapa.hecha;
  const etapas = p.etapas.map((e) => (e.id === etapaId ? { ...e, hecha, hechaEl: hecha ? ahora : null } : e));
  const todas = etapas.every((e) => e.hecha);
  let estado = p.estado;
  if (hecha && todas && (estado === 'pendiente' || estado === 'en_proceso')) estado = 'terminado';
  else if (hecha && estado === 'pendiente') estado = 'en_proceso';
  else if (!hecha && (estado === 'terminado' || estado === 'entregado')) estado = 'en_proceso';
  const que = hecha ? (estado === 'terminado' ? `${etapa.nombre}: listo. Pedido terminado` : `${etapa.nombre}: listo`) : `${etapa.nombre}: vuelve a faltar`;
  return { ...p, etapas, estado, historial: anotar(p, que, ahora) };
}

export function cambiarEstado(p: Pedido, estado: Estado, ahora: string, motivo: string | null = null): Pedido {
  if (estado === p.estado && (estado !== 'frenado' || motivo === p.motivo)) return p;
  let etapas = p.etapas;
  if (estado === 'terminado' || estado === 'entregado') {
    etapas = etapas.map((e) => (e.hecha ? e : { ...e, hecha: true, hechaEl: ahora }));
  }
  const estadoAntes = estado === 'frenado' ? (p.estado === 'frenado' ? p.estadoAntes : p.estado) : null;
  const que = estado === 'frenado' ? `Frenado: ${motivo ?? 'sin motivo'}` : NOMBRE_ESTADO[estado];
  return { ...p, estado, estadoAntes, motivo: estado === 'frenado' ? motivo : null, etapas, historial: anotar(p, que, ahora) };
}

export function destrabar(p: Pedido, ahora: string): Pedido {
  if (p.estado !== 'frenado') return p;
  const vuelve = p.estadoAntes && p.estadoAntes !== 'frenado' && p.estadoAntes !== 'por_confirmar' ? p.estadoAntes : p.etapas.some((e) => e.hecha) ? 'en_proceso' : 'pendiente';
  return { ...p, estado: vuelve, estadoAntes: null, motivo: null, historial: anotar(p, `Destrabado, vuelve a ${NOMBRE_ESTADO[vuelve].toLowerCase()}`, ahora) };
}

export type Paso = { que: 'confirmar' | 'etapa' | 'listo' | 'entregar' | 'cobrar' | 'destrabar'; texto: string };

// La única acción que tiene sentido ahora para este pedido. La tarjeta y el pie de la hoja muestran la misma.
export function pasoDe(p: Pedido): Paso | null {
  if (p.estado === 'por_confirmar') return { que: 'confirmar', texto: 'Es un pedido' };
  if (p.estado === 'frenado') return { que: 'destrabar', texto: 'Destrabar' };
  if (p.estado === 'terminado') return { que: 'entregar', texto: 'Ya lo entregué' };
  if (p.estado === 'entregado') return saldo(p) ? { que: 'cobrar', texto: `Cobrar ${plata(saldo(p)!)}` } : null;
  const sigue = siguienteEtapa(p);
  if (!sigue) return { que: 'listo', texto: 'Ya está listo' };
  return { que: 'etapa', texto: p.etapas.length > 1 ? `Terminé ${sigue.nombre.toLowerCase()}` : 'Ya está listo' };
}

function terminada(etapa: string): string {
  if (/^\S+[aei]r(\s|$)/i.test(etapa)) return `${etapa}: terminado`;
  return `${etapa} ${/^\S+a(\s|$)/i.test(etapa) ? 'terminada' : 'terminado'}`;
}

export const avisoDeEstado = (e: Estado) => (e === 'entregado' ? NOMBRE_ESTADO.entregado : `Pasó a ${NOMBRE_ESTADO[e]}`);

type Hecho = { pedido: Pedido; aviso: string };

export function tildar(p: Pedido, etapaId: string, ahora: string): Hecho | null {
  const etapa = p.etapas.find((e) => e.id === etapaId);
  if (!etapa) return null;
  const pedido = tildarEtapa(p, etapaId, ahora);
  if (etapa.hecha) return { pedido, aviso: `${etapa.nombre}: vuelve a faltar` };
  return { pedido, aviso: pedido.estado === 'terminado' && p.estado !== 'terminado' ? 'Pasó a Para entregar' : terminada(etapa.nombre) };
}

export function darPaso(p: Pedido, ahora: string): Hecho | null {
  switch (pasoDe(p)?.que) {
    case 'confirmar':
      return { pedido: cambiarEstado(p, 'pendiente', ahora), aviso: avisoDeEstado('pendiente') };
    case 'destrabar': {
      const pedido = destrabar(p, ahora);
      return { pedido, aviso: avisoDeEstado(pedido.estado) };
    }
    case 'entregar':
      return { pedido: cambiarEstado(p, 'entregado', ahora), aviso: avisoDeEstado('entregado') };
    case 'etapa':
      return tildar(p, siguienteEtapa(p)!.id, ahora);
    case 'listo':
      return { pedido: cambiarEstado(p, 'terminado', ahora), aviso: 'Pasó a Para entregar' };
    default:
      return null;
  }
}

export function anotarPago(p: Pedido, pago: Pago, ahora: string): Pedido {
  return { ...p, pagos: [...p.pagos, pago], historial: anotar(p, `Pago de ${plata(pago.monto)} (${pago.medio.toLowerCase()})`, ahora) };
}

export function resolverPagoPendiente(p: Pedido, pagoId: string, confirmar: boolean, ahora: string): Pedido {
  const pendiente = p.pagosPorConfirmar.find((x) => x.id === pagoId);
  if (!pendiente) return p;
  const resto = p.pagosPorConfirmar.filter((x) => x.id !== pagoId);
  if (!confirmar) return { ...p, pagosPorConfirmar: resto, historial: anotar(p, `Se descartó el comprobante de ${plata(pendiente.monto)}`, ahora) };
  return anotarPago({ ...p, pagosPorConfirmar: resto }, { id: pendiente.id, monto: pendiente.monto, fecha: pendiente.fecha, medio: 'Transferencia' }, ahora);
}

// El pago confirmado lleva el mismo id que su comprobante: así deshacer sabe cuál sacar.
export function reabrirComprobante(p: Pedido, pendiente: PagoPendiente, ahora: string): Pedido {
  if (p.pagosPorConfirmar.some((x) => x.id === pendiente.id)) return p;
  return { ...p, pagos: p.pagos.filter((x) => x.id !== pendiente.id), pagosPorConfirmar: [...p.pagosPorConfirmar, pendiente], historial: anotar(p, `El comprobante de ${plata(pendiente.monto)} volvió a quedar por confirmar`, ahora) };
}

// Lo que llega del servidor reemplaza a lo que hay en pantalla, salvo los pedidos tocados después de pedirlo:
// esa respuesta salió antes del cambio y lo borraría de la vista.
export function mezclar(locales: Pedido[], llegados: Pedido[], tocados: ReadonlySet<string>): Pedido[] {
  if (tocados.size === 0) return llegados;
  const local = new Map(locales.map((p) => [p.id, p]));
  const vinieron = new Set(llegados.map((p) => p.id));
  return [
    ...locales.filter((p) => tocados.has(p.id) && !vinieron.has(p.id)),
    ...llegados.flatMap((p) => (tocados.has(p.id) ? (local.has(p.id) ? [local.get(p.id)!] : []) : [p])),
  ];
}

export function quitarPago(p: Pedido, pagoId: string, ahora: string): Pedido {
  const pago = p.pagos.find((x) => x.id === pagoId);
  if (!pago) return p;
  return { ...p, pagos: p.pagos.filter((x) => x.id !== pagoId), historial: anotar(p, `Se quitó el pago de ${plata(pago.monto)}`, ahora) };
}

export function plata(n: number): string {
  return '$ ' + Math.round(n).toLocaleString('es-AR');
}

// La tarjeta le guarda al nombre el ancho de su palabra más larga: una tira sin espacios, como un mail, la desbordaría.
export function cortable(nombre: string): string {
  return nombre.replace(/\S{18}(?=\S)/g, '$&\u200b');
}

export function hoyEnArgentina(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(ahora);
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(fecha + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(hasta + 'T12:00:00Z') - Date.parse(desde + 'T12:00:00Z')) / 86400000);
}

const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function fechaCorta(fecha: string): string {
  const dia = fecha.length > 10 ? hoyEnArgentina(new Date(fecha)) : fecha;
  const d = new Date(dia + 'T12:00:00Z');
  return `${DIA[d.getUTCDay()]} ${d.getUTCDate()} ${MES[d.getUTCMonth()]}`;
}

export type Cuando = { texto: string; tono: 'tarde' | 'hoy' | 'normal' | 'vacio' };

export function cuando(entrega: string | null, hoy: string): Cuando {
  if (!entrega) return { texto: 'Sin fecha', tono: 'vacio' };
  const d = diasEntre(hoy, entrega);
  if (d < 0) return { texto: d === -1 ? 'Era para ayer' : `${-d} días tarde`, tono: 'tarde' };
  if (d === 0) return { texto: 'Hoy', tono: 'hoy' };
  if (d === 1) return { texto: 'Mañana', tono: 'normal' };
  return { texto: fechaCorta(entrega), tono: 'normal' };
}

export type Tablero = {
  porConfirmar: Pedido[];
  atrasados: Pedido[];
  hoy: Pedido[];
  manana: Pedido[];
  despues: Pedido[];
  sinFecha: Pedido[];
  frenados: Pedido[];
  listos: Pedido[];
  sinCobrar: Pedido[];
  aCobrar: number;
};

const porNombre = (a: Pedido, b: Pedido) => a.cliente.localeCompare(b.cliente, 'es', { sensitivity: 'base' });
export const porEntrega = (a: Pedido, b: Pedido) => (a.entrega ?? '9999').localeCompare(b.entrega ?? '9999') || porNombre(a, b);

// Cada pedido cae en un solo grupo y el título del grupo dice la verdad de todos los que tiene adentro.
export function armarInicio(pedidos: Pedido[], hoy: string): Tablero {
  const vivos = pedidos.filter((p) => !p.archivado);
  const abiertos = vivos.filter((p) => p.estado === 'pendiente' || p.estado === 'en_proceso').sort(porEntrega);
  const manana = sumarDias(hoy, 1);
  return {
    porConfirmar: vivos.filter((p) => p.estado === 'por_confirmar').sort((a, b) => b.creado.localeCompare(a.creado)),
    atrasados: abiertos.filter((p) => p.entrega != null && p.entrega < hoy),
    hoy: abiertos.filter((p) => p.entrega === hoy),
    manana: abiertos.filter((p) => p.entrega === manana),
    despues: abiertos.filter((p) => p.entrega != null && p.entrega > manana),
    sinFecha: abiertos.filter((p) => p.entrega == null),
    frenados: vivos.filter((p) => p.estado === 'frenado').sort((a, b) => (a.motivo ?? '').localeCompare(b.motivo ?? '', 'es') || porNombre(a, b)),
    listos: vivos.filter((p) => p.estado === 'terminado').sort(porEntrega),
    sinCobrar: vivos.filter((p) => p.estado === 'entregado' && (saldo(p) ?? 0) > 0).sort(porNombre),
    aCobrar: vivos.filter((p) => p.estado !== 'por_confirmar').reduce((s, p) => s + (saldo(p) ?? 0), 0),
  };
}

export type Grupo = { id: string; nombre: string; pedidos: Pedido[] };

// Los nombres y el orden de los grupos salen de acá para todas las pantallas. Lo que no tiene fecha va al final de Más adelante.
export function gruposDe(t: Tablero): Grupo[] {
  return [
    { id: 'a-confirmar', nombre: 'A confirmar', pedidos: t.porConfirmar },
    { id: 'atrasados', nombre: 'Atrasados', pedidos: t.atrasados },
    { id: 'hoy', nombre: 'Para hoy', pedidos: t.hoy },
    { id: 'manana', nombre: 'Para mañana', pedidos: t.manana },
    { id: 'mas-adelante', nombre: 'Más adelante', pedidos: [...t.despues, ...t.sinFecha] },
    { id: 'frenados', nombre: 'Frenados', pedidos: t.frenados },
    { id: 'para-entregar', nombre: 'Para entregar', pedidos: t.listos },
    { id: 'sin-cobrar', nombre: 'Sin cobrar', pedidos: t.sinCobrar },
  ];
}

export function soloDigitos(tel: string): string {
  return tel.replace(/\D/g, '');
}

export function linkWhatsApp(tel: string): string | null {
  const d = soloDigitos(tel);
  if (d.length < 8) return null;
  const sinCero = d.replace(/^0/, '').replace(/^(11|\d{3,4})15/, '$1');
  return `https://wa.me/${sinCero.startsWith('54') ? sinCero : '549' + sinCero}`;
}

export function linkLlamar(tel: string): string {
  const d = soloDigitos(tel);
  return `tel:${/^549?(\d{10})$/.exec(d)?.[1] ?? (tel.trim().startsWith('+') ? `+${d}` : d)}`;
}

const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Cada palabra buscada tiene que estar en algún lado; un número también se busca en el teléfono, como sea que esté escrito.
export function coincide(p: Pick<Pedido, 'cliente' | 'descripcion' | 'telefono'>, buscado: string): boolean {
  const texto = sinTildes(`${p.cliente} ${p.descripcion}`);
  const palabras = sinTildes(buscado).split(/\s+/).filter(Boolean);
  if (palabras.every((x) => texto.includes(x))) return true;
  const numero = soloDigitos(buscado);
  return numero.length >= 3 && !/[a-z]/i.test(buscado) && soloDigitos(p.telefono).includes(numero);
}

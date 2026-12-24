import { z } from 'zod';
import { claveDeTexto, type NuevoWa } from './entrada';
import { LLEGO, etapasDe, ordenarTipos, recortar, type TrabajoId } from './pedidos';

// Puro, como entrada.ts: qué se acepta del formulario de la web y en qué pedido se convierte.

const SERVICIOS = new Map<string, { nombre: string; tipo: TrabajoId | null }>([
  ['corte-laser', { nombre: 'Corte láser', tipo: 'laser' }],
  ['corte-plasma', { nombre: 'Corte plasma', tipo: 'plasma' }],
  ['guillotinado', { nombre: 'Guillotinado', tipo: 'guillotina' }],
  ['punzonado', { nombre: 'Punzonado', tipo: 'punzonado' }],
  ['balancinado', { nombre: 'Balancinado', tipo: 'punzonado' }],
  ['plegado', { nombre: 'Plegado', tipo: 'plegado' }],
  ['curvado', { nombre: 'Curvado', tipo: 'curvado' }],
  ['cilindrado', { nombre: 'Cilindrado', tipo: 'cilindrado' }],
  ['rolado', { nombre: 'Rolado', tipo: 'cilindrado' }],
  ['soldadura', { nombre: 'Soldadura', tipo: 'soldadura' }],
  ['pintura-a-horno', { nombre: 'Pintura a horno', tipo: 'pintura' }],
  ['asesoramiento', { nombre: 'Asesoramiento', tipo: null }],
]);

const ILEGIBLE = 'No pudimos leer el formulario. Recargá la página y probá de nuevo';
const PEDIR_TELEFONO = 'Poné el teléfono con código de área, por ejemplo 11 2345-6789';
const PEDIR_SERVICIOS = 'No pudimos leer los servicios que elegiste';

// Postgres rechaza la fila entera si un texto trae un carácter nulo o medio emoji. Los que no se ven (Cf) dejan pasar un
// nombre en blanco o dan vuelta el texto.
const limpiar = (t: string) => t.toWellFormed().replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(/(?!\n)[\p{Cc}\p{Cf}]/gu, '').replace(/\n{3,}/g, '\n\n').trim();
const unaLinea = (t: string) => limpiar(t).replace(/\s+/g, ' ');

function campo(limpia: (t: string) => string, largo: number, muyLargo: string, falta?: string) {
  const cadena = z.string(falta ?? muyLargo).max(largo, muyLargo);
  return z.preprocess((v) => (typeof v === 'string' || typeof v === 'number' ? limpia(String(v)) : (v ?? '')), falta ? cadena.min(1, falta) : cadena);
}

function rutaDe(v: unknown): string {
  const url = typeof v === 'string' && v.trim() ? URL.parse(v, 'https://www.metalwailers.com') : null;
  return url && /^https?:$/.test(url.protocol) ? recortar(url.pathname, 120) : '';
}

const formulario = z.object(
  {
    // Tan estricto como `guardar`: con un id que ese rechaza, el pedido no se podría ni confirmar ni descartar.
    id: z.uuid(ILEGIBLE).transform((x) => x.toLowerCase()),
    nombre: campo(unaLinea, 80, 'El nombre es muy largo (hasta 80 letras)', 'Poné tu nombre'),
    empresa: campo(unaLinea, 80, 'El nombre de la empresa es muy largo (hasta 80 letras)'),
    telefono: campo(unaLinea, 40, PEDIR_TELEFONO, 'Poné tu teléfono').transform((t, ctx) => {
      const clave = claveDeTexto(t);
      if (clave && /^549(11\d{8}|[23]\d{9})$/.test(clave)) return clave;
      ctx.addIssue({ code: 'custom', message: PEDIR_TELEFONO });
      return z.NEVER;
    }),
    servicios: z.array(z.string(PEDIR_SERVICIOS), PEDIR_SERVICIOS).max(40, PEDIR_SERVICIOS).nullish(),
    material: campo(unaLinea, 120, 'El material es muy largo (hasta 120 letras)'),
    cantidad: campo(unaLinea, 60, 'La cantidad es muy larga (hasta 60 letras)'),
    detalle: campo(limpiar, 1500, 'El detalle es muy largo (hasta 1500 letras)', 'Contanos qué necesitás'),
    // Sólo la ruta: lo que sigue al "?" puede traer datos de la persona o de la publicidad.
    pagina: z.preprocess(rutaDe, z.string()),
  },
  ILEGIBLE,
);

export type Consulta = Omit<z.output<typeof formulario>, 'servicios'> & { servicios: string[]; tipos: string[] };

export function esTrampa(cuerpo: unknown): boolean {
  const web2 = (cuerpo as { web2?: unknown } | null)?.web2;
  return web2 != null && (typeof web2 !== 'string' || web2.trim() !== '');
}

export function leerConsulta(cuerpo: unknown): { consulta: Consulta } | { errores: Record<string, string> } {
  const leido = formulario.safeParse(cuerpo);
  if (!leido.success) {
    const errores: Record<string, string> = {};
    for (const i of leido.error.issues) errores[String(i.path[0] ?? 'formulario')] ??= i.message;
    return { errores };
  }
  const { servicios, ...resto } = leido.data;
  const pedidos = new Set((servicios ?? []).map((s) => s.trim().toLowerCase()));
  const elegidos = [...SERVICIOS].filter(([slug]) => pedidos.has(slug)).map(([, s]) => s);
  return { consulta: { ...resto, servicios: elegidos.map((s) => s.nombre), tipos: ordenarTipos(elegidos.flatMap((s) => s.tipo ?? [])) } };
}

export const clienteDe = (c: Consulta) => (c.empresa ? `${c.nombre} (${recortar(c.empresa, 117 - c.nombre.length)})` : c.nombre);

const conPunto = (t: string) => (/[.!?…]$/.test(t) ? t : `${t}.`);

export function descripcionDe(c: Consulta): string {
  return [
    conPunto(c.detalle),
    c.material && conPunto(`Material: ${c.material}`),
    c.cantidad && conPunto(`Cantidad: ${c.cantidad}`),
    c.servicios.includes('Asesoramiento') && 'Pide asesoramiento.',
  ]
    .filter(Boolean)
    .join('\n');
}

export type PedidoWeb = Omit<NuevoWa, 'chat' | 'presupuesto' | 'entrega' | 'pagosPorConfirmar'>;

// El formulario no prueba de quién es el teléfono: el pedido va sin chat y no se junta con ninguno. Si hay otro abierto
// con ese número (`otro` es su cliente), sólo lo avisa.
export function pedidoDeConsulta(c: Consulta, otro: string | null, at: string, nuevoId: () => string): PedidoWeb {
  return {
    cliente: clienteDe(c),
    telefono: `+${c.telefono}`,
    descripcion: descripcionDe(c) + (otro ? `\n${conPunto(`Puso el mismo teléfono que el pedido abierto de ${otro}`)} Fijate que sea la misma persona.` : ''),
    tipos: c.tipos,
    etapas: etapasDe(c.tipos, nuevoId),
    historial: [{ at, que: LLEGO.web }],
  };
}

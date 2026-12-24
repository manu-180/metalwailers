import {
  alVincular,
  clienteConNombre,
  codigoWeb,
  evento,
  leerMensaje,
  mensajeParaGuardar,
  mensajesDe,
  pedidoNuevo,
  prefiltro,
  sumarAlPedido,
  sumarAudio,
  trabajoDirecto,
  type CambiosWa,
  type Clasificacion,
  type Entrante,
  type MensajeWa,
  type NuevoWa,
  type PedidoWa,
  type Vinculo,
} from './entrada';
import { recortar, sumarAlHistorial } from './pedidos';

export type Adjunto = { base64: string; mimetype: string };
export type Pregunta = {
  hoy: string;
  contacto: string;
  deSanti: boolean;
  texto: string;
  tipo: string;
  archivo: string;
  adjunto: Adjunto | null;
  pedido: PedidoWa | null;
  anteriores: { deSanti: boolean; texto: string }[];
};

export interface Almacen {
  reclamar(id: string): Promise<boolean>;
  soltar(id: string): Promise<void>;
  chatBloqueado(chat: string): Promise<boolean>;
  pedidoAbierto(chat: string): Promise<PedidoWa | null>;
  ultimos(pedidoId: string, n: number): Promise<{ deSanti: boolean; texto: string }[]>;
  crearPedido(p: NuevoWa, m: MensajeWa): Promise<void>;
  actualizarPedido(id: string, cambios: CambiosWa & { cliente?: string }, m: MensajeWa | null): Promise<void>;
  pedidoWeb(codigo: string): Promise<PedidoWa | null>;
  vincular(id: string, v: Vinculo, m: MensajeWa | null): Promise<boolean>;
  guardarConexion(estado: string, motivo: string | null): Promise<void>;
}

export type Deps = {
  almacen: Almacen;
  clasificar(q: Pregunta): Promise<Clasificacion>;
  descargar(crudo: unknown): Promise<Adjunto | null>;
  transcribir(audio: Adjunto): Promise<string | null>;
  ahora(): Date;
  id(): string;
  hoy(d: Date): string;
};

export type Resultado = 'duplicado' | 'ignorado' | 'no_es_trabajo' | 'pedido_nuevo' | 'sumado' | 'vinculado' | 'web_aparte' | 'conexion' | 'otro';

const TIPOS_ADJUNTO = /^(image\/(jpeg|png|webp|gif)|application\/pdf)$/;

async function adjuntoDe(m: Entrante, d: Deps): Promise<Adjunto | null> {
  const lista = m.tipo === 'imagen' || (m.tipo === 'documento' && m.mimetype === 'application/pdf');
  if (!lista) return null;
  const a = await d.descargar(m.crudo);
  const tipo = (a?.mimetype ?? '').split(';')[0].trim();
  // La API de visión acepta hasta ~5 MB por imagen.
  if (!a || !TIPOS_ADJUNTO.test(tipo) || a.base64.length > 6_500_000) return null;
  return { base64: a.base64, mimetype: tipo };
}

async function loQueDijo(m: Entrante, d: Deps): Promise<string> {
  const a = await d.descargar(m.crudo);
  return ((a && (await d.transcribir(a))) || '').trim().slice(0, 2000);
}

// El texto que trae el código ya está en el pedido de la web: no se cuenta de nuevo. Un adjunto sí, y sigue el camino de siempre.
async function conCodigoWeb(m: Entrante, abierto: PedidoWa | null, d: Deps): Promise<{ abierto: PedidoWa | null; fin?: Resultado }> {
  const codigo = codigoWeb(m.texto);
  const web = codigo && (await d.almacen.pedidoWeb(codigo));
  if (!web) return { abierto };
  const soloTexto = m.tipo === 'texto';
  if (abierto) {
    const que = `Escribió desde el WhatsApp del pedido abierto de ${abierto.cliente}`;
    await d.almacen.actualizarPedido(web.id, { historial: sumarAlHistorial(web.historial, m.at, que) }, null);
    return { abierto, fin: soloTexto ? 'web_aparte' : undefined };
  }
  const v = alVincular(web, m);
  const mensaje = soloTexto ? { id: m.id, chat: m.chat, deSanti: false, tipo: m.tipo, texto: recortar(m.texto, 2000), at: m.at } : null;
  if (!(await d.almacen.vincular(web.id, v, mensaje))) return { abierto };
  return { abierto: { ...web, ...v }, fin: soloTexto ? 'vinculado' : undefined };
}

async function uno(crudo: Entrante, d: Deps): Promise<Resultado> {
  let m = crudo;
  const [bloqueado, suyo] = await Promise.all([d.almacen.chatBloqueado(m.chat), d.almacen.pedidoAbierto(m.chat)]);
  const { abierto, fin } = bloqueado || m.deSanti ? { abierto: suyo, fin: undefined } : await conCodigoWeb(m, suyo, d);
  if (fin) return fin;
  const accion = prefiltro(m, { bloqueado, abierto: abierto != null });
  if (accion === 'ignorar') return 'ignorado';
  const ahora = d.ahora();
  const hoy = d.hoy(ahora);

  if (accion === 'registrar' && abierto) m = { ...m, texto: await loQueDijo(m, d) };
  if (accion === 'registrar' && abierto && !m.texto) {
    await d.almacen.actualizarPedido(abierto.id, sumarAudio(abierto, m), { id: m.id, chat: m.chat, deSanti: m.deSanti, tipo: 'audio', texto: `[audio ${m.segundos || '?'} s]`, at: m.at });
    return 'sumado';
  }

  let c: Clasificacion;
  if (accion === 'directo') c = trabajoDirecto(m);
  else {
    const anteriores = abierto ? await d.almacen.ultimos(abierto.id, 6) : [];
    c = await d.clasificar({
      hoy,
      contacto: m.nombre,
      deSanti: m.deSanti,
      texto: m.texto,
      tipo: m.tipo,
      archivo: m.archivo,
      adjunto: await adjuntoDe(m, d),
      pedido: abierto,
      anteriores,
    });
  }
  if (!c.trabajo) return 'no_es_trabajo';

  const mensaje = mensajeParaGuardar(m, c);
  if (abierto) {
    const nombre = clienteConNombre(abierto, m, c);
    await d.almacen.actualizarPedido(abierto.id, { ...sumarAlPedido(abierto, m, c, hoy, d.id), ...(nombre ? { cliente: nombre } : {}) }, mensaje);
    return 'sumado';
  }
  await d.almacen.crearPedido(pedidoNuevo(m, c, hoy, d.id), mensaje);
  return 'pedido_nuevo';
}

// Un mensaje se reclama por id antes de procesarlo (el gateway reintenta). Si algo falla se suelta y se
// vuelve a tirar el error, así el reintento lo procesa de nuevo: nada queda a medias ni duplicado.
export async function procesar(cuerpo: unknown, d: Deps): Promise<Resultado[]> {
  const ev = evento(cuerpo);
  const data = (cuerpo as { data?: { state?: unknown; statusReason?: unknown } } | null)?.data;
  if (ev === 'connection.update') {
    if (typeof data?.state === 'string') await d.almacen.guardarConexion(data.state, data.statusReason == null ? null : String(data.statusReason));
    return ['conexion'];
  }
  if (ev !== 'messages.upsert') return ['otro'];
  const resultados: Resultado[] = [];
  for (const crudo of mensajesDe(cuerpo)) {
    const m = leerMensaje(crudo, d.ahora());
    if (!m) continue;
    if (m.tipo === 'ignorar') {
      resultados.push('ignorado');
      continue;
    }
    if (!(await d.almacen.reclamar(m.id))) {
      resultados.push('duplicado');
      continue;
    }
    try {
      resultados.push(await uno(m, d));
    } catch (e) {
      await d.almacen.soltar(m.id).catch(() => {});
      throw e;
    }
  }
  return resultados;
}

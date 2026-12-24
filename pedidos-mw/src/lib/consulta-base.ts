import 'server-only';
import { createHmac } from 'node:crypto';
import { base } from './base';
import { pedidoDeConsulta, type Consulta } from './consulta';
import { almacen } from './entrada-base';
import { origenEnBase } from './pedidos';

const POR_CONEXION = 6;
const ENTRE_TODOS = 60;
const HORA = 3_600_000;
const nuevoId = () => crypto.randomUUID();

const falla = (donde: string, error: { message: string } | null) => {
  if (error) throw new Error(`${donde}: ${error.message}`);
};

// La IP no se guarda nunca: queda un código que sin el secreto del panel no se puede volver atrás.
function marcaDe(ip: string): string {
  const secreto = process.env.MW_PEDIDOS_SECRETO;
  if (!secreto) throw new Error('Falta MW_PEDIDOS_SECRETO');
  return `web:ip:${createHmac('sha256', secreto).update(`ip:${ip}`).digest('hex').slice(0, 32)}:`;
}

async function pasoElLimite(deEsta: string): Promise<boolean> {
  const { data, error } = await base().from('mw_wa_vistos').select('id').like('id', 'web:ip:%').gte('at', new Date(Date.now() - HORA).toISOString());
  falla('contar los envíos', error);
  const marcas = data ?? [];
  return marcas.length > ENTRE_TODOS || marcas.filter((m) => m.id.startsWith(deEsta)).length > POR_CONEXION;
}

async function crear(c: Consulta): Promise<void> {
  const at = new Date().toISOString();
  const [callado, abierto] = await Promise.all([almacen.chatBloqueado(c.chat), almacen.pedidoAbierto(c.chat)]);
  const pedido = pedidoDeConsulta(c, { chat: callado || abierto ? null : c.chat, otro: abierto?.cliente }, at, nuevoId);
  // Lleva el id del envío: si la base lo guardó pero se cortó la respuesta, el reintento choca en vez de duplicarlo.
  const { error } = await base().from('mw_pedidos').insert({ id: c.id, ...pedido, estado: 'por_confirmar', origen: origenEnBase('web') });
  if (error?.code !== '23505') falla('crear el pedido', error);
  // Ya está guardado: si esto falla, la persona no tiene que ver un error.
  if (pedido.chat) await cederChat(c, at).catch((e: unknown) => console.error('[consultas de la web]', e instanceof Error ? e.message : e));
}

// Su WhatsApp u otro envío pueden haber creado un pedido en este mismo momento: el chat es del más viejo.
async function cederChat(c: Consulta, at: string): Promise<void> {
  const primero = await almacen.pedidoAbierto(c.chat);
  if (!primero || primero.id === c.id) return;
  const { chat, descripcion } = pedidoDeConsulta(c, { chat: null, otro: primero.cliente }, at, nuevoId);
  falla('separar el pedido', (await base().from('mw_pedidos').update({ chat, descripcion }).eq('id', c.id)).error);
}

// Igual que procesar(): el envío se reclama antes y se suelta si algo falla, así el reintento entra y no se duplica.
// La marca del límite se pone antes de contar para que dos envíos a la vez se vean entre sí.
export async function recibirConsulta(c: Consulta, ip: string): Promise<'guardada' | 'repetida' | 'limite'> {
  const envio = `web:${c.id}`;
  const deEsta = marcaDe(ip);
  const soltar = () => Promise.allSettled([almacen.soltar(envio), almacen.soltar(deEsta + c.id)]);
  if (!(await almacen.reclamar(envio))) return 'repetida';
  try {
    await almacen.reclamar(deEsta + c.id);
    if (await pasoElLimite(deEsta)) {
      await soltar();
      return 'limite';
    }
    await crear(c);
    return 'guardada';
  } catch (e) {
    await soltar();
    throw e;
  }
}

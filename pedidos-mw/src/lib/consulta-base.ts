import 'server-only';
import { createHmac } from 'node:crypto';
import { base } from './base';
import { descripcionDe, pedidoDeConsulta, sumarConsulta, type Consulta } from './consulta';
import type { MensajeWa, PedidoWa } from './entrada';
import { almacen } from './entrada-base';
import { origenEnBase, recortar } from './pedidos';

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

// Un contacto descartado que ahora manda el formulario vuelve a ser un cliente. Uno excluido no se lee nunca:
// la consulta entra igual, pero sin el chat, para que sus mensajes no se le sumen.
async function chatDe(c: Consulta): Promise<string | null> {
  const db = base();
  const { data, error } = await db.from('mw_wa_chats').select('motivo').eq('chat', c.chat).maybeSingle();
  falla('leer los excluidos', error);
  if (data?.motivo === 'excluido') return null;
  if (data) falla('levantar el descarte', (await db.from('mw_wa_chats').delete().eq('chat', c.chat).eq('motivo', 'descartado')).error);
  return c.chat;
}

async function anotar(c: Consulta): Promise<void> {
  const db = base();
  const at = new Date().toISOString();
  const chat = await chatDe(c);
  const mensaje: MensajeWa = { id: `web:${c.id}`, chat: c.chat, deSanti: false, tipo: 'web', texto: recortar(descripcionDe(c), 2000), at };
  const sumar = (p: PedidoWa) => almacen.actualizarPedido(p.id, sumarConsulta(p, c, at, nuevoId), mensaje);

  const abierto = chat && (await almacen.pedidoAbierto(chat));
  if (abierto) return sumar(abierto);

  const { data, error } = await db
    .from('mw_pedidos')
    .insert({ ...pedidoDeConsulta(c, chat, at, nuevoId), estado: 'por_confirmar', origen: origenEnBase('web') })
    .select('id')
    .single();
  falla('crear el pedido', error);
  if (!chat) return;
  // Su WhatsApp u otro envío pueden haber creado un pedido en este mismo momento: queda el más viejo, con todo.
  const primero = await almacen.pedidoAbierto(chat);
  if (primero && primero.id !== data!.id) {
    falla('sacar el repetido', (await db.from('mw_pedidos').delete().eq('id', data!.id)).error);
    return sumar(primero);
  }
  await almacen.actualizarPedido(data!.id, {}, mensaje);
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
    await anotar(c);
    return 'guardada';
  } catch (e) {
    await soltar();
    throw e;
  }
}

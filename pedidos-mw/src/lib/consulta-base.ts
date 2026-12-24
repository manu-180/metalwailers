import 'server-only';
import { createHmac } from 'node:crypto';
import { base } from './base';
import { pedidoDeConsulta, type Consulta } from './consulta';
import { claveDeTexto } from './entrada';
import { almacen } from './entrada-base';
import { origenEnBase } from './pedidos';

const POR_CONEXION = 6;
const ENTRE_TODOS = 60;
const HORA = 3_600_000;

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

async function otroConEseTelefono(telefono: string): Promise<string | null> {
  const { data, error } = await base().from('mw_pedidos').select('cliente,telefono,chat').eq('archivado', false).neq('estado', 'entregado').order('created_at', { ascending: false }).limit(400);
  falla('buscar otro pedido de ese teléfono', error);
  return (data ?? []).find((f) => f.chat === telefono || claveDeTexto(f.telefono) === telefono)?.cliente ?? null;
}

async function crear(c: Consulta): Promise<void> {
  const pedido = pedidoDeConsulta(c, await otroConEseTelefono(c.telefono), new Date().toISOString(), () => crypto.randomUUID());
  // El id es el del formulario por dos cosas: de ahí sale el código que manda por WhatsApp (`codigoWeb`), y si la base lo
  // guardó pero se cortó la respuesta, el reintento choca en vez de duplicarlo.
  const { error } = await base().from('mw_pedidos').insert({ id: c.id, ...pedido, estado: 'por_confirmar', origen: origenEnBase('web') });
  if (error?.code !== '23505') falla('crear el pedido', error);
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

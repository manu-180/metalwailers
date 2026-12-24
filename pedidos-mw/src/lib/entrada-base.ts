import 'server-only';
import { base } from './base';
import type { CambiosWa, MensajeWa, PedidoWa } from './entrada';
import { recortar, vinoDeLaWeb } from './pedidos';
import type { Almacen } from './procesar';

type FilaWa = {
  id: string;
  chat: string | null;
  estado: string;
  cliente: string;
  telefono: string;
  descripcion: string;
  tipos: string[];
  etapas: PedidoWa['etapas'];
  presupuesto: number | string | null;
  entrega: string | null;
  historial: PedidoWa['historial'];
  pagos_por_confirmar: PedidoWa['pagosPorConfirmar'];
};

const COLS = 'id,chat,estado,cliente,telefono,descripcion,tipos,etapas,presupuesto,entrega,historial,pagos_por_confirmar';

const aPedidoWa = (f: FilaWa): PedidoWa => ({
  id: f.id,
  chat: f.chat ?? '',
  estado: f.estado,
  cliente: f.cliente,
  telefono: f.telefono,
  descripcion: f.descripcion,
  tipos: f.tipos ?? [],
  etapas: f.etapas ?? [],
  presupuesto: f.presupuesto == null ? null : Number(f.presupuesto),
  entrega: f.entrega,
  historial: f.historial ?? [],
  pagosPorConfirmar: f.pagos_por_confirmar ?? [],
});

const falla = (donde: string, error: { message: string } | null) => {
  if (error) throw new Error(`${donde}: ${error.message}`);
};

async function abiertoDe(chat: string): Promise<FilaWa[]> {
  const { data, error } = await base().from('mw_pedidos').select(COLS).eq('chat', chat).eq('archivado', false).neq('estado', 'entregado').order('created_at').order('id').limit(5);
  falla('leer el pedido del chat', error);
  return (data ?? []) as FilaWa[];
}

async function guardarMensaje(pedidoId: string, m: MensajeWa): Promise<void> {
  const { error } = await base().from('mw_wa_mensajes').upsert({ id: m.id, chat: m.chat, pedido_id: pedidoId, de_santi: m.deSanti, tipo: m.tipo, texto: m.texto, at: m.at }, { onConflict: 'id', ignoreDuplicates: true });
  falla('guardar el mensaje', error);
}

export const almacen: Almacen = {
  async reclamar(id) {
    const db = base();
    const { data, error } = await db.from('mw_wa_vistos').upsert({ id }, { onConflict: 'id', ignoreDuplicates: true }).select('id');
    falla('reclamar el mensaje', error);
    if (Math.random() < 0.02) await db.from('mw_wa_vistos').delete().lt('at', new Date(Date.now() - 7 * 86400000).toISOString());
    return (data ?? []).length > 0;
  },

  async soltar(id) {
    await base().from('mw_wa_vistos').delete().eq('id', id);
  },

  async chatBloqueado(chat) {
    const { data, error } = await base().from('mw_wa_chats').select('chat').eq('chat', chat).maybeSingle();
    falla('leer los excluidos', error);
    return data != null;
  },

  async pedidoAbierto(chat) {
    const [primero] = await abiertoDe(chat);
    return primero ? aPedidoWa(primero) : null;
  },

  async ultimos(pedidoId, n) {
    const { data, error } = await base().from('mw_wa_mensajes').select('de_santi,texto').eq('pedido_id', pedidoId).order('at', { ascending: false }).limit(n);
    falla('leer los mensajes', error);
    return (data ?? []).reverse().map((x) => ({ deSanti: x.de_santi as boolean, texto: x.texto as string }));
  },

  async crearPedido(p, m) {
    const db = base();
    const { data, error } = await db
      .from('mw_pedidos')
      .insert({
        chat: p.chat,
        cliente: p.cliente,
        telefono: p.telefono,
        descripcion: p.descripcion,
        tipos: p.tipos,
        etapas: p.etapas,
        estado: 'por_confirmar',
        presupuesto: p.presupuesto,
        entrega: p.entrega,
        origen: 'whatsapp',
        historial: p.historial,
        pagos_por_confirmar: p.pagosPorConfirmar,
      })
      .select('id')
      .single();
    falla('crear el pedido', error);
    let id = data!.id as string;
    // Dos mensajes del mismo chat pueden llegar a la vez y crear dos pedidos: queda el más viejo.
    const abiertos = await abiertoDe(p.chat);
    if (abiertos.length > 1 && abiertos[0].id !== id) {
      await db.from('mw_pedidos').delete().eq('id', id);
      id = abiertos[0].id;
    }
    await guardarMensaje(id, m);
  },

  // El pedido lleva el id del formulario y el código son sus primeros 8. Va por rango porque un uuid no admite "empieza con".
  async pedidoWeb(codigo) {
    const { data, error } = await base()
      .from('mw_pedidos')
      .select(COLS)
      .gte('id', `${codigo}-0000-0000-0000-000000000000`)
      .lte('id', `${codigo}-ffff-ffff-ffff-ffffffffffff`)
      .is('chat', null)
      .eq('archivado', false)
      .neq('estado', 'entregado');
    falla('buscar el pedido de la web', error);
    const fila = ((data ?? []) as FilaWa[]).find((f) => vinoDeLaWeb(f.historial));
    return fila ? aPedidoWa(fila) : null;
  },

  // Sólo si sigue sin chat: si el mismo código llega de dos números a la vez, se queda con el pedido uno solo.
  async vincular(id, v, m) {
    const { data, error } = await base()
      .from('mw_pedidos')
      .update({ ...v, updated_at: new Date().toISOString() })
      .eq('id', id)
      .is('chat', null)
      .select('id');
    falla('vincular el pedido de la web', error);
    if (!data?.length) return false;
    if (m) await guardarMensaje(id, m);
    return true;
  },

  async actualizarPedido(id, c: CambiosWa & { cliente?: string }, m) {
    const db = base();
    const fila: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (c.descripcion !== undefined) fila.descripcion = c.descripcion;
    if (c.tipos !== undefined) fila.tipos = c.tipos;
    if (c.etapas !== undefined) fila.etapas = c.etapas;
    if (c.presupuesto !== undefined) fila.presupuesto = c.presupuesto;
    if (c.entrega !== undefined) fila.entrega = c.entrega;
    if (c.historial !== undefined) fila.historial = c.historial;
    if (c.pagosPorConfirmar !== undefined) fila.pagos_por_confirmar = c.pagosPorConfirmar;
    if (c.cliente !== undefined) fila.cliente = c.cliente;
    const { error } = await db.from('mw_pedidos').update(fila).eq('id', id);
    falla('actualizar el pedido', error);
    if (m) await guardarMensaje(id, m);
  },

  async guardarConexion(estado, motivo) {
    const tabla = base().from('mw_wa_conexion');
    const fila = { estado, motivo, at: new Date().toISOString() };
    // La fila existe sólo si alguna vez se conectó: un QR que venció sin escanear también avisa "close"
    // y no puede hacer que el panel diga que se cayó algo que nunca se vinculó.
    const { error } = estado === 'open' ? await tabla.upsert({ id: true, ...fila }, { onConflict: 'id' }) : await tabla.update(fila).eq('id', true);
    falla('guardar la conexión', error);
  },
};

export async function listarExcluidos(): Promise<{ chat: string; nombre: string }[]> {
  const { data, error } = await base().from('mw_wa_chats').select('chat,nombre').eq('motivo', 'excluido').order('created_at');
  falla('leer los excluidos', error);
  return (data ?? []) as { chat: string; nombre: string }[];
}

export async function excluirChat(chat: string, nombre: string): Promise<void> {
  const db = base();
  const { error } = await db.from('mw_wa_chats').upsert({ chat, nombre: recortar(nombre, 60), motivo: 'excluido' }, { onConflict: 'chat' });
  falla('excluir el chat', error);
}

export async function quitarExcluido(chat: string): Promise<void> {
  const { error } = await base().from('mw_wa_chats').delete().eq('chat', chat).eq('motivo', 'excluido');
  falla('quitar el excluido', error);
}

export async function ultimaConexion(): Promise<{ estado: string; motivo: string | null; at: string } | null> {
  const { data } = await base().from('mw_wa_conexion').select('estado,motivo,at').eq('id', true).maybeSingle();
  return (data as { estado: string; motivo: string | null; at: string } | null) ?? null;
}

export async function olvidarConexion(): Promise<void> {
  await base().from('mw_wa_conexion').delete().eq('id', true);
}

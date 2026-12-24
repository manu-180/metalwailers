import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { ESTADOS, diasEntre, hoyEnArgentina, origenDe, origenEnBase, reabrirComprobante, recortar, resolverPagoPendiente, sumarDias, type Estado, type Etapa, type Movimiento, type Pago, type PagoPendiente, type Pedido } from './pedidos';

export type Fila = {
  id: string;
  numero: number;
  cliente: string;
  telefono: string;
  descripcion: string;
  tipos: string[];
  etapas: Etapa[];
  estado: string;
  estado_antes: string | null;
  motivo: string | null;
  presupuesto: number | string | null;
  pagos: Pago[];
  pagos_por_confirmar: PagoPendiente[];
  entrega: string | null;
  origen: string;
  chat: string | null;
  historial: Movimiento[];
  archivado: boolean;
  es_demo: boolean;
  demo_base: string | null;
  created_at: string;
};

const COLUMNAS = 'id,numero,cliente,telefono,descripcion,tipos,etapas,estado,estado_antes,motivo,presupuesto,pagos,pagos_por_confirmar,entrega,origen,chat,historial,archivado,es_demo,demo_base,created_at';

export function base() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) throw new Error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}

const esEstado = (x: string | null): x is Estado => x != null && (ESTADOS as readonly string[]).includes(x);

function aPedido(f: Fila): Pedido {
  return {
    id: f.id,
    numero: f.numero,
    cliente: f.cliente,
    telefono: f.telefono,
    descripcion: f.descripcion,
    tipos: f.tipos ?? [],
    etapas: f.etapas ?? [],
    estado: esEstado(f.estado) ? f.estado : 'pendiente',
    estadoAntes: esEstado(f.estado_antes) ? f.estado_antes : null,
    motivo: f.motivo,
    presupuesto: f.presupuesto == null ? null : Number(f.presupuesto),
    pagos: f.pagos ?? [],
    pagosPorConfirmar: f.pagos_por_confirmar ?? [],
    entrega: f.entrega,
    origen: origenDe(f.origen, f.historial ?? []),
    historial: f.historial ?? [],
    archivado: f.archivado,
    creado: f.created_at,
  };
}

const correr = (iso: string, dias: number) => new Date(Date.parse(iso) + dias * 86400000).toISOString();

// Los pedidos de prueba se sembraron con fechas relativas a un día: se corren al día de hoy
// para que "para hoy" y "atrasado" sigan teniendo sentido cuando Santi lo abra otro día.
async function demoAlDia(filas: Fila[], hoy: string): Promise<Fila[]> {
  const viejas = filas.filter((f) => f.es_demo && f.demo_base && f.demo_base < hoy);
  if (viejas.length === 0) return filas;
  const corridas = new Map<string, Fila>();
  for (const f of viejas) {
    const d = diasEntre(f.demo_base!, hoy);
    corridas.set(f.id, {
      ...f,
      demo_base: hoy,
      entrega: f.entrega ? sumarDias(f.entrega, d) : null,
      created_at: correr(f.created_at, d),
      etapas: f.etapas.map((e) => ({ ...e, hechaEl: e.hechaEl ? correr(e.hechaEl, d) : null })),
      pagos: f.pagos.map((p) => ({ ...p, fecha: sumarDias(p.fecha, d) })),
      historial: f.historial.map((m) => ({ ...m, at: correr(m.at, d) })),
    });
  }
  const db = base();
  await Promise.all(
    [...corridas.values()].map((f) =>
      db
        .from('mw_pedidos')
        .update({ demo_base: f.demo_base, entrega: f.entrega, created_at: f.created_at, etapas: f.etapas, pagos: f.pagos, historial: f.historial })
        .eq('id', f.id)
        .eq('demo_base', viejas.find((v) => v.id === f.id)!.demo_base!),
    ),
  );
  return filas.map((f) => corridas.get(f.id) ?? f);
}

export async function traerPedidos(): Promise<{ pedidos: Pedido[]; hoy: string; demo: boolean }> {
  const hoy = hoyEnArgentina();
  const desde = sumarDias(hoy, -45);
  // Lo que está por confirmar va aparte y con su propio tope: a la web le puede escribir cualquiera, y en una sola lista
  // una tanda de consultas falsas dejaría afuera los pedidos en curso.
  const vivos = () => base().from('mw_pedidos').select(COLUMNAS).eq('archivado', false).order('created_at', { ascending: false });
  const listas = await Promise.all([
    vivos().eq('estado', 'por_confirmar').limit(100),
    vivos().neq('estado', 'por_confirmar').or(`estado.neq.entregado,updated_at.gte.${desde}`).limit(400),
  ]);
  for (const { error } of listas) if (error) throw new Error(`No se pudieron leer los pedidos: ${error.message}`);
  const leidas = listas.flatMap(({ data }) => (data ?? []) as Fila[]).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const filas = await demoAlDia(leidas, hoy);
  return { pedidos: filas.map(aPedido), hoy, demo: filas.some((f) => f.es_demo) };
}

export async function guardarPedido(p: Omit<Pedido, 'pagosPorConfirmar'>): Promise<void> {
  const db = base();
  const fila = {
    id: p.id,
    cliente: p.cliente,
    telefono: p.telefono,
    descripcion: p.descripcion,
    tipos: p.tipos,
    etapas: p.etapas,
    estado: p.estado,
    estado_antes: p.estadoAntes,
    motivo: p.motivo,
    presupuesto: p.presupuesto,
    pagos: p.pagos,
    entrega: p.entrega,
    origen: origenEnBase(p.origen),
    historial: p.historial,
    archivado: p.archivado,
    updated_at: new Date().toISOString(),
  };
  // `chat` y `pagos_por_confirmar` los escribe sólo el servidor: el navegador no los manda y acá no se pisan.
  const { data } = await db.from('mw_pedidos').select('chat,archivado,origen,historial').eq('id', p.id).maybeSingle();
  const { error } = await db.from('mw_pedidos').upsert(fila, { onConflict: 'id' });
  if (error) throw new Error(`No se pudo guardar el pedido: ${error.message}`);
  const antes = data as Pick<Fila, 'chat' | 'archivado' | 'origen' | 'historial'> | null;
  if (!antes) return;
  const { chat } = antes;
  const deLaWeb = origenDe(antes.origen, antes.historial) === 'web';
  if (p.archivado && !antes.archivado && p.estado === 'por_confirmar' && (chat || deLaWeb)) {
    // "No es un pedido": no queda nada de lo que escribió. Si vino por WhatsApp, además el chat queda como personal
    // para siempre; si usó el formulario de la web no, porque le estaba escribiendo al taller.
    if (chat && !deLaWeb) await db.from('mw_wa_chats').upsert({ chat, nombre: recortar(p.cliente, 60), motivo: 'descartado' }, { onConflict: 'chat', ignoreDuplicates: true });
    await db.from('mw_wa_mensajes').delete().eq('pedido_id', p.id);
    await db.from('mw_pedidos').update({ descripcion: '', historial: [], pagos_por_confirmar: [] }).eq('id', p.id);
  } else if (chat && !p.archivado && antes.archivado) {
    await db.from('mw_wa_chats').delete().eq('chat', chat).eq('motivo', 'descartado');
  }
}

async function cambiarPagos(pedidoId: string, cambio: (p: Pedido) => Pedido): Promise<boolean> {
  const db = base();
  const { data, error } = await db.from('mw_pedidos').select(COLUMNAS).eq('id', pedidoId).maybeSingle();
  if (error || !data) return false;
  const antes = aPedido(data as Fila);
  const despues = cambio(antes);
  if (despues === antes) return true;
  const { error: e2 } = await db
    .from('mw_pedidos')
    .update({ pagos: despues.pagos, pagos_por_confirmar: despues.pagosPorConfirmar, historial: despues.historial, updated_at: new Date().toISOString() })
    .eq('id', pedidoId);
  if (e2) throw new Error(`No se pudo resolver el pago: ${e2.message}`);
  return true;
}

export const resolverPago = (pedidoId: string, pagoId: string, confirmar: boolean) => cambiarPagos(pedidoId, (p) => resolverPagoPendiente(p, pagoId, confirmar, new Date().toISOString()));

export const reabrirPago = (pedidoId: string, pendiente: PagoPendiente) => cambiarPagos(pedidoId, (p) => reabrirComprobante(p, pendiente, new Date().toISOString()));

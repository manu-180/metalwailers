'use server';

import { headers } from 'next/headers';
import { z } from 'zod';
import { guardarPedido, reabrirPago, resolverPago } from '@/lib/base';
import { claveDeTexto } from '@/lib/entrada';
import { excluirChat, listarExcluidos, quitarExcluido } from '@/lib/entrada-base';
import { ipDe, olvidarPruebas, puedeProbarClave } from '@/lib/limites';
import { ESTADOS, TOPE_DESCRIPCION, linkWhatsApp, type PagoPendiente, type Pedido } from '@/lib/pedidos';
import { desvincularWhatsApp, estadoWhatsApp, vincularWhatsApp, type Vinculo } from '@/lib/whatsapp';
import { abrirSesion, cerrarSesion, claveCorrecta, haySesion } from '@/lib/sesion';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const monto = z.number().finite().min(0).max(1e11);

const esquema = z.object({
  id: z.uuid(),
  numero: z.number().nullable(),
  cliente: z.string().trim().min(1).max(120),
  telefono: z.string().max(40),
  descripcion: z.string().max(TOPE_DESCRIPCION),
  tipos: z.array(z.string().max(30)).max(12),
  etapas: z.array(z.object({ id: z.string().max(40), nombre: z.string().trim().min(1).max(60), hecha: z.boolean(), hechaEl: z.string().max(40).nullable() })).max(20),
  estado: z.enum(ESTADOS),
  estadoAntes: z.enum(ESTADOS).nullable(),
  motivo: z.string().max(200).nullable(),
  presupuesto: monto.nullable(),
  pagos: z.array(z.object({ id: z.string().max(40), monto, fecha, medio: z.string().max(30) })).max(60),
  entrega: fecha.nullable(),
  origen: z.enum(['manual', 'whatsapp', 'web']),
  historial: z.array(z.object({ at: z.string().max(40), que: z.string().max(200) })).max(60),
  archivado: z.boolean(),
  creado: z.string().max(40),
});

export async function guardar(pedido: Pedido): Promise<{ ok: boolean }> {
  if (!(await haySesion())) return { ok: false };
  const leido = esquema.safeParse(pedido);
  if (!leido.success || (leido.data.estado === 'frenado' && !leido.data.motivo)) return { ok: false };
  try {
    await guardarPedido(leido.data);
    return { ok: true };
  } catch (e) {
    console.error('[pedidos] no se guardó', e);
    return { ok: false };
  }
}

export async function entrar(clave: string): Promise<{ ok: boolean; espera?: true }> {
  await new Promise((r) => setTimeout(r, 350));
  const ip = ipDe(await headers());
  if (!(await puedeProbarClave(ip))) return { ok: false, espera: true };
  if (typeof clave !== 'string' || clave.length > 80 || !claveCorrecta(clave)) return { ok: false };
  await olvidarPruebas(ip);
  await abrirSesion();
  return { ok: true };
}

export async function salir(): Promise<void> {
  await cerrarSesion();
}

export async function resolverComprobante(pedidoId: string, pagoId: string, confirmar: boolean): Promise<{ ok: boolean }> {
  if (!(await haySesion()) || !z.uuid().safeParse(pedidoId).success || typeof pagoId !== 'string' || pagoId.length > 40) return { ok: false };
  try {
    return { ok: await resolverPago(pedidoId, pagoId, confirmar === true) };
  } catch (e) {
    console.error('[pedidos] no se resolvió el comprobante', e);
    return { ok: false };
  }
}

const comprobante = z.object({ id: z.string().max(40), monto, fecha, banco: z.string().max(60).nullable() });

export async function reabrirComprobante(pedidoId: string, pendiente: PagoPendiente): Promise<{ ok: boolean }> {
  const leido = comprobante.safeParse(pendiente);
  if (!(await haySesion()) || !z.uuid().safeParse(pedidoId).success || !leido.success) return { ok: false };
  try {
    return { ok: await reabrirPago(pedidoId, leido.data) };
  } catch (e) {
    console.error('[pedidos] no se reabrió el comprobante', e);
    return { ok: false };
  }
}

export type Excluido = { chat: string; nombre: string };

export async function excluidos(): Promise<{ ok: boolean; lista: Excluido[] }> {
  if (!(await haySesion())) return { ok: false, lista: [] };
  try {
    return { ok: true, lista: await listarExcluidos() };
  } catch (e) {
    console.error('[whatsapp] no se leyeron los excluidos', e);
    return { ok: false, lista: [] };
  }
}

export async function excluirContacto(telefono: string, nombre: string): Promise<{ ok: boolean; lista: Excluido[] }> {
  if (!(await haySesion()) || typeof telefono !== 'string' || telefono.length > 40) return { ok: false, lista: [] };
  const chat = claveDeTexto(telefono);
  if (!chat) return { ok: false, lista: [] };
  try {
    await excluirChat(chat, typeof nombre === 'string' ? nombre.trim() : '');
    return { ok: true, lista: await listarExcluidos() };
  } catch (e) {
    console.error('[whatsapp] no se excluyó', e);
    return { ok: false, lista: [] };
  }
}

export async function dejarDeExcluir(chat: string): Promise<{ ok: boolean; lista: Excluido[] }> {
  if (!(await haySesion()) || typeof chat !== 'string' || chat.length > 40) return { ok: false, lista: [] };
  try {
    await quitarExcluido(chat);
    return { ok: true, lista: await listarExcluidos() };
  } catch (e) {
    console.error('[whatsapp] no se quitó el excluido', e);
    return { ok: false, lista: [] };
  }
}

const SIN_WA: Vinculo = { estado: 'sin_vincular', numero: null, qr: null, codigo: null };

export async function whatsapp(): Promise<{ ok: boolean } & Vinculo> {
  if (!(await haySesion())) return { ok: false, ...SIN_WA };
  try {
    return { ok: true, ...(await estadoWhatsApp()) };
  } catch (e) {
    console.error('[whatsapp] no se pudo leer el estado', e);
    return { ok: false, ...SIN_WA };
  }
}

export async function conectarWhatsApp(telefono?: string): Promise<{ ok: boolean } & Vinculo> {
  if (!(await haySesion())) return { ok: false, ...SIN_WA };
  let numero: string | undefined;
  if (telefono !== undefined) {
    numero = (typeof telefono === 'string' && telefono.length <= 40 ? linkWhatsApp(telefono) : null)?.split('/').pop();
    if (!numero) return { ok: false, ...SIN_WA };
  }
  try {
    return { ok: true, ...(await vincularWhatsApp(numero)) };
  } catch (e) {
    console.error('[whatsapp] no se pudo vincular', e);
    return { ok: false, ...SIN_WA };
  }
}

export async function desconectarWhatsApp(): Promise<{ ok: boolean }> {
  if (!(await haySesion())) return { ok: false };
  try {
    await desvincularWhatsApp();
    return { ok: true };
  } catch (e) {
    console.error('[whatsapp] no se pudo desvincular', e);
    return { ok: false };
  }
}

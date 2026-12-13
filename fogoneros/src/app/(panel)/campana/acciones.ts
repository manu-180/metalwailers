'use server';

import { z } from 'zod';
import type { Resultado } from '@/app/(panel)/acciones';
import { hoyAR } from '@/lib/periodo';
import type { Aporte } from '@/lib/pauta/resumen';
import { exigirEquipo } from '@/lib/sesion';
import { supabaseAdmin } from '@/lib/supabase/admin';

const COLUMNAS = 'id,fecha,monto,destino';

// La plata la anota sólo quien maneja la publicidad; el resto del equipo la ve.
async function exigirManuel() {
  const sesion = await exigirEquipo();
  if (!sesion.ok) return sesion;
  if (sesion.nombre !== 'Manuel') return { ok: false as const, error: 'Sólo Manuel puede anotar la plata.' };
  return sesion;
}

const Nuevo = z.object({
  id: z.uuid().optional(),
  fecha: z.iso.date(),
  monto: z.number().positive().max(100_000_000),
  destino: z.enum(['meta', 'mercadolibre']),
});

export async function anotarAporte(datos: z.input<typeof Nuevo>): Promise<Resultado<{ aporte: Aporte }>> {
  const valor = Nuevo.safeParse(datos);
  if (!valor.success || valor.data.fecha > hoyAR()) return { ok: false, error: 'Revisá la fecha y el monto.' };
  const sesion = await exigirManuel();
  if (!sesion.ok) return sesion;
  const { data, error } = await supabaseAdmin().from('fg_pauta_aportes').insert(valor.data).select(COLUMNAS).single();
  if (error) return { ok: false, error: 'No pudimos anotarlo. Probá de nuevo.' };
  return { ok: true, aporte: data as Aporte };
}

export async function borrarAporte(id: string): Promise<Resultado> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: 'No entendimos el pedido.' };
  const sesion = await exigirManuel();
  if (!sesion.ok) return sesion;
  const { error } = await supabaseAdmin().from('fg_pauta_aportes').delete().eq('id', id);
  return error ? { ok: false, error: 'No pudimos borrarlo. Probá de nuevo.' } : { ok: true };
}

const Interes = z.number().min(0).max(100).nullable();

export async function guardarInteres(pct: number | null): Promise<Resultado> {
  const valor = Interes.safeParse(pct);
  if (!valor.success) return { ok: false, error: 'Revisá los dos montos.' };
  const sesion = await exigirManuel();
  if (!sesion.ok) return sesion;
  const { error } = await supabaseAdmin().from('fg_pauta_estado').update({ recargo_pct: valor.data }).eq('id', 1);
  return error ? { ok: false, error: 'No pudimos guardarlo. Probá de nuevo.' } : { ok: true };
}

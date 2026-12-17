// Decide y escribe, sin mandar ni guardar, el seguimiento de charlas reales quietas: para
// revisar el tono antes de publicar un cambio de bot/seguimiento-pedido.ts.
//
//   envkit run -p fogoneros-mw -- npx -y tsx scripts/eval-seguimiento.mts [--charlas 8] [--n 0] [--chats id1,id2] [--repetir 1]
// Simula que pasó el plazo real (2, 2 o 7 días) desde el último mensaje.

import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { armarPedidoSeguimiento, leerDecision, pideQueNoInsistan } from '../src/lib/bot/seguimiento-pedido';
import { pulir } from '../src/lib/bot/pulir';
import type { Mensaje } from '../src/lib/tipos';

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1]! : d;
};
const n = Number(arg('n', '0'));
const elegidos = arg('chats', '').split(',').filter(Boolean);
const repetir = Number(arg('repetir', '1'));
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const ia = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const { data: recientes, error } = await db
  .from('fg_chats')
  .select('id, productos_enviados')
  .order('ultimo_at', { ascending: false })
  .limit(elegidos.length ? 1000 : Number(arg('charlas', '8')));
if (error) throw error;
const chats = (recientes ?? []).filter((c) => !elegidos.length || elegidos.some((e) => c.id.startsWith(e)));
const [{ data: contexto }, { data: notas }] = await Promise.all([
  db.from('fg_contexto').select('titulo, contenido').eq('activo', true).order('orden'),
  db.from('fg_notas').select('por_que, como').eq('activa', true).limit(40),
]);

for (const chat of chats.flatMap((c) => Array<typeof c>(repetir).fill(c))) {
  const { data } = await db.from('fg_mensajes').select('*').eq('chat_id', chat.id).order('creado', { ascending: false }).limit(30);
  const mensajes = ((data ?? []) as Mensaje[]).reverse();
  const corte = pideQueNoInsistan(mensajes);
  if (corte) console.log(`\n■ ${chat.id.slice(0, 8)} → sin preguntarle al modelo: no_insistir, ${corte}`);
  if (corte && !elegidos.length) continue;
  if (!mensajes.length) continue;
  const ahora = new Date(Date.parse(mensajes.at(-1)!.creado) + [2, 2, 7][n]! * 86_400_000);
  const pedido = armarPedidoSeguimiento({ n, mensajes, contexto: contexto ?? [], notas: notas ?? [], enviados: chat.productos_enviados ?? [], ahora });
  if (!pedido) continue;
  const { modelo, esfuerzo, ...resto } = pedido;
  const r = await ia.beta.messages.create({ model: modelo, max_tokens: 4000, output_config: { effort: esfuerzo }, tool_choice: { type: 'auto' }, ...resto });
  const x = leerDecision(r as never);
  const ultimos = mensajes.slice(-5).map((m) => `${m.autor}: ${(m.transcripcion || m.texto || `[${m.tipo}]`).slice(0, 110)}`).join('\n    ');
  const salida = !x ? '(falló)' : x.accion === 'enviar' ? `[${x.clave}] ${pulir(x.mensaje)}` : `${x.accion}: ${x.motivo}`;
  console.log(`\n■ ${chat.id.slice(0, 8)}\n    ${ultimos}\n  → ${salida}`);
}

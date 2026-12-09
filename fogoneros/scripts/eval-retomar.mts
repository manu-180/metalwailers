// Escribe, sin mandar ni guardar, el mensaje de retomar para charlas reales: para revisar el
// tono antes de publicar un cambio de armarPedidoRetomar.
//
//   envkit run -p fogoneros-mw -- npx -y tsx scripts/eval-retomar.mts [--charlas 5] [--nota "texto"]

import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { armarPedidoRetomar, leerDecisionRetomar } from '../src/lib/bot/seguimiento-pedido';
import type { Mensaje } from '../src/lib/tipos';

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1]! : d;
};
const nota = arg('nota', '') || null;
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const ia = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const { data: chats, error } = await db
  .from('fg_chats')
  .select('id, nombre')
  .not('origen', 'is', null)
  .order('ultimo_at', { ascending: false })
  .limit(Number(arg('charlas', '5')));
if (error) throw error;
const [{ data: contexto }, { data: notas }] = await Promise.all([
  db.from('fg_contexto').select('titulo, contenido').eq('activo', true).order('orden'),
  db.from('fg_notas').select('por_que, como').eq('activa', true).limit(40),
]);

for (const chat of chats ?? []) {
  const { data } = await db.from('fg_mensajes').select('*').eq('chat_id', chat.id).order('creado', { ascending: false }).limit(30);
  const mensajes = ((data ?? []) as Mensaje[]).reverse();
  const pedido = armarPedidoRetomar({ mensajes, contexto: contexto ?? [], notas: notas ?? [], ahora: new Date(), nota });
  if (!pedido) continue;
  const { modelo, esfuerzo, ...resto } = pedido;
  const r = await ia.beta.messages.create({ model: modelo, max_tokens: 4000, output_config: { effort: esfuerzo }, tool_choice: { type: 'auto' }, ...resto });
  const x = leerDecisionRetomar(r as never);
  const ultimos = mensajes.slice(-4).map((m) => `${m.autor}: ${(m.transcripcion || m.texto || `[${m.tipo}]`).slice(0, 110)}`).join('\n    ');
  console.log(`\n── ${chat.nombre}\n    ${ultimos}\n  → ${!x ? '(falló)' : x.accion === 'enviar' ? x.mensaje : `ahora_no: ${x.motivo}`}`);
}

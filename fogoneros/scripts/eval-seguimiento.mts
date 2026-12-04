// Escribe, sin mandar, el seguimiento que saldría hoy en charlas reales donde el último en
// hablar fue el bot: para revisar el tono antes de publicar un cambio de bloqueSeguimiento.
//
//   envkit run -p fogoneros-mw -- npx tsx scripts/eval-seguimiento.mts [--charlas 6] [--n 0]

import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { armarHistorial } from '../src/lib/bot/historial';
import { armarSystem, bloqueTurno, herramientas, soloFotos } from '../src/lib/bot/prompt';
import { interpretarRespuesta } from '../src/lib/bot/respuesta';
import type { Mensaje } from '../src/lib/tipos';

const arg = (n: string, d: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1]! : d;
};
const cuantas = Number(arg('charlas', '6'));
const n = Number(arg('n', '0'));
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const ia = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const { data: chats, error: errorChats } = await db
  .from('fg_chats')
  .select('id, productos_enviados, ultimo_autor, bot_activo')
  .eq('ultimo_autor', 'bot')
  .eq('bot_activo', true)
  .order('ultimo_at', { ascending: false })
  .limit(cuantas);
if (errorChats) throw errorChats;
console.log('chats', chats?.length);
const [{ data: contexto }, { data: notas }, { data: prods }] = await Promise.all([
  db.from('fg_contexto').select('titulo, contenido').eq('activo', true).order('orden'),
  db.from('fg_notas').select('por_que, como').eq('activa', true).limit(40),
  db.from('fg_productos').select('clave, nombre').eq('activo', true).order('orden'),
]);

for (const chat of chats ?? []) {
  const { data } = await db.from('fg_mensajes').select('*').eq('chat_id', chat.id).order('creado', { ascending: false }).limit(30);
  const mensajes = ((data ?? []) as Mensaje[]).reverse();
  const historial = armarHistorial(mensajes);
  if (historial.at(-1)?.role !== 'assistant') { console.log('salteo', chat.id.slice(0, 8), historial.at(-1)?.role); continue; }
  const enviados: string[] = chat.productos_enviados ?? [];
  const disponibles = (prods ?? []).filter((p) => !enviados.includes(p.clave));
  const pedido = {
    model: 'claude-haiku-5-5',
    max_tokens: 1024,
    system: [...armarSystem(contexto ?? [], notas ?? []), bloqueTurno({ ahora: new Date(), primerContacto: false, saludo: null, audioMandado: false, productosEnviados: enviados, seguimiento: n })],
    messages: [...historial, { role: 'user', content: [{ type: 'text', text: `[Seguimiento ${n + 1}: la persona no contestó. Escribile vos para retomar la venta.]` }] }],
    tools: soloFotos(herramientas(disponibles)),
  } as Anthropic.Beta.MessageCreateParamsNonStreaming;
  const r = await ia.beta.messages.create(pedido);
  const x = interpretarRespuesta(r as never);
  // Igual que conTextoSiFalta (bot/completar.ts), que no se puede importar fuera de Next.
  if (x.partes.length === 0 && x.productos.length > 0) {
    const llamadas = r.content.filter((b) => b.type === 'tool_use') as Anthropic.Beta.BetaToolUseBlock[];
    const r2 = await ia.beta.messages.create({
      ...pedido,
      messages: [...pedido.messages, { role: 'assistant', content: r.content as never }, { role: 'user', content: llamadas.map((l) => ({ type: 'tool_result' as const, tool_use_id: l.id, content: 'Listo: lo que pediste sale después de tu mensaje. Ahora escribí el mensaje para la persona, sin volver a llamar herramientas.' })) }],
    });
    x.partes = interpretarRespuesta({ stop_reason: r2.stop_reason, content: r2.content.filter((b) => b.type === 'text') } as never).partes;
  }
  const ultimos = mensajes.slice(-4).map((m) => `${m.autor}: ${(m.transcripcion || m.texto || `[${m.tipo}]`).slice(0, 110)}`).join('\n    ');
  console.log(`\n■ ${chat.id.slice(0, 8)}\n    ${ultimos}\n  → ${x.partes.join(' / ') || '(silencio)'}${x.productos.length ? ` [fotos: ${x.productos}]` : ''}${x.perdidoMotivo ? ` [perdido]` : ''}${x.pasarMotivo ? ' [pasa]' : ''}`);
}

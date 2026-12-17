// Corre, sin guardar nada, la relectura de charlas reales (interés, venta cerrada y reseña):
// vendidas contra no vendidas, para revisar la detección antes de publicar un cambio en interes.ts.
//
//   envkit run -p fogoneros-mw -- npx -y tsx --conditions=react-server scripts/eval-lectura.mts [--charlas 8]

import { createClient } from '@supabase/supabase-js';
import { pedirRespuesta } from '../src/lib/anthropic';
import { HERRAMIENTA, interpretarLectura, SISTEMA, transcribirCharla } from '../src/lib/bot/interes';
import type { Mensaje } from '../src/lib/tipos';

const i = process.argv.indexOf('--charlas');
const n = i >= 0 ? Number(process.argv[i + 1]) : 8;
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

async function chats(vendidas: boolean) {
  const q = db.from('fg_chats').select('id, nombre, venta_at').order('ultimo_at', { ascending: false }).limit(n);
  const { data, error } = await (vendidas ? q.not('venta_at', 'is', null) : q.is('venta_at', null).eq('interes', 'negociando'));
  if (error) throw error;
  return data ?? [];
}

let aciertos = 0;
let total = 0;
for (const chat of [...(await chats(true)), ...(await chats(false))]) {
  const { data } = await db.from('fg_mensajes').select('autor, tipo, texto, transcripcion').eq('chat_id', chat.id).neq('estado', 'error').order('creado', { ascending: false }).limit(40);
  const mensajes = ((data ?? []) as Mensaje[]).reverse();
  const r = await pedirRespuesta({
    system: [{ type: 'text', text: SISTEMA }],
    messages: [{ role: 'user', content: `<charla>\n${transcribirCharla(mensajes)}\n</charla>` }],
    tools: [HERRAMIENTA],
    forzar: HERRAMIENTA.name,
  });
  const x = interpretarLectura(r.content);
  const vendida = Boolean(chat.venta_at);
  total++;
  if (x && x.ventaCerrada === vendida) aciertos++;
  console.log(`${vendida ? 'VENDIDA   ' : 'negociando'} ${x?.ventaCerrada ? 'cerrada' : '-------'} reseña:${x?.pedirResena ? 'sí' : 'no'} · ${x?.ventaMotivo ?? x?.motivo ?? '(falló)'}`);
}
console.log(`\nventa cerrada acertada en ${aciertos} de ${total}`);

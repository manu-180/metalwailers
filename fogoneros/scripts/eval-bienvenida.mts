// Primer contacto con los flyers de bienvenida: qué contesta el bot a mensajes de entrada típicos.
// No manda nada ni escribe en la base. Centavos con Haiku.
//
//   envkit run -- npx tsx scripts/eval-bienvenida.mts

import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { armarSystem, bloqueTurno, herramientas } from '../src/lib/bot/prompt';
import { interpretarRespuesta } from '../src/lib/bot/respuesta';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const ia = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODELO = process.env.BOT_MODELO ?? 'claude-haiku-5-5';

const ENTRADAS = [
  'Hola! Quiero precios y medidas del fogonero',
  'Hola',
  'vengo de la web, quiero info del carretón',
  'Hola, hacen envíos a Córdoba?',
  'buenas, somos 12 en casa, cuál me conviene?',
  'cuanto sale el de 80?',
];

const { data: contexto } = await db.from('fg_contexto').select('titulo, contenido').eq('activo', true).order('orden');
const { data: catalogo } = await db.from('fg_productos').select('clave, nombre').eq('activo', true).order('orden');
const saludo = 'Hola Juan, como estas? Gracias por escribirle a Fogoneros MW. Te dejo un audio cortito de Santi, el dueño, con lo que hace distintos a nuestros fogoneros';

for (const entrada of ENTRADAS) {
  const r = await ia.beta.messages.create({
    model: MODELO,
    max_tokens: 4000,
    output_config: { effort: 'medium' },
    system: [...armarSystem(contexto ?? [], []), bloqueTurno({ ahora: new Date(), primerContacto: true, saludo, audioMandado: true, flyersMandados: true })],
    messages: [{ role: 'user', content: entrada }],
    tools: herramientas(catalogo ?? []),
  });
  const x = interpretarRespuesta(r);
  if (!x.partes.length) console.log("   (crudo)", JSON.stringify(r.content).slice(0, 400));
  console.log(`\n> ${entrada}\n< ${x.partes.join(' / ')}${x.productos.length ? `  [fotos: ${x.productos.join(', ')}]` : ''}${x.pasarMotivo ? `  [pasa: ${x.pasarMotivo}]` : ''}`);
}

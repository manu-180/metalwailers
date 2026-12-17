// Primer contacto con los flyers de bienvenida: qué contesta el bot a mensajes de entrada típicos.
// No manda nada ni escribe en la base. Centavos con Haiku.
//
//   envkit run -- npx tsx scripts/eval-bienvenida.mts [--repetir 1]

import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { armarSystem, bloqueTurno, herramientas } from '../src/lib/bot/prompt';
import { completarRespuesta, type Pedido } from '../src/lib/bot/completar';
import { pulir } from '../src/lib/bot/pulir';
import { interpretarRespuesta } from '../src/lib/bot/respuesta';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const ia = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODELO = process.env.BOT_MODELO ?? 'claude-haiku-5-5';

const iRepetir = process.argv.indexOf('--repetir');
const repetir = iRepetir >= 0 ? Number(process.argv[iRepetir + 1]) : 1;

const ENTRADAS = [
  'Info',
  'me pasas valor',
  'cuanto sale',
  'Buenas, quiero saber si hacen factura A',
  'Hola! Quiero precios y medidas del fogonero',
  'Hola',
  'vengo de la web, quiero info del carretón',
  'Hola, hacen envíos a Córdoba?',
  'buenas, somos 12 en casa, cuál me conviene?',
  'cuanto sale el de 80?',
];

const { data: contexto } = await db.from('fg_contexto').select('titulo, contenido').eq('activo', true).order('orden');
const { data: notas } = await db.from('fg_notas').select('por_que, como').eq('activa', true).limit(40);
const { data: catalogo } = await db.from('fg_productos').select('clave, nombre').eq('activo', true).order('orden');
const saludo = 'Hola Juan, como estas? Gracias por escribirle a Fogoneros MW';

const pedir = (pedido: Pedido) => ia.beta.messages.create({ model: MODELO, max_tokens: 4000, output_config: { effort: 'medium' }, ...pedido });

for (const entrada of ENTRADAS) {
  let pasesCrudos = 0;
  const salidas = new Map<string, number>();
  for (let i = 0; i < repetir; i++) {
    const ahora = new Date();
    const pedido: Pedido = {
      system: [...armarSystem(contexto ?? [], notas ?? []), bloqueTurno({ ahora, primerContacto: true, saludo, audioMandado: true, flyersMandados: true, conPase: true })],
      messages: [{ role: 'user', content: entrada }],
      tools: herramientas(catalogo ?? []),
    };
    const primera = await pedir(pedido);
    if (interpretarRespuesta(primera).pasarMotivo) pasesCrudos++;
    const x = await completarRespuesta(pedir, pedido, primera, { ahora, primerContacto: true, flyersMandados: true, escrito: [entrada] });
    const salida = `${x.partes.map((p) => pulir(p)).join(' / ')}${x.productos.length ? `  [fotos: ${x.productos.join(', ')}]` : ''}${x.pasarMotivo ? `  [pasa: ${x.pasarMotivo}]` : ''}`;
    salidas.set(salida, (salidas.get(salida) ?? 0) + 1);
  }
  console.log(`\n> ${entrada}   (el modelo quiso pasarla ${pasesCrudos} de ${repetir})`);
  for (const [salida, veces] of salidas) console.log(`< x${veces} ${salida}`);
}

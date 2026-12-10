// La foto del showroom (pedido de Santi 09/12): sale cuando preguntan quiénes somos, dónde
// estamos o si pueden ir a ver, y no cuando preguntan otra cosa. No manda nada ni escribe en la base.
// Sale con código 1 si alguna charla no da lo esperado. Centavos con Haiku.
//
//   envkit run -- npx tsx scripts/eval-showroom.mts

import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { armarSystem, bloqueTurno, herramientas } from '../src/lib/bot/prompt';
import { interpretarRespuesta } from '../src/lib/bot/respuesta';

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const ia = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODELO = process.env.BOT_MODELO ?? 'claude-haiku-5-5';

const PREVIA: Anthropic.Beta.BetaMessageParam[] = [
  { role: 'user', content: 'Hola, quiero info de los fogoneros' },
  {
    role: 'assistant',
    content: 'Los precios están en los flyers. Contame para cuántas personas estás pensando el fogonero y de qué zona sos, así vemos si el envío a tu zona es bonificado',
  },
];

const CASOS: { entrada: string; showroom: boolean }[] = [
  { entrada: 'dónde están?', showroom: true },
  { entrada: 'ustedes son fábrica o revendedores?', showroom: true },
  { entrada: 'se puede ir a verlos? soy de Tigre', showroom: true },
  { entrada: 'somos 10, cuál me conviene?', showroom: false },
  { entrada: 'tienen cuotas?', showroom: false },
];

const { data: contexto } = await db.from('fg_contexto').select('titulo, contenido').eq('activo', true).order('orden');
const { data: catalogo } = await db.from('fg_productos').select('clave, nombre').eq('activo', true).order('orden');

let fallas = 0;
for (const caso of CASOS) {
  const r = await ia.beta.messages.create({
    model: MODELO,
    max_tokens: 4000,
    output_config: { effort: 'medium' },
    system: [...armarSystem(contexto ?? [], []), bloqueTurno({ ahora: new Date(), primerContacto: false, saludo: null, audioMandado: false })],
    messages: [...PREVIA, { role: 'user', content: caso.entrada }],
    tools: herramientas(catalogo ?? []),
  });
  const x = interpretarRespuesta(r as never);
  const mando = x.productos.includes('showroom');
  const ok = mando === caso.showroom;
  if (!ok) fallas++;
  console.log(`\n${ok ? 'OK ' : 'MAL'} > ${caso.entrada}\n    < ${x.partes.join(' / ')}${x.productos.length ? `  [fotos: ${x.productos.join(', ')}]` : ''}${x.pasarMotivo ? `  [pasa: ${x.pasarMotivo}]` : ''}`);
}
console.log(`\n${CASOS.length - fallas}/${CASOS.length} como se esperaba`);
process.exit(fallas ? 1 : 0);

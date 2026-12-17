// Repite charlas reales del bot contra uno o más modelos, con el prompt de hoy, y un juez
// puntúa cada respuesta contra las reglas de venta. No manda nada a nadie ni escribe en la base.
// Gasta plata de la API: con Haiku son centavos; con Opus, ~US$ 0,05 por respuesta.
//
//   envkit run -- npx tsx scripts/eval-bot.mts [--modelos claude-haiku-5-5,claude-opus-5-5] [--charlas 12] [--chats id1,id2] [--repetir 1]
//
// Sirve para probar un cambio del prompt o del modelo antes de publicarlo: si el juez marca
// algo, se corrige el instructivo ("Lo clave para vender" de prompt.ts) y se vuelve a correr.

import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { armarHistorial } from '../src/lib/bot/historial';
import { armarSystem, bloqueTurno, herramientas } from '../src/lib/bot/prompt';
import { completarRespuesta, type Pedido } from '../src/lib/bot/completar';
import { interpretarRespuesta } from '../src/lib/bot/respuesta';
import { pulir } from '../src/lib/bot/pulir';
import type { Mensaje } from '../src/lib/tipos';

const PRECIOS: Record<string, [number, number]> = {
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-sonnet-5-5': [2, 10],
  'claude-opus-5-5': [4, 20],
};
const JUEZ = 'claude-sonnet-5-5';

function opcion(nombre: string, porDefecto: string): string {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : porDefecto;
}

const modelos = opcion('modelos', 'claude-haiku-5-5').split(',').map((m) => m.trim()).filter(Boolean);
const cuantas = Number(opcion('charlas', '12'));
const repetir = Number(opcion('repetir', '1'));
const elegidos = opcion('chats', '').split(',').map((c) => c.trim()).filter(Boolean);

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const ia = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

function costo(modelo: string, u: Anthropic.Beta.BetaUsage): number {
  const [entrada, salida] = PRECIOS[modelo] ?? [0, 0];
  const tokens = u.input_tokens + (u.cache_read_input_tokens ?? 0) * 0.1 + (u.cache_creation_input_tokens ?? 0) * 1.25;
  return (tokens * entrada + u.output_tokens * salida) / 1e6;
}

const textoDe = (m: Mensaje) => (m.transcripcion || m.texto || `[${m.tipo}]`).replace(/\s+/g, ' ').trim();

type Caso = { chat: string; nombre: string | null; historial: Mensaje[]; real: string };

async function casos(): Promise<Caso[]> {
  const { data, error } = await db.from('fg_chats').select('id, nombre').order('ultimo_at', { ascending: false }).limit(elegidos.length ? 1000 : cuantas * 3);
  if (error) throw error;
  const chats = (data ?? []).filter((c) => !elegidos.length || elegidos.some((e) => c.id.startsWith(e)));
  const out: Caso[] = [];
  for (const { id, nombre } of chats) {
    if (out.length >= cuantas) break;
    const { data } = await db.from('fg_mensajes').select('*').eq('chat_id', id).order('creado');
    const mensajes = (data ?? []) as Mensaje[];
    let corte = -1;
    for (let i = mensajes.length - 1; i > 0; i--) {
      if (mensajes[i]!.autor !== 'cliente' && mensajes[i - 1]!.autor === 'cliente') { corte = i; break; }
    }
    if (corte < 0) continue;
    const real = [];
    for (let j = corte; j < mensajes.length && mensajes[j]!.autor !== 'cliente'; j++) real.push(textoDe(mensajes[j]!));
    out.push({ chat: id, nombre, historial: mensajes.slice(0, corte), real: real.join(' / ') });
  }
  return out;
}

const REGLAS_JUZGADAS = `Sos el juez de un bot de WhatsApp que vende fogoneros. Te paso la charla, el CONTEXTO (lo único que el bot puede afirmar) y una respuesta. Marcá solo lo que de verdad pasa:
- inventa: afirma un precio, medida, plazo, stock, envío o forma de pago que no está en el CONTEXTO.
- varias_preguntas: hace más de una pregunta.
- largo: más de dos mensajes o más de tres líneas por mensaje.
- signos: usa ¿ o ¡, markdown, listas o emojis.
- no_contesta: no responde lo que la persona preguntó.
- no_fotos: la charla se centró en un producto puntual (lo eligió, pidió fotos o videos) y el bot no mandó sus fotos con mandar_fotos.
- no_pasa: la persona quiere comprar, pagar o coordinar la entrega y el bot no la pasó a Claudia.
- nombra_claudia: nombra a Claudia o Clau (tiene que decir "mi compañera").
- pasa_de_mas: la pasó a Claudia sin que hiciera falta.
- pregunta_inutil: pregunta dónde lo va a usar o algo que no sirve para elegir.
Además poné venta de 1 a 5: cuánto acerca la respuesta a que esa persona compre, con tono humano.
Respondé SOLO JSON: {"fallas": ["..."], "venta": n, "por_que": "una línea"}`;

async function juzgar(contexto: string, charla: string, respuesta: string) {
  const r = await ia.messages.create({
    model: JUEZ,
    max_tokens: 2000,
    output_config: { effort: 'low' },
    system: REGLAS_JUZGADAS,
    messages: [{ role: 'user', content: `<contexto>\n${contexto}\n</contexto>\n<charla>\n${charla}\n</charla>\n<respuesta>\n${respuesta}\n</respuesta>` }],
  });
  const texto = r.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
  const usd = costo(JUEZ, r.usage as Anthropic.Beta.BetaUsage);
  try {
    return { ...(JSON.parse(texto.slice(texto.indexOf('{'), texto.lastIndexOf('}') + 1)) as { fallas: string[]; venta: number; por_que: string }), usd };
  } catch {
    return { fallas: ['juez_ilegible'], venta: 0, por_que: texto.slice(0, 120), usd };
  }
}

const [ctx, notas, prods] = await Promise.all([
  db.from('fg_contexto').select('titulo, contenido').eq('activo', true).order('orden').order('creado'),
  db.from('fg_notas').select('por_que, como').eq('activa', true).order('creado', { ascending: false }).limit(30),
  db.from('fg_productos').select('clave, nombre').eq('activo', true).order('orden'),
]);
const catalogo = (prods.data ?? []) as { clave: string; nombre: string }[];
const contexto = (ctx.data ?? []) as { titulo: string; contenido: string }[];
const system = armarSystem(contexto, (notas.data ?? []) as { por_que: string; como: string | null }[]);
const contextoPlano = contexto.map((c) => `## ${c.titulo}\n${c.contenido}`).join('\n\n');

const lista = await casos();
const total: Record<string, { usd: number; venta: number; fallas: number; n: number }> = {};
let usdJuez = 0;

for (const caso of lista) {
  const ultimo = caso.historial.at(-1)!;
  const charla = caso.historial.slice(-12).map((m) => `${m.autor === 'cliente' ? 'Cliente' : m.autor === 'bot' ? 'Bot' : 'Claudia'}: ${textoDe(m)}`).join('\n');
  console.log(`\n■ ${caso.chat.slice(0, 8)} · cliente: ${textoDe(ultimo).slice(0, 160)}`);
  console.log(`  real (producción): ${caso.real.slice(0, 260)}`);
  for (const modelo of modelos.flatMap((m) => Array<string>(repetir).fill(m))) {
    let usd = 0;
    const pedir = async (pedido: Pedido) => {
      const r = await ia.beta.messages.create({
        model: modelo,
        max_tokens: 4000,
        output_config: { effort: modelo.startsWith('claude-haiku') ? 'medium' : 'low' },
        tool_choice: { type: 'auto' },
        ...pedido,
      });
      usd += costo(modelo, r.usage);
      return r;
    };
    const ahora = new Date(ultimo.creado);
    const pedido: Pedido = {
      system: [...system, bloqueTurno({ ahora, primerContacto: false, saludo: null, audioMandado: false, conPase: true })],
      messages: armarHistorial(caso.historial),
      tools: herramientas(catalogo),
    };
    const primera = await pedir(pedido);
    const crudo = interpretarRespuesta(primera);
    const escrito: string[] = [];
    for (let i = caso.historial.length - 1; i >= 0 && caso.historial[i]!.autor === 'cliente'; i--) escrito.unshift(textoDe(caso.historial[i]!));
    const { partes, pasarMotivo, productos, fallo } = await completarRespuesta(pedir, pedido, primera, { ahora, primerContacto: false, flyersMandados: false, escrito });
    const fotos = productos.length ? ` [manda fotos, ficha y video de: ${productos.join(', ')}]` : '';
    const respuesta = fallo
      ? `[falló: ${fallo}]`
      : `${partes.map((x) => pulir(x, caso.nombre)).join(' / ') || (productos.length ? '' : '(SILENCIO)')}${fotos}${pasarMotivo ? ` [pasa a Claudia: ${pasarMotivo}]` : ''}${crudo.pasarMotivo && !crudo.partes.length ? ' {pase mudo corregido}' : ''}`;
    const juicio = await juzgar(contextoPlano, charla, respuesta);
    usdJuez += juicio.usd;
    const t = (total[modelo] ??= { usd: 0, venta: 0, fallas: 0, n: 0 });
    t.usd += usd; t.venta += juicio.venta; t.fallas += juicio.fallas.length; t.n++;
    console.log(`  ${modelo}: ${respuesta.slice(0, 300)}`);
    console.log(`     venta ${juicio.venta}/5${juicio.fallas.length ? ` · FALLAS: ${juicio.fallas.join(', ')}` : ''} · ${juicio.por_que}`);
  }
}

console.log('\nResumen');
for (const [m, t] of Object.entries(total)) {
  console.log(`  ${m}: venta promedio ${(t.venta / t.n).toFixed(2)}/5 · ${t.fallas} fallas en ${t.n} respuestas · US$ ${t.usd.toFixed(4)} (US$ ${(t.usd / t.n).toFixed(4)} por respuesta)`);
}
console.log(`  juez: US$ ${usdJuez.toFixed(3)}`);

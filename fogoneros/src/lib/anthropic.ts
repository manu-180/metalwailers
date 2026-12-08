import 'server-only';
import Anthropic from '@anthropic-ai/sdk';

const MODELO_POR_DEFECTO = 'claude-haiku-5-5';
const PRINCIPAL_AFUERA_MS = 30 * 60 * 1000;
const MAX_TOKENS = 4000;

let principalAfueraHasta = 0;
const clientes = new Map<string, Anthropic>();

export function decidirSalto(status: number | undefined, mensaje: string): boolean {
  if (status === 401 || status === 403 || status === 429) return true;
  return status === 400 && /credit|billing/i.test(mensaje);
}

// Un 429 se resuelve con la otra key, no esperando: el SDK lo reintentaría respetando
// retry-after, y el turno tiene 120 s de lock y al cliente del otro lado.
const fetchSinEsperarCupo: typeof fetch = async (url, init) => {
  const respuesta = await fetch(url, init);
  if (respuesta.status !== 429) return respuesta;
  const headers = new Headers(respuesta.headers);
  headers.set('x-should-retry', 'false');
  return new Response(respuesta.body, { status: 429, statusText: respuesta.statusText, headers });
};

function cliente(apiKey: string): Anthropic {
  let existente = clientes.get(apiKey);
  if (!existente) {
    existente = new Anthropic({ apiKey, maxRetries: 1, timeout: 30_000, fetch: fetchSinEsperarCupo });
    clientes.set(apiKey, existente);
  }
  return existente;
}

export function esErrorPermanente(error: unknown): boolean {
  if (!(error instanceof Anthropic.APIError) || error.status === undefined) return false;
  if (decidirSalto(error.status, error.message)) return false;
  return error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 409;
}

type Pedido = {
  system: Anthropic.Beta.BetaTextBlockParam[];
  messages: Anthropic.Beta.BetaMessageParam[];
  tools: Anthropic.Beta.BetaTool[];
  // Sólo para lecturas internas (nunca el turno que le contesta al cliente): obliga a usar
  // esa herramienta. Sin effort, que con una herramienta forzada no aplica.
  forzar?: string;
  // Para lo que no es la charla en vivo y pide mejor redacción que el modelo del bot.
  modelo?: string;
  esfuerzo?: 'low' | 'medium';
};

export function modeloDelBot(): string {
  return process.env.BOT_MODELO?.trim() || MODELO_POR_DEFECTO;
}

// Haiku no tiene fallback del lado del servidor: un rechazo queda rechazado y lo
// atiende interpretarRespuesta pasándole la charla a Claudia.
export function conRespaldoDelServidor(modelo: string): boolean {
  return !modelo.startsWith('claude-haiku');
}

function llamar(apiKey: string, { forzar, modelo = modeloDelBot(), esfuerzo = 'medium', ...pedido }: Pedido) {
  if (forzar) {
    return cliente(apiKey).beta.messages.create({
      model: modelo,
      max_tokens: 400,
      tool_choice: { type: 'tool', name: forzar },
      ...pedido,
    });
  }
  return cliente(apiKey).beta.messages.create({
    model: modelo,
    max_tokens: MAX_TOKENS,
    ...(conRespaldoDelServidor(modelo) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
    output_config: { effort: esfuerzo },
    tool_choice: { type: 'auto' },
    ...pedido,
  });
}

export async function pedirRespuesta(pedido: Pedido) {
  const principal = process.env.ANTHROPIC_API_KEY;
  const respaldo = process.env.ANTHROPIC_API_KEY_RESPALDO;
  if (!principal && !respaldo) throw new Error('Faltan las keys de Anthropic');

  if (principal && (Date.now() >= principalAfueraHasta || !respaldo)) {
    try {
      return await llamar(principal, pedido);
    } catch (error) {
      const salta = error instanceof Anthropic.APIError && decidirSalto(error.status, error.message);
      if (!salta || !respaldo) throw error;
      principalAfueraHasta = Date.now() + PRINCIPAL_AFUERA_MS;
      console.error('[anthropic] salto a la key de respaldo', { status: error.status });
    }
  }
  return llamar(respaldo!, pedido);
}

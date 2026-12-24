import { after } from 'next/server';
import { avisarPorMail } from '@/lib/aviso-mail';
import { esTrampa, leerConsulta } from '@/lib/consulta';
import { recibirConsulta } from '@/lib/consulta-base';

export const maxDuration = 30;

const LA_WEB = ['https://www.metalwailers.com', 'https://metalwailers.com'];
const TOPE_BYTES = 10 * 1024;

function permitido(origen: string | null): origen is string {
  if (origen == null) return false;
  return LA_WEB.includes(origen) || (process.env.NODE_ENV !== 'production' && /^http:\/\/localhost(:\d+)?$/.test(origen));
}

const ajeno = () => Response.json({ error: 'Este formulario sólo se puede mandar desde la web de Metal Wailers' }, { status: 403, headers: { Vary: 'Origin' } });

async function leerCuerpo(req: Request): Promise<string | null> {
  if (Number(req.headers.get('content-length')) > TOPE_BYTES) return null;
  const lector = req.body?.getReader();
  const partes: Uint8Array[] = [];
  let bytes = 0;
  for (let p = await lector?.read(); p && !p.done; p = await lector?.read()) {
    bytes += p.value.byteLength;
    if (bytes > TOPE_BYTES) {
      await lector?.cancel();
      return null;
    }
    partes.push(p.value);
  }
  return Buffer.concat(partes).toString('utf8');
}

function interpretar(texto: string): unknown {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

export function OPTIONS(req: Request) {
  const origen = req.headers.get('origin');
  if (!permitido(origen)) return ajeno();
  return new Response(null, {
    status: 204,
    headers: { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' },
  });
}

export async function POST(req: Request) {
  const origen = req.headers.get('origin');
  if (!permitido(origen)) return ajeno();
  const responder = (status: number, cuerpo: object) => Response.json(cuerpo, { status, headers: { 'Access-Control-Allow-Origin': origen, Vary: 'Origin' } });

  const texto = await leerCuerpo(req);
  if (texto === null) return responder(413, { error: 'El mensaje es demasiado largo' });
  const cuerpo = interpretar(texto);
  if (esTrampa(cuerpo)) return responder(200, { ok: true });
  const leida = leerConsulta(cuerpo);
  if ('errores' in leida) return responder(400, { errores: leida.errores });

  try {
    // Vercel pisa estas cabeceras con la conexión real: la persona no las puede inventar.
    const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'sin-ip';
    const resultado = await recibirConsulta(leida.consulta, ip);
    if (resultado === 'limite') return responder(429, { error: 'Recibimos muchas consultas seguidas. Escribinos por WhatsApp o probá más tarde' });
    if (resultado === 'guardada') after(() => avisarPorMail(leida.consulta));
    return responder(200, { ok: true });
  } catch (e) {
    console.error('[consultas de la web]', e instanceof Error ? e.message : e);
    return responder(500, { error: 'No pudimos guardar tu consulta. Escribinos por WhatsApp' });
  }
}

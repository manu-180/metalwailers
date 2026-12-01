import { detalleError } from '@/lib/evolution';
import { tokenValido } from '@/lib/bot/token';
import { leerParaMedir } from '@/lib/medicion';

export async function GET(request: Request) {
  const recibido = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null;
  if (!tokenValido(recibido, process.env.METRICAS_TOKEN)) {
    return Response.json({ error: 'no autorizado' }, { status: 401 });
  }
  try {
    return Response.json(await leerParaMedir(), { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    console.error('[metricas] no pude leer la medición', detalleError(error));
    return Response.json({ error: 'no se pudo leer' }, { status: 500 });
  }
}

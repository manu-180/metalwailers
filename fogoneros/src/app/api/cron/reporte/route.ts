import { mandarReporte } from '@/lib/reporte';
import { tokenValido } from '@/lib/bot/token';
import { detalleError } from '@/lib/evolution';

export async function GET(request: Request) {
  const autorizacion = request.headers.get('authorization') ?? '';
  const token = autorizacion.startsWith('Bearer ') ? autorizacion.slice(7) : null;
  if (!tokenValido(token, process.env.CRON_SECRET)) {
    return Response.json({ error: 'no autorizado' }, { status: 401 });
  }

  try {
    const { enviados } = await mandarReporte(undefined, new URL(request.url).searchParams.get('solo') ?? undefined);
    return Response.json({ ok: true, enviados });
  } catch (error) {
    console.error('[reporte] falló', detalleError(error));
    return Response.json({ error: 'fallo el reporte' }, { status: 500 });
  }
}

import 'server-only';
import { clienteDe, descripcionDe, type Consulta } from './consulta';

const FUNCION = 'https://metalwailers-mail-9556.twil.io/send-email';
// El formulario viejo siempre mandaba el mail de la persona y el nuevo no lo pide. Va el del taller y no uno
// inventado: si alguien toca "Responder", el mensaje le vuelve al taller en vez de perderse.
const MAIL_DEL_TALLER = 'contacto@metalwailers.com';

// La función le escribe de verdad al taller: sólo se la llama desde el panel publicado.
function publicado(): boolean {
  const local = /^https?:\/\/(localhost|127\.)/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
  return process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV !== 'preview' && !local;
}

// La función arma el mail con esto: nada de lo que escribió la persona se tiene que poder leer como HTML ni confundir con
// lo que dice el panel, que va primero.
const sinHtml = (t: string) => t.replace(/</g, '‹').replace(/>/g, '›');

export async function avisarPorMail(c: Consulta): Promise<void> {
  if (!publicado()) return;
  const pagina = c.pagina ? `Página: ${c.pagina}\n` : '';
  try {
    const r = await fetch(FUNCION, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nombre: sinHtml(clienteDe(c)),
        email: MAIL_DEL_TALLER,
        telefono: `+${c.telefono}`,
        servicio: c.servicios.join(', ') || 'Sin elegir',
        rubro: '-',
        comentarios: sinHtml(`Ya está en el panel: https://crm.metalwailers.com\nNo dejó mail, se le contesta por WhatsApp.\n${pagina}\nLo que sigue lo escribió la persona en la web:\n${descripcionDe(c)}`),
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.error('[aviso por mail] la función respondió', r.status);
  } catch (e) {
    console.error('[aviso por mail] no salió', e instanceof Error ? e.name : 'error');
  }
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearBase, levantarBase } from '../../../../scripts/base-local.mjs';
import { almacen } from '@/lib/entrada-base';
import { hoyEnArgentina, LLEGO } from '@/lib/pedidos';
import { procesar } from '@/lib/procesar';
import { OPTIONS, POST } from './route';

const despues = vi.hoisted(() => [] as (() => Promise<void>)[]);
vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ after: (f: () => Promise<void>) => void despues.push(f) }));

const WEB = 'https://www.metalwailers.com';
const CHAT = '5491155550101';
const MAIL = 'https://metalwailers-mail-9556.twil.io/send-email';

let base: Awaited<ReturnType<typeof levantarBase>>;
let pedidosALaBase: string[] = [];
let mails: { cuerpo: Record<string, string>; corte: boolean }[] = [];
let alMandarMail: () => Promise<Response>;
let antesDe: (metodo: string, tabla: string) => Response | void;
let despuesDe: (metodo: string, tabla: string) => void;

beforeEach(async () => {
  base = await levantarBase();
  pedidosALaBase = [];
  mails = [];
  despues.length = 0;
  alMandarMail = async () => Response.json({ ok: true });
  antesDe = () => {};
  despuesDe = () => {};
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', base.url);
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'local');
  vi.stubEnv('MW_PEDIDOS_SECRETO', 'secreto-de-prueba');
  const real = globalThis.fetch;
  // Nada de esto puede salir a internet: la función del mail le escribe de verdad al taller.
  vi.stubGlobal('fetch', async (a: RequestInfo | URL, b?: RequestInit) => {
    const url = String(a);
    if (url === MAIL) {
      mails.push({ cuerpo: JSON.parse(String(b?.body)), corte: b?.signal instanceof AbortSignal });
      return alMandarMail();
    }
    if (!url.startsWith(base.url)) throw new Error(`salida no prevista: ${url}`);
    const tabla = new URL(url).pathname.split('/').pop()!;
    pedidosALaBase.push(`${b?.method} ${tabla}`);
    const corte = antesDe(b?.method ?? 'GET', tabla);
    if (corte) return corte;
    const r = await real(a, b);
    despuesDe(b?.method ?? 'GET', tabla);
    return r;
  });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await base.cerrar();
});

let serie = 0;
const uuid = () => `3f1c9a52-7c1e-4b7a-9d53-${String(++serie).padStart(12, '0')}`;
const consulta = (extra: object = {}) => ({ id: uuid(), nombre: 'Marcelo Ruiz', telefono: '11 5555-0101', servicios: ['corte-laser'], detalle: '12 ménsulas según plano', ...extra });

function mandar(cuerpo: unknown, { origen = WEB as string | null, ip = '200.10.20.30', cabeceras = {} } = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-real-ip': ip, ...cabeceras };
  if (origen) headers.origin = origen;
  return POST(new Request('https://crm.metalwailers.com/api/consultas', { method: 'POST', headers, body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo) }));
}

const guardado = (extra: object = {}) => ({ cliente: 'Marcelo Agro', chat: CHAT, descripcion: 'Corte láser de 20 chapas', tipos: ['laser'], historial: [{ at: '2026-12-01T10:00:00Z', que: LLEGO.whatsapp }], origen: 'whatsapp', created_at: '2026-12-01T10:00:00Z', ...extra });
async function sembrar(tabla: string, ...filas: object[]) {
  await base.cerrar();
  base = await levantarBase({ datos: { [tabla]: filas } });
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', base.url);
}
const pedidos = () => base.tablas.mw_pedidos;

function llegaSuWhatsApp() {
  const plano = { event: 'messages.upsert', data: { key: { id: 'WA1', remoteJid: `${CHAT}@s.whatsapp.net`, fromMe: false }, pushName: 'Marce', messageTimestamp: 1766070000, message: { documentMessage: { fileName: 'mensula.dxf', mimetype: 'image/vnd.dxf' } } } };
  const nunca = async () => {
    throw new Error('un .dxf no pasa por la IA');
  };
  return procesar(plano, { almacen, clasificar: nunca, descargar: nunca, transcribir: nunca, ahora: () => new Date(), id: uuid, hoy: hoyEnArgentina });
}

describe('quién puede mandar', () => {
  it.each([WEB, 'https://metalwailers.com', 'http://localhost:3000'])('la web pregunta y puede: %s', async (origen) => {
    const r = await OPTIONS(new Request('https://crm.metalwailers.com/api/consultas', { method: 'OPTIONS', headers: { origin: origen } }));
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe(origen);
    expect(r.headers.get('access-control-allow-methods')).toBe('POST, OPTIONS');
    expect(r.headers.get('access-control-allow-headers')).toBe('Content-Type');
    expect(r.headers.get('vary')).toBe('Origin');
    expect(r.headers.has('access-control-allow-credentials')).toBe(false);
    const post = await mandar(consulta(), { origen });
    expect([post.status, post.headers.get('access-control-allow-origin')]).toEqual([200, origen]);
  });

  it.each(['https://otra.com', 'https://www.metalwailers.com.otra.com', 'http://www.metalwailers.com', 'https://crm.metalwailers.com', 'http://localhost.otra.com', 'null', null])('cualquier otro no, y no se toca la base: %s', async (origen) => {
    const pregunta = await OPTIONS(new Request('https://crm.metalwailers.com/api/consultas', { method: 'OPTIONS', headers: origen ? { origin: origen } : {} }));
    const r = await mandar(consulta(), { origen });
    for (const x of [pregunta, r]) {
      expect(x.status).toBe(403);
      expect(x.headers.has('access-control-allow-origin')).toBe(false);
    }
    expect(pedidosALaBase).toEqual([]);
  });

  it('en producción localhost tampoco puede', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect((await mandar(consulta(), { origen: 'http://localhost:3000' })).status).toBe(403);
    expect((await mandar(consulta())).status).toBe(200);
  });

  it('los errores también se pueden leer desde la web', async () => {
    const r = await mandar({});
    expect([r.status, r.headers.get('access-control-allow-origin')]).toEqual([400, WEB]);
  });
});

describe('lo que no entra', () => {
  it('un cuerpo de más de 10 KB, lo declare o no', async () => {
    const enorme = JSON.stringify(consulta({ detalle: 'a'.repeat(11_000) }));
    expect((await mandar(enorme)).status).toBe(413);
    expect((await mandar('{}', { cabeceras: { 'content-length': '20000' } })).status).toBe(413);
    expect(pedidosALaBase).toEqual([]);
  });

  it('un formulario mal completado: dice qué corregir en cada campo', async () => {
    const r = await mandar(consulta({ nombre: '', telefono: '5555-0101' }));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ errores: { nombre: 'Poné tu nombre', telefono: 'Poné el teléfono con código de área, por ejemplo 11 2345-6789' } });
    expect((await mandar('esto no es json')).status).toBe(400);
    expect((await mandar('')).status).toBe(400);
    expect(pedidosALaBase).toEqual([]);
  });

  it('un bot que completa el campo escondido cree que anduvo y no deja nada', async () => {
    const r = await mandar({ web2: 'http://spam.example', nombre: 'x' });
    expect([r.status, await r.json()]).toEqual([200, { ok: true }]);
    expect(pedidosALaBase).toEqual([]);
    expect(despues).toHaveLength(0);
  });
});

describe('una consulta nueva', () => {
  it('entra en A confirmar con todo lo que la persona escribió', async () => {
    const c = consulta({ empresa: 'Agro Ruiz', servicios: ['plegado', 'corte-laser'], material: 'Chapa de 3 mm', cantidad: '12', pagina: '/corte-laser' });
    const r = await mandar(c);
    expect([r.status, await r.json()]).toEqual([200, { ok: true }]);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({
      estado: 'por_confirmar',
      cliente: 'Marcelo Ruiz (Agro Ruiz)',
      telefono: '+5491155550101',
      chat: CHAT,
      descripcion: '12 ménsulas según plano.\nMaterial: Chapa de 3 mm.\nCantidad: 12.',
      tipos: ['laser', 'plegado'],
      origen: 'manual',
      es_demo: false,
    });
    expect(pedidos()[0].etapas.map((e: { nombre: string }) => e.nombre)).toEqual(['Corte láser', 'Plegado']);
    expect(pedidos()[0].historial.map((h: { que: string }) => h.que)).toEqual([LLEGO.web]);
  });

  it('el WhatsApp que manda enseguida se suma al mismo pedido', async () => {
    await mandar(consulta());
    expect(await llegaSuWhatsApp()).toEqual(['sumado']);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({ cliente: 'Marcelo Ruiz', descripcion: '12 ménsulas según plano.\nPor WhatsApp: Mandó el archivo mensula.dxf' });
  });
});

describe('el mismo envío dos veces', () => {
  it('se guarda una sola', async () => {
    const c = consulta();
    const respuestas = [await mandar(c), await mandar({ ...c, id: c.id.toUpperCase() })];
    expect(respuestas.map((r) => r.status)).toEqual([200, 200]);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0].historial).toHaveLength(1);
    expect(despues).toHaveLength(1);
  });

  it('si la base falla responde 500, lo suelta y el reintento entra', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const c = consulta();
    antesDe = (metodo, tabla) => {
      if (metodo === 'POST' && tabla === 'mw_pedidos') throw new Error('se cortó');
    };
    const r = await mandar(c);
    expect([r.status, Object.keys(await r.json())]).toEqual([500, ['error']]);
    expect(base.tablas.mw_wa_vistos).toEqual([]);
    expect(despues).toHaveLength(0);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/Marcelo|5555|ménsulas/);
    antesDe = () => {};
    expect((await mandar(c)).status).toBe(200);
    expect(pedidos()).toHaveLength(1);
  });

  it('si la base lo guardó y se cortó la respuesta, el reintento no lo duplica', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const c = consulta();
    despuesDe = (metodo, tabla) => {
      if (metodo === 'POST' && tabla === 'mw_pedidos') throw new Error('se cortó');
    };
    expect((await mandar(c)).status).toBe(500);
    despuesDe = () => {};
    expect((await mandar(c)).status).toBe(200);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({ chat: CHAT, descripcion: '12 ménsulas según plano.' });
    expect(despues).toHaveLength(1);
  });

  it('con el pedido ya creado, un corte no le devuelve un error a la persona', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    antesDe = (metodo, tabla) => {
      if (metodo === 'GET' && tabla === 'mw_pedidos' && pedidos().length > 0) return Response.json({ message: 'se cortó' }, { status: 500 });
    };
    expect((await mandar(consulta())).status).toBe(200);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({ chat: CHAT, estado: 'por_confirmar' });
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/Marcelo|5555|ménsulas/);
  });
});

describe('el límite de envíos', () => {
  const otroTelefono = () => ({ telefono: `11 4${String(++serie).padStart(7, '0')}` });

  it('6 por hora desde la misma conexión, y nunca queda la IP escrita', async () => {
    for (let i = 0; i < 6; i++) expect((await mandar(consulta(otroTelefono()))).status).toBe(200);
    const septima = consulta(otroTelefono());
    const r = await mandar(septima);
    expect([r.status, Object.keys(await r.json())]).toEqual([429, ['error']]);
    expect(pedidos()).toHaveLength(6);
    expect(despues).toHaveLength(6);
    expect(JSON.stringify(base.tablas)).not.toContain('200.10.20.30');
    expect((await mandar(consulta(otroTelefono()), { ip: '200.10.20.31' })).status).toBe(200);

    for (const v of base.tablas.mw_wa_vistos) v.at = new Date(Date.now() - 61 * 60_000).toISOString();
    expect((await mandar(septima)).status).toBe(200);
  });

  it('60 por hora entre todos', async () => {
    await sembrar('mw_wa_vistos', ...Array.from({ length: 59 }, (_, i) => ({ id: `web:ip:conexion${i}:${uuid()}` })), { id: 'un-mensaje-de-whatsapp' });
    expect((await mandar(consulta())).status).toBe(200);
    expect((await mandar(consulta(), { ip: '200.10.20.99' })).status).toBe(429);
    expect(pedidos()).toHaveLength(1);
  });
});

// El teléfono del formulario no está verificado: cualquiera puede escribir el de otro.
describe('si ese teléfono ya tiene un pedido abierto', () => {
  it.each(['por_confirmar', 'pendiente', 'en_proceso', 'frenado', 'terminado'])('%s: ese no se toca, y el nuevo avisa y no se queda con el chat', async (estado) => {
    await sembrar('mw_pedidos', guardado({ estado, motivo: estado === 'frenado' ? 'Falta material' : null }));
    const antes = JSON.stringify(pedidos()[0]);
    const r = await mandar(consulta({ servicios: ['plegado'] }));
    expect([r.status, await r.json()]).toEqual([200, { ok: true }]);
    expect(JSON.stringify(pedidos()[0])).toBe(antes);
    expect(pedidos()).toHaveLength(2);
    expect(pedidos()[1]).toMatchObject({
      estado: 'por_confirmar',
      cliente: 'Marcelo Ruiz',
      telefono: '+5491155550101',
      chat: null,
      tipos: ['plegado'],
      descripcion: '12 ménsulas según plano.\nMismo teléfono que el pedido abierto de Marcelo Agro.',
    });
    expect(base.tablas.mw_wa_mensajes).toEqual([]);
  });

  it('su WhatsApp, que sí está verificado, se sigue sumando al que ya estaba', async () => {
    await sembrar('mw_pedidos', guardado({ estado: 'en_proceso' }));
    await mandar(consulta());
    const nuevo = JSON.stringify(pedidos()[1]);
    expect(await llegaSuWhatsApp()).toEqual(['sumado']);
    expect(pedidos()[0].historial.at(-1).que).toBe('Escribió: Mandó el archivo mensula.dxf');
    expect(JSON.stringify(pedidos()[1])).toBe(nuevo);
  });

  it.each([
    ['entregado', { estado: 'entregado' }],
    ['borrado', { estado: 'pendiente', archivado: true }],
  ])('%s no cuenta como abierto: el nuevo se queda con el chat', async (_, extra) => {
    await sembrar('mw_pedidos', guardado(extra));
    const antes = JSON.stringify(pedidos()[0]);
    expect((await mandar(consulta())).status).toBe(200);
    expect(JSON.stringify(pedidos()[0])).toBe(antes);
    expect(pedidos()[1]).toMatchObject({ estado: 'por_confirmar', chat: CHAT, descripcion: '12 ménsulas según plano.' });
  });

  it('si su WhatsApp crea uno justo mientras se guarda, ese se queda con el chat y tampoco se toca', async () => {
    let antes = '';
    antesDe = (metodo, tabla) => {
      if (metodo !== 'POST' || tabla !== 'mw_pedidos') return;
      antesDe = () => {};
      pedidos().push(crearBase({ mw_pedidos: [guardado({ estado: 'por_confirmar' })] }).tablas.mw_pedidos[0]);
      antes = JSON.stringify(pedidos()[0]);
    };
    expect((await mandar(consulta())).status).toBe(200);
    expect(JSON.stringify(pedidos()[0])).toBe(antes);
    expect(pedidos()).toHaveLength(2);
    expect(pedidos()[1]).toMatchObject({ chat: null, descripcion: '12 ménsulas según plano.\nMismo teléfono que el pedido abierto de Marcelo Agro.' });
  });

  it('dos consultas seguidas del mismo teléfono: la segunda avisa y no completa la primera', async () => {
    await mandar(consulta());
    const primera = JSON.stringify(pedidos()[0]);
    await mandar(consulta({ detalle: 'Ahora son 20' }));
    expect(JSON.stringify(pedidos()[0])).toBe(primera);
    expect(pedidos()[1]).toMatchObject({ chat: null, descripcion: 'Ahora son 20.\nMismo teléfono que el pedido abierto de Marcelo Ruiz.' });
  });
});

describe('un teléfono limpio', () => {
  it('se queda con el chat', async () => {
    await mandar(consulta());
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({ chat: CHAT, telefono: '+5491155550101', descripcion: '12 ménsulas según plano.' });
  });
});

describe('los contactos que el panel no escucha', () => {
  it.each(['descartado', 'excluido'])('%s: la consulta entra sin el chat, y la marca y el silencio siguen', async (motivo) => {
    await sembrar('mw_wa_chats', { chat: CHAT, nombre: 'Marce', motivo });
    const antes = JSON.stringify(base.tablas.mw_wa_chats);
    expect((await mandar(consulta())).status).toBe(200);
    expect(JSON.stringify(base.tablas.mw_wa_chats)).toBe(antes);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({ chat: null, telefono: '+5491155550101', estado: 'por_confirmar', descripcion: '12 ménsulas según plano.' });
    expect(await llegaSuWhatsApp()).toEqual(['ignorado']);
    expect(pedidos()).toHaveLength(1);
  });
});

describe('el aviso por mail', () => {
  const comoEnProduccion = () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proyecto.supabase.co');
  };

  it('sale después de contestar, con los campos que la función ya conoce y un corte de tiempo', async () => {
    await mandar(consulta({ empresa: 'Agro Ruiz', servicios: ['balancinado', 'asesoramiento'], pagina: '/balancinado' }));
    expect(mails).toHaveLength(0);
    comoEnProduccion();
    await despues[0]();
    expect(mails).toEqual([
      {
        corte: true,
        cuerpo: {
          nombre: 'Marcelo Ruiz (Agro Ruiz)',
          email: 'contacto@metalwailers.com',
          telefono: '+5491155550101',
          servicio: 'Balancinado, Asesoramiento',
          rubro: '-',
          comentarios: '12 ménsulas según plano.\nPide asesoramiento.\n\nPágina: /balancinado\nNo dejó mail, se le contesta por WhatsApp. Ya está en el panel: https://crm.metalwailers.com',
        },
      },
    ]);
  });

  it('en desarrollo, en una vista previa o contra la base local no sale', async () => {
    await mandar(consulta());
    await despues[0]();
    vi.stubEnv('NODE_ENV', 'production');
    await despues[0]();
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://proyecto.supabase.co');
    vi.stubEnv('VERCEL_ENV', 'preview');
    await despues[0]();
    expect(mails).toHaveLength(0);
  });

  it('si no anda, no rompe nada y el log no lleva datos de la persona', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await mandar(consulta());
    comoEnProduccion();
    alMandarMail = async () => new Response('Marcelo Ruiz no se pudo', { status: 500 });
    await expect(despues[0]()).resolves.toBeUndefined();
    alMandarMail = async () => {
      throw new DOMException('Marcelo Ruiz', 'TimeoutError');
    };
    await expect(despues[0]()).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).toContain('500');
    expect(JSON.stringify(log.mock.calls)).toContain('TimeoutError');
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/Marcelo|5555|ménsulas/);
  });
});

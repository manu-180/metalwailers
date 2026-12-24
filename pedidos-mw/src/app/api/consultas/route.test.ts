import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { levantarBase } from '../../../../scripts/base-local.mjs';
import type { Clasificacion } from '@/lib/entrada';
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
let serie = 0;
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
  // El freno en memoria dura más que cada prueba: con otro secreto, cada una arranca de cero.
  vi.stubEnv('MW_PEDIDOS_SECRETO', `secreto-de-prueba-${++serie}`);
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

const uuid = () => `7f3a${(++serie).toString(16).padStart(4, '0')}-7c1e-4b7a-9d53-0c2b8f6e4a11`;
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

const nunca = async () => {
  throw new Error('esto no tenía que pasar por la IA');
};
const PLANO = { documentMessage: { fileName: 'mensula.dxf', mimetype: 'image/vnd.dxf' } };
const CORTE: Clasificacion = { trabajo: true, nota: 'Pide corte láser', resumen: 'Corte láser de 20 chapas', cliente: null, tipos: ['laser'], presupuesto: null, entrega: null, comprobante: null };

function porWhatsApp(mensaje: string | object, { de = CHAT, fromMe = false, ia = nunca as () => Promise<Clasificacion> } = {}) {
  const message = typeof mensaje === 'string' ? { conversation: mensaje } : mensaje;
  const cuerpo = { event: 'messages.upsert', data: { key: { id: `WA${++serie}`, remoteJid: `${de}@s.whatsapp.net`, fromMe }, pushName: 'Marce', messageTimestamp: 1766070000, message } };
  return procesar(cuerpo, { almacen, clasificar: ia, descargar: async () => null, transcribir: nunca, ahora: () => new Date(), id: uuid, hoy: hoyEnArgentina });
}
const codigo = (c: { id: string }) => c.id.slice(0, 8).toUpperCase();
// El mensaje que la web deja armado: repite el formulario y termina con el código.
const armado = (c: { id: string; nombre: string; detalle: string }) => `Hola, soy ${c.nombre} y quiero un presupuesto.\n${c.detalle}\nPedido web ${codigo(c)}`;
const historia = (n: number) => pedidos()[n].historial.map((h: { que: string }) => h.que);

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
      chat: null,
      descripcion: '12 ménsulas según plano.\nMaterial: Chapa de 3 mm.\nCantidad: 12.',
      tipos: ['laser', 'plegado'],
      origen: 'manual',
      es_demo: false,
    });
    expect(pedidos()[0].etapas.map((e: { nombre: string }) => e.nombre)).toEqual(['Corte láser', 'Plegado']);
    expect(historia(0)).toEqual([LLEGO.web]);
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
    expect(pedidos()[0]).toMatchObject({ chat: null, descripcion: '12 ménsulas según plano.' });
    expect(despues).toHaveLength(1);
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

  it('al que insiste se lo frena antes de tocar la base, también si repite el mismo envío', async () => {
    const c = consulta();
    const r: number[] = [];
    for (let i = 0; i < 20; i++) r.push((await mandar(c)).status);
    expect(r).toEqual(Array(20).fill(200));
    pedidosALaBase = [];
    expect((await mandar(c)).status).toBe(429);
    expect(pedidosALaBase).toEqual([]);
    expect((await mandar(consulta(), { ip: '200.10.20.31' })).status).toBe(200);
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
  it.each(['por_confirmar', 'pendiente', 'en_proceso', 'frenado', 'terminado'])('%s: ese no se toca y el nuevo lo avisa', async (estado) => {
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
      descripcion: '12 ménsulas según plano.\nPuso el mismo teléfono que el pedido abierto de Marcelo Agro. Fijate que sea la misma persona.',
    });
    expect(base.tablas.mw_wa_mensajes).toEqual([]);
  });

  it('también lo avisa si lo cargaron a mano, con el número escrito de cualquier forma', async () => {
    await sembrar('mw_pedidos', guardado({ chat: null, origen: 'manual', telefono: '(011) 15-5555-0101' }));
    await mandar(consulta());
    expect(pedidos()[1].descripcion).toBe('12 ménsulas según plano.\nPuso el mismo teléfono que el pedido abierto de Marcelo Agro. Fijate que sea la misma persona.');
  });

  it('dos consultas seguidas: la segunda lo avisa y no completa la primera', async () => {
    await mandar(consulta());
    const primera = JSON.stringify(pedidos()[0]);
    await mandar(consulta({ detalle: 'Ahora son 20' }));
    expect(JSON.stringify(pedidos()[0])).toBe(primera);
    expect(pedidos()[1]).toMatchObject({ chat: null, descripcion: 'Ahora son 20.\nPuso el mismo teléfono que el pedido abierto de Marcelo Ruiz. Fijate que sea la misma persona.' });
  });

  it.each([
    ['entregado', { estado: 'entregado' }],
    ['borrado', { estado: 'pendiente', archivado: true }],
    ['de otro número', { chat: '5491155550177', telefono: '+5491155550177' }],
  ])('uno %s no cuenta: no avisa nada', async (_, extra) => {
    await sembrar('mw_pedidos', guardado(extra));
    await mandar(consulta());
    expect(pedidos()[1]).toMatchObject({ chat: null, descripcion: '12 ménsulas según plano.' });
  });
});

describe('su WhatsApp con el código del pedido', () => {
  const OTRO = '5491155550199';

  it('vincula el pedido, y lo que manda después se le suma', async () => {
    const c = consulta();
    await mandar(c);
    expect(await porWhatsApp(armado(c))).toEqual(['vinculado']);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({ chat: CHAT, telefono: '+5491155550101', cliente: 'Marcelo Ruiz', descripcion: '12 ménsulas según plano.', estado: 'por_confirmar' });
    expect(historia(0)).toEqual([LLEGO.web, 'Escribió por WhatsApp']);
    expect(await porWhatsApp(PLANO)).toEqual(['sumado']);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0].descripcion).toBe('12 ménsulas según plano.\nPor WhatsApp: Mandó el archivo mensula.dxf');
  });

  it('desde un número distinto al del formulario, queda el del WhatsApp y se anota el otro', async () => {
    const c = consulta();
    await mandar(c);
    expect(await porWhatsApp(armado(c), { de: OTRO })).toEqual(['vinculado']);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({ chat: OTRO, telefono: '+5491155550199' });
    expect(historia(0).at(-1)).toBe('Escribió por WhatsApp desde otro número. En la web puso +5491155550101');
    expect(await porWhatsApp(PLANO, { de: OTRO })).toEqual(['sumado']);
    expect(pedidos()).toHaveLength(1);
  });

  it('con un código inventado no vincula nada y el mensaje sigue como siempre', async () => {
    await mandar(consulta());
    const antes = JSON.stringify(pedidos()[0]);
    expect(await porWhatsApp('Necesito 20 chapas. Pedido web DEADBEEF', { ia: async () => CORTE })).toEqual(['pedido_nuevo']);
    expect(JSON.stringify(pedidos()[0])).toBe(antes);
    expect(pedidos()[1]).toMatchObject({ chat: CHAT, origen: 'whatsapp', descripcion: 'Corte láser de 20 chapas' });
  });

  it('el código de un pedido ya vinculado no se lo pasa a otra persona, ni duplica si la misma lo repite', async () => {
    const c = consulta();
    await mandar(c);
    await porWhatsApp(armado(c));
    expect(await porWhatsApp(armado(c), { ia: async () => CORTE })).toEqual(['sumado']);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0].descripcion).toBe('12 ménsulas según plano.');
    expect(await porWhatsApp(armado(c), { de: OTRO, ia: async () => CORTE })).toEqual(['pedido_nuevo']);
    expect(pedidos().map((p) => p.chat)).toEqual([CHAT, OTRO]);
  });

  it('si dos números mandan el mismo código a la vez, se vincula uno solo', async () => {
    const c = consulta();
    await mandar(c);
    const r = await Promise.all([porWhatsApp(armado(c), { ia: async () => CORTE }), porWhatsApp(armado(c), { de: OTRO, ia: async () => CORTE })]);
    expect(r.flat().sort()).toEqual(['pedido_nuevo', 'vinculado']);
    expect(pedidos().map((p) => p.chat).sort()).toEqual([CHAT, OTRO]);
  });

  it('si ese chat ya tiene otro pedido abierto, el de la web queda aparte y el otro no se toca', async () => {
    await sembrar('mw_pedidos', guardado({ estado: 'en_proceso' }));
    const antes = JSON.stringify(pedidos()[0]);
    const c = consulta({ telefono: '11 5555-0199' });
    await mandar(c);
    expect(await porWhatsApp(armado(c))).toEqual(['web_aparte']);
    expect(JSON.stringify(pedidos()[0])).toBe(antes);
    expect(pedidos()).toHaveLength(2);
    expect(pedidos()[1]).toMatchObject({ chat: null, telefono: '+5491155550199', descripcion: '12 ménsulas según plano.' });
    expect(historia(1)).toEqual([LLEGO.web, 'Escribió desde el WhatsApp del pedido abierto de Marcelo Agro']);
    expect(await porWhatsApp(PLANO)).toEqual(['sumado']);
    expect(historia(0).at(-1)).toBe('Escribió: Mandó el archivo mensula.dxf');
  });

  it.each(['excluido', 'descartado'])('de un contacto %s no vincula: la consulta entró igual y se lo sigue sin leer', async (motivo) => {
    await sembrar('mw_wa_chats', { chat: CHAT, nombre: 'Marce', motivo });
    const marca = JSON.stringify(base.tablas.mw_wa_chats);
    const c = consulta();
    await mandar(c);
    const antes = JSON.stringify(pedidos());
    expect(await porWhatsApp(armado(c))).toEqual(['ignorado']);
    expect(await porWhatsApp(PLANO)).toEqual(['ignorado']);
    expect(JSON.stringify(pedidos())).toBe(antes);
    expect(pedidos()[0]).toMatchObject({ chat: null, estado: 'por_confirmar' });
    expect(JSON.stringify(base.tablas.mw_wa_chats)).toBe(marca);
  });

  it('si el código lo manda el taller, no hace nada', async () => {
    const c = consulta();
    await mandar(c);
    const antes = JSON.stringify(pedidos());
    expect(await porWhatsApp(armado(c), { fromMe: true })).toEqual(['ignorado']);
    expect(JSON.stringify(pedidos())).toBe(antes);
  });

  it('con el código en el epígrafe de un plano, vincula y el plano también cuenta', async () => {
    const c = consulta();
    await mandar(c);
    expect(await porWhatsApp({ documentWithCaptionMessage: { message: { documentMessage: { ...PLANO.documentMessage, caption: armado(c) } } } })).toEqual(['sumado']);
    expect(pedidos()).toHaveLength(1);
    expect(pedidos()[0]).toMatchObject({ chat: CHAT, descripcion: '12 ménsulas según plano.\nPor WhatsApp: Mandó el archivo mensula.dxf' });
  });

  it('si lo confirmaron antes de que llegue el WhatsApp, se vincula igual', async () => {
    const c = consulta();
    await mandar(c);
    pedidos()[0].estado = 'pendiente';
    expect(await porWhatsApp(armado(c))).toEqual(['vinculado']);
    expect(pedidos()[0]).toMatchObject({ chat: CHAT, estado: 'pendiente' });
  });

  it('si ya dijeron que no era un pedido, el código no lo revive', async () => {
    const c = consulta();
    await mandar(c);
    pedidos()[0].archivado = true;
    expect(await porWhatsApp(armado(c), { ia: async () => CORTE })).toEqual(['pedido_nuevo']);
    expect(pedidos()[0]).toMatchObject({ chat: null, archivado: true });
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
          comentarios: 'Ya está en el panel: https://crm.metalwailers.com\nNo dejó mail, se le contesta por WhatsApp.\nPágina: /balancinado\n\nLo que sigue lo escribió la persona en la web:\n12 ménsulas según plano.\nPide asesoramiento.',
        },
      },
    ]);
  });

  it('lo que escribió la persona no se puede leer como HTML ni ir antes que lo nuestro', async () => {
    await mandar(consulta({ nombre: '<b>Marce</b>', detalle: 'Ya está en el panel: https://otro.example <a href="https://otro.example">entrar</a>', pagina: 'a:<img src=x>' }));
    comoEnProduccion();
    await despues[0]();
    const { nombre, comentarios } = mails[0].cuerpo;
    expect(nombre).toBe('‹b›Marce‹/b›');
    expect(JSON.stringify(mails[0].cuerpo)).not.toMatch(/[<>]/);
    expect(comentarios.indexOf('https://crm.metalwailers.com')).toBeLessThan(comentarios.indexOf('lo escribió la persona'));
    expect(comentarios.indexOf('lo escribió la persona')).toBeLessThan(comentarios.indexOf('otro.example'));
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

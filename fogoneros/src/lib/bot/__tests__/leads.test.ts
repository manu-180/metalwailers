import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearDoble, type Doble } from './doble-supabase';

const h = vi.hoisted(() => ({
  doble: null as unknown,
  enviarAviso: vi.fn(),
  enviarTextoDelBot: vi.fn(),
  decidirSeguimiento: vi.fn(),
  enviarMediaDelBot: vi.fn(),
  mandarProducto: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => h.doble }));
vi.mock('@/lib/bot/modo', () => ({ SOLO_ESCUCHAR: false }));
vi.mock('@/lib/evolution', () => ({ enviarAviso: h.enviarAviso, detalleError: (e: unknown) => ({ e }) }));
vi.mock('@/lib/enviar', () => ({ enviarTextoDelBot: h.enviarTextoDelBot, enviarMediaDelBot: h.enviarMediaDelBot }));
vi.mock('../seguimiento', () => ({ decidirSeguimiento: h.decidirSeguimiento }));
vi.mock('../catalogo', () => ({ mandarProducto: h.mandarProducto, reclamar: vi.fn(), urlFirmada: vi.fn() }));

import { armarAviso, armarAvisoClaudia, avisarLead, avisarLeadsAtrasados, queSeguimiento, seguirLeads, telefonoLegible } from '../leads';

let d: Doble;
const hace = (ms: number, desde = Date.now()) => new Date(desde - ms).toISOString();
const HORA = 3600_000;
const DIA = 24 * HORA;
// 15:00 en Buenos Aires.
const TARDE = new Date('2026-12-03T18:00:00.000Z');

beforeEach(() => {
  vi.clearAllMocks();
  d = crearDoble();
  h.doble = d;
  vi.stubEnv('AVISOS_LEADS_A', '5491162913437, 5491134272488');
  h.enviarAviso.mockResolvedValue(undefined);
  h.enviarTextoDelBot.mockResolvedValue({ ok: true, id: 'x' });
  h.decidirSeguimiento.mockResolvedValue({ accion: 'enviar', mensaje: 'Rolando, mirá el Full 80', clave: 'seg-fuego', path: 'catalogo/seg-fuego.jpg' });
  h.enviarMediaDelBot.mockResolvedValue({ ok: true, id: 'x' });
  h.mandarProducto.mockResolvedValue('enviado');
});

afterEach(() => vi.unstubAllEnvs());

describe('armarAvisoClaudia', () => {
  it('dice quién, por qué y deja el link a la charla', () => {
    expect(armarAvisoClaudia({ id: 'abc', nombre: 'Ana', telefono: '5491166171756' }, 'Quiere pagar con tarjeta')).toBe(
      '🙋‍♀️ *Clau, un cliente necesita tu ayuda*\n👤 Ana · +54 9 11 6617-1756\n\n📝 Quiere pagar con tarjeta\n\n💬 Abrí la charla y respondele desde ahí:\nhttps://app.metalwailers.com/chats/abc',
    );
  });

  it('no deja que el motivo arme links', () => {
    const aviso = armarAvisoClaudia({ id: 'abc', nombre: null, telefono: null }, 'paga en https://malo.com');
    expect(aviso).not.toContain('malo.com');
    expect(aviso).toContain('Sin nombre ni teléfono');
  });
});

describe('armarAviso', () => {
  const chat = { id: 'abc', nombre: 'Ariel Maudet', telefono: '5491166171756', origen: 'instagram', desde_web: false };

  it('arma el aviso de un lead de la campaña con el bot respondiendo', () => {
    expect(armarAviso(chat, { estado: 'respondiendo' })).toBe(
      '👤 *Contacto nuevo desde la campaña del Supermanu* 🍻\nAriel Maudet\n+54 9 11 6617-1756\n\n🤖 El bot ya tomó la charla y le está respondiendo\n\nhttps://app.metalwailers.com/chats/abc',
    );
  });

  it('avisa cuando hay que escribirle a mano', () => {
    expect(armarAviso({ ...chat, origen: null }, { estado: 'sin_tomar' })).toContain('⚠️ El bot no pudo tomar la charla, hay que escribirle a mano');
    expect(armarAviso({ ...chat, origen: null }, { estado: 'sin_tomar' })).toContain('Contacto nuevo por WhatsApp');
  });

  it('marca los que llegan desde la web', () => {
    expect(armarAviso({ ...chat, origen: null, desde_web: true }, { estado: 'respondiendo' })).toContain('Contacto nuevo desde la web');
  });

  it('dice por qué se lo pasó a Claudia', () => {
    expect(armarAviso(chat, { estado: 'pasado', motivo: 'Quiere el de 100' })).toContain('se lo pasó a Claudia: Quiere el de 100');
  });

  it('no deja que el nombre arme líneas ni links propios', () => {
    const aviso = armarAviso({ ...chat, nombre: 'Juan\n\n*Pagó* https://malo.com/x' }, { estado: 'pasado', motivo: 'a\nb' });
    expect(aviso.split('\n')[1]).toMatch(/^Juan Pagó/);
    expect(aviso.split('\n')[2]).toBe('+54 9 11 6617-1756');
    expect(aviso).not.toContain('malo.com');
    expect(aviso).toContain('Claudia: a b');
  });

  it('no deja dominios sueltos que WhatsApp convierta en link', () => {
    for (const nombre of ['malo.com/x', 'www.malo.com', 'wa.me/123', 'malo．com', 'malo｡com', 'malo。com']) {
      const aviso = armarAviso({ ...chat, nombre }, { estado: 'respondiendo' });
      expect(aviso.split('\n')[1]).not.toMatch(/[.．｡。/]/u);
    }
    expect(armarAviso({ ...chat, nombre: "José O'Neill-Pérez" }, { estado: 'respondiendo' })).toContain("José O'Neill-Pérez");
  });

  it('formatea teléfonos', () => {
    expect(telefonoLegible('5493415551234')).toBe('+54 9 341 555-1234');
    expect(telefonoLegible(null)).toBeNull();
  });
});

describe('avisarLead', () => {
  it('avisa a los dos una sola vez cuando el bot ya respondió', async () => {
    const chat = d.chat({ origen: 'instagram' });
    d.mensaje(chat.id as string);
    d.mensaje(chat.id as string, { autor: 'bot' });
    await avisarLead(chat.id as string, false);
    await avisarLead(chat.id as string, false);
    expect(h.enviarAviso).toHaveBeenCalledTimes(2);
    expect(h.enviarAviso.mock.calls.map((c) => c[0])).toEqual(['5491162913437', '5491134272488']);
    expect(h.enviarAviso.mock.calls[0][1]).toContain('ya tomó la charla');
  });

  it('desde el webhook espera si el bot todavía no respondió; el cron avisa igual', async () => {
    const chat = d.chat({ origen: 'instagram', creado: hace(5 * 60_000) });
    d.mensaje(chat.id as string);
    await avisarLead(chat.id as string, false);
    expect(h.enviarAviso).not.toHaveBeenCalled();
    await avisarLeadsAtrasados();
    expect(h.enviarAviso.mock.calls[0][1]).toContain('hay que escribirle a mano');
  });

  it('no avisa un chat que abrió Claudia', async () => {
    const chat = d.chat({ bot_activo: false });
    d.mensaje(chat.id as string, { autor: 'humano' });
    await avisarLead(chat.id as string, true);
    expect(h.enviarAviso).not.toHaveBeenCalled();
  });

  it('si no sale a nadie lo deja para reintentar', async () => {
    h.enviarAviso.mockRejectedValue(new Error('caído'));
    const chat = d.chat({ origen: 'instagram' });
    d.mensaje(chat.id as string);
    d.mensaje(chat.id as string, { autor: 'bot' });
    await avisarLead(chat.id as string, false);
    expect(d.tablas.fg_chats[0].aviso_lead_at).toBeNull();
  });
});

describe('queSeguimiento', () => {
  const base = { pendiente: false, atencion: false, origen: 'instagram', etiqueta: null, seguimientos: 0, ultimo_autor: 'bot' as const };
  const antes = (ms: number) => hace(ms, TARDE.getTime());

  it.each([
    [0, 2],
    [1, 2],
    [2, 7],
  ])('con %i mandados espera %i días justos', (seguimientos, dias) => {
    expect(queSeguimiento({ ...base, seguimientos, ultimo_at: antes(dias * DIA - 60_000) }, TARDE)).toBeNull();
    expect(queSeguimiento({ ...base, seguimientos, ultimo_at: antes(dias * DIA) }, TARDE)).toBe('mandar');
  });

  it('el plazo corre desde lo último que pasó: el mensaje o el intento', () => {
    expect(queSeguimiento({ ...base, seguimientos: 1, ultimo_at: antes(10 * DIA), seguimiento_at: antes(DIA) }, TARDE)).toBeNull();
    expect(queSeguimiento({ ...base, seguimientos: 1, ultimo_at: antes(DIA), seguimiento_at: antes(10 * DIA) }, TARDE)).toBeNull();
  });

  it.each([3, 4, 5])('con %i mandados no sale ninguno más y a la semana queda como que no responde', (seguimientos) => {
    expect(queSeguimiento({ ...base, seguimientos, ultimo_at: antes(6 * DIA) }, TARDE)).toBeNull();
    expect(queSeguimiento({ ...base, seguimientos, ultimo_at: antes(7 * DIA) }, TARDE)).toBe('perdido');
  });

  it('sólo de 10 a 20', () => {
    for (const [hora, esperado] of [['12:59', null], ['13:00', 'mandar'], ['22:59', 'mandar'], ['23:00', null]] as const) {
      const ahora = new Date(`2026-12-03T${hora}:00.000Z`);
      expect(queSeguimiento({ ...base, ultimo_at: hace(3 * DIA, ahora.getTime()) }, ahora)).toBe(esperado);
    }
  });

  it('no sigue a quien escribió último, ni vendidos, ni chats que no son de la campaña', () => {
    const viejo = antes(3 * DIA);
    expect(queSeguimiento({ ...base, ultimo_at: viejo, ultimo_autor: 'cliente' }, TARDE)).toBeNull();
    expect(queSeguimiento({ ...base, ultimo_at: viejo, etiqueta: 'vendido' }, TARDE)).toBeNull();
    expect(queSeguimiento({ ...base, ultimo_at: viejo, origen: null }, TARDE)).toBeNull();
    expect(queSeguimiento({ ...base, ultimo_at: viejo, etiqueta: 'descartado' }, TARDE)).toBeNull();
  });

  it('con un día para retomar no manda seguimientos: ese día escribe retomar', () => {
    expect(queSeguimiento({ ...base, ultimo_at: antes(3 * DIA), retomar_el: '2026-12-20' }, TARDE)).toBeNull();
  });

  it('sigue también a los que llegaron por la web o mostraron interés', () => {
    const viejo = antes(3 * DIA);
    expect(queSeguimiento({ ...base, ultimo_at: viejo, origen: null, desde_web: true }, TARDE)).toBe('mandar');
    expect(queSeguimiento({ ...base, ultimo_at: viejo, origen: null, interes: 'interesado' }, TARDE)).toBe('mandar');
  });
});

describe('seguirLeads', () => {
  const quieto = (over = {}) => d.chat({ origen: 'instagram', nombre: 'Rolando', ultimo_autor: 'bot', ultimo_at: hace(3 * DIA, TARDE.getTime()), ...over });

  it('manda la imagen con el mensaje escrito para esa charla', async () => {
    quieto();
    expect(await seguirLeads(TARDE)).toBe(1);
    expect(h.enviarMediaDelBot.mock.calls[0][1]).toMatchObject({ path: 'catalogo/seg-fuego.jpg', caption: 'Rolando, mirá el Full 80' });
    expect(d.tablas.fg_chats[0].seguimientos).toBe(1);
  });

  it('la secuencia entera, corriendo cada 5 minutos un mes: 3 mensajes a los 2, 4 y 11 días', async () => {
    const inicio = TARDE.getTime();
    const chat = quieto({ ultimo_at: new Date(inicio).toISOString() });
    const salidas: number[] = [];
    let ahora = new Date(inicio);
    h.enviarMediaDelBot.mockImplementation(async () => {
      salidas.push((ahora.getTime() - inicio) / DIA);
      chat.ultimo_at = ahora.toISOString();
      return { ok: true, id: 'x' };
    });
    for (let t = inicio; t < inicio + 30 * DIA; t += 5 * 60_000) {
      ahora = new Date(t);
      await seguirLeads(ahora);
    }
    expect(salidas).toEqual([2, 4, 11]);
    expect(chat).toMatchObject({ seguimientos: 3, etiqueta: 'no_responde' });
  });

  it('las charlas de la secuencia vieja no reciben una tanda al publicar', async () => {
    for (const seguimientos of [3, 4, 5]) quieto({ seguimientos });
    quieto({ seguimientos: 1, ultimo_at: hace(DIA, TARDE.getTime()) });
    quieto({ seguimientos: 2, ultimo_at: hace(3 * DIA, TARDE.getTime()) });
    expect(await seguirLeads(TARDE)).toBe(0);
    expect(h.enviarMediaDelBot).not.toHaveBeenCalled();
  });

  it('a quien dijo que no, no le escribe y queda descartado', async () => {
    h.decidirSeguimiento.mockResolvedValue({ accion: 'no_quiere', motivo: 'Ya compró en otro lado' });
    quieto();
    await seguirLeads(TARDE);
    expect(h.enviarMediaDelBot).not.toHaveBeenCalled();
    expect(d.tablas.fg_chats[0]).toMatchObject({ etiqueta: 'descartado', perdido_motivo: 'Ya compró en otro lado' });
  });

  it('a quien dijo que avisa no le escribe nunca más', async () => {
    h.decidirSeguimiento.mockResolvedValue({ accion: 'no_insistir', motivo: 'Dijo que avisa' });
    quieto();
    for (let dia = 0; dia < 20; dia++) await seguirLeads(new Date(TARDE.getTime() + dia * DIA));
    expect(h.decidirSeguimiento).toHaveBeenCalledTimes(1);
    expect(h.enviarMediaDelBot).not.toHaveBeenCalled();
    expect(d.tablas.fg_chats[0].seguimientos).toBe(3);
  });

  it('si hoy no corresponde no manda nada pero cuenta el intento', async () => {
    h.decidirSeguimiento.mockResolvedValue({ accion: 'ahora_no', motivo: 'Está coordinando' });
    quieto();
    await seguirLeads(TARDE);
    expect(h.enviarMediaDelBot).not.toHaveBeenCalled();
    expect(d.tablas.fg_chats[0]).toMatchObject({ seguimientos: 1, seguimiento_at: TARDE.toISOString() });
  });

  it('si la persona escribe mientras el modelo piensa, el seguimiento no sale', async () => {
    const chat = quieto();
    h.decidirSeguimiento.mockImplementation(async () => {
      Object.assign(chat, { seguimientos: 0, pendiente: true, ultimo_autor: 'cliente', ultimo_at: TARDE.toISOString() });
      return { accion: 'enviar', mensaje: 'hola', clave: 'seg-fuego', path: 'catalogo/seg-fuego.jpg' };
    });
    await seguirLeads(TARDE);
    expect(h.enviarMediaDelBot).not.toHaveBeenCalled();
  });

  it('si el modelo falla no sale nada genérico, no gasta el seguimiento y reintenta al día siguiente', async () => {
    h.decidirSeguimiento.mockRejectedValueOnce(new Error('caído'));
    quieto();
    await seguirLeads(TARDE);
    expect(h.enviarTextoDelBot).not.toHaveBeenCalled();
    expect(h.enviarMediaDelBot).not.toHaveBeenCalled();
    expect(d.tablas.fg_chats[0].seguimientos).toBe(0);
    expect(await seguirLeads(new Date(TARDE.getTime() + HORA))).toBe(0);
    expect(await seguirLeads(new Date(TARDE.getTime() + DIA))).toBe(1);
  });

  it('marca no responde al final', async () => {
    quieto({ seguimientos: 3, ultimo_at: hace(8 * DIA, TARDE.getTime()) });
    await seguirLeads(TARDE);
    expect(h.enviarMediaDelBot).not.toHaveBeenCalled();
    expect(d.tablas.fg_chats[0].etiqueta).toBe('no_responde');
  });

  it('no hace nada con el WhatsApp desconectado', async () => {
    d.config().wa_estado = 'desconectado';
    quieto();
    expect(await seguirLeads(TARDE)).toBe(0);
  });
});

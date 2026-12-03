import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearDoble, type Doble } from './doble-supabase';
import type { MensajeEntrante } from '../parseo';

const h = vi.hoisted(() => ({
  doble: null as unknown,
  procesarMedia: vi.fn(),
  programarTurno: vi.fn(),
  procesarChat: vi.fn(),
  refrescarEstado: vi.fn(),
  repararMedia: vi.fn(),
  enviarTexto: vi.fn(),
  enviarAudio: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => h.doble }));
vi.mock('@/lib/bot/modo', () => ({ SOLO_ESCUCHAR: true }));
vi.mock('@/lib/media', () => ({
  esMedia: (t: string) => t !== 'texto' && t !== 'otro',
  procesarMedia: h.procesarMedia,
  repararMedia: h.repararMedia,
}));
vi.mock('../turno', () => ({ programarTurno: h.programarTurno, procesarChat: h.procesarChat }));
vi.mock('@/lib/vinculacion', () => ({ refrescarEstado: h.refrescarEstado }));
vi.mock('@/lib/evolution', () => ({
  enviarTexto: h.enviarTexto,
  enviarAudio: h.enviarAudio,
  detalleError: (e: unknown) => ({ error: String(e) }),
  mensajeDeEnvio: () => 'fallo',
}));

import { SOLO_ESCUCHAR } from '@/lib/bot/modo';
import { enviarAudioDelBot, enviarTextoDelBot, registrarYEnviar } from '@/lib/enviar';
import { correrCron } from '../cron';
import { ejecutarTarea, registrarEntrante } from '../entrada';

let d: Doble;
const hace = (ms: number) => new Date(Date.now() - ms).toISOString();

function entrante(over: Partial<MensajeEntrante> = {}): MensajeEntrante {
  return {
    waId: 'W1',
    fromMe: false,
    jid: '5491155550000@s.whatsapp.net',
    lid: null,
    telefono: '5491155550000',
    nombre: 'Juan',
    tipo: 'texto',
    texto: 'Hola, quiero info del fogonero',
    mime: null,
    nombreArchivo: null,
    tamano: null,
    origen: null,
    anuncioId: null,
    ctwaClid: null,
    atrasado: false,
    enviadoAt: '2026-12-01T13:00:00.000Z',
    crudo: {},
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  d = crearDoble();
  h.doble = d;
  h.refrescarEstado.mockResolvedValue(undefined);
  h.enviarTexto.mockResolvedValue('WA-SALIENTE');
  h.enviarAudio.mockResolvedValue('WA-SALIENTE');
});

describe('solo escuchar', () => {
  it('está prendido en el código', () => {
    expect(SOLO_ESCUCHAR).toBe(true);
  });

  it('guarda lo que escribe el cliente y no programa ningún turno', async () => {
    const tarea = await registrarEntrante(entrante(), 0);
    expect(tarea).toBeNull();
    expect(d.tablas.fg_mensajes).toHaveLength(1);
    expect(d.tablas.fg_mensajes[0]).toMatchObject({ autor: 'cliente', wa_at: '2026-12-01T13:00:00.000Z' });
    expect(d.tablas.fg_chats[0].bot_activo).toBe(false);
    expect(h.programarTurno).not.toHaveBeenCalled();
  });

  it('la media se procesa para verla en el panel pero no dispara turno', async () => {
    const tarea = await registrarEntrante(entrante({ tipo: 'audio', texto: null }), 0);
    expect(tarea?.tipo).toBe('media');
    await ejecutarTarea(tarea!);
    expect(h.procesarMedia).toHaveBeenCalledTimes(1);
    expect(h.programarTurno).not.toHaveBeenCalled();
  });

  it('un mensaje atrasado se guarda igual y no marca atención', async () => {
    await registrarEntrante(entrante({ atrasado: true }), 0);
    expect(d.tablas.fg_mensajes).toHaveLength(1);
    expect(d.tablas.fg_chats[0].atencion).toBe(false);
  });

  it('lo que Claudia manda desde el celular queda como humano, aunque llegue atrasado', async () => {
    await registrarEntrante(entrante(), 0);
    await registrarEntrante(entrante({ waId: 'W2', fromMe: true, nombre: null, texto: 'hola! te paso precios' }), 0);
    await registrarEntrante(entrante({ waId: 'W3', fromMe: true, nombre: null, texto: 'seguimos', atrasado: true }), 0);
    expect(d.tablas.fg_mensajes.map((m) => m.autor)).toEqual(['cliente', 'humano', 'humano']);
  });

  it('el bot no puede mandar nada: ni texto ni audio llegan a WhatsApp', async () => {
    const chat = d.chat();
    const destino = { id: chat.id as string, jid: chat.jid as string, telefono: null };
    const texto = await enviarTextoDelBot(destino, 'hola', 0);
    const audio = await enviarAudioDelBot(destino, { base64: 'x', path: 'a.ogg', mime: null, nombre: null }, 0);
    const directo = await registrarYEnviar(destino, { autor: 'bot', tipo: 'texto', texto: 'x', mandar: h.enviarTexto });
    expect([texto.ok, audio.ok, directo.ok]).toEqual([false, false, false]);
    expect(h.enviarTexto).not.toHaveBeenCalled();
    expect(h.enviarAudio).not.toHaveBeenCalled();
    expect(d.tablas.fg_mensajes).toHaveLength(0);
  });

  it('lo que Claudia escribe desde el panel sí sale', async () => {
    const chat = d.chat();
    const r = await registrarYEnviar(
      { id: chat.id as string, jid: chat.jid as string, telefono: null },
      { autor: 'humano', tipo: 'texto', texto: 'hola', mandar: h.enviarTexto },
    );
    expect(r.ok).toBe(true);
    expect(h.enviarTexto).toHaveBeenCalledTimes(1);
  });

  it('el cron no procesa pendientes ni los marca como demorados', async () => {
    d.chat({ pendiente: true, pendiente_desde: hace(60 * 60 * 1000) });
    await correrCron(Date.now());
    expect(h.procesarChat).not.toHaveBeenCalled();
    expect(d.tablas.fg_chats[0].atencion).toBe(false);
    expect(h.refrescarEstado).toHaveBeenCalled();
  });
});

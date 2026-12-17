import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearDoble, type Doble } from './doble-supabase';

const h = vi.hoisted(() => ({
  doble: null as unknown,
  orden: [] as string[],
  enviarTexto: vi.fn(),
  enviarAudio: vi.fn(),
  pedirRespuesta: vi.fn(),
  cargarBienvenida: vi.fn(),
  mandarProducto: vi.fn(),
}));

vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: () => h.doble }));
vi.mock('@/lib/bot/modo', () => ({ SOLO_ESCUCHAR: false, LINKS_DE_COMPRA: false }));
vi.mock('@/lib/evolution', async (original) => ({
  ...(await original<typeof import('@/lib/evolution')>()),
  enviarTexto: h.enviarTexto,
  enviarAudio: h.enviarAudio,
  enviarAviso: vi.fn(),
}));
vi.mock('@/lib/anthropic', () => ({ pedirRespuesta: h.pedirRespuesta, esErrorPermanente: () => false }));
vi.mock('@/lib/media', () => ({ leerDelBucket: async () => Buffer.from('audio'), leerAdjunto: async () => null }));
vi.mock('../catalogo', async (original) => ({
  ...(await original<typeof import('../catalogo')>()),
  cargarBienvenida: h.cargarBienvenida,
  mandarProducto: h.mandarProducto,
  cargarCatalogo: async () => [],
}));

import { PREGUNTA_DE_BIENVENIDA } from '../prompt';
import { procesarChat } from '../turno';

let d: Doble;
const FLYERS = {
  clave: 'bienvenida',
  nombre: 'Flyers de bienvenida',
  link: null,
  medios: [{ tipo: 'imagen', path: 'catalogo/flyer-bienvenida-patas.jpg', mime: 'image/jpeg', orden: 0 }],
};
const textoDelTurno = () => h.pedirRespuesta.mock.calls[0][0].system.at(-1).text as string;

beforeEach(() => {
  vi.clearAllMocks();
  h.orden.length = 0;
  d = crearDoble();
  h.doble = d;
  h.enviarTexto.mockImplementation(async (_n: string, t: string) => {
    h.orden.push(`texto:${t.slice(0, 4)}`);
    return `wa-${h.orden.length}`;
  });
  h.enviarAudio.mockImplementation(async () => {
    h.orden.push('audio');
    return `wa-a${h.orden.length}`;
  });
  h.cargarBienvenida.mockResolvedValue(FLYERS);
  h.mandarProducto.mockImplementation(async () => {
    h.orden.push('flyers');
    return 'enviado';
  });
  h.pedirRespuesta.mockImplementation(async () => {
    h.orden.push('modelo');
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Contame para cuantas personas?' }] };
  });
});

describe('bienvenida: audio, tres flyers y una pregunta', () => {
  it('manda saludo, audio y flyers en ese orden, y recién ahí el modelo pregunta', async () => {
    const chat = d.chat();
    d.mensaje(chat.id as string, { texto: 'Hola! Quiero precios y medidas del fogonero' });
    await procesarChat(chat.id as string);

    expect(h.orden).toEqual(['texto:Hola', 'audio', 'flyers', 'modelo', 'texto:Cont']);
    const [, producto, , maximo, conLink, conPie] = h.mandarProducto.mock.calls[0];
    expect(producto.clave).toBe('bienvenida');
    expect([maximo, conLink, conPie]).toEqual([Infinity, false, false]);
    expect(textoDelTurno()).toContain('los tres flyers de bienvenida');
    expect(textoDelTurno()).toContain('de qué zona sos');
  });

  it('sin flyers cargados sigue como antes', async () => {
    h.cargarBienvenida.mockResolvedValue(null);
    const chat = d.chat();
    d.mensaje(chat.id as string, { texto: 'hola' });
    await procesarChat(chat.id as string);

    expect(h.mandarProducto).not.toHaveBeenCalled();
    expect(textoDelTurno()).not.toContain('flyers de bienvenida');
    expect(textoDelTurno()).toContain('audio de bienvenida');
  });

  it('si los flyers no salen, lo marca para atención y el modelo no los nombra', async () => {
    h.mandarProducto.mockResolvedValue('fallo');
    const chat = d.chat();
    d.mensaje(chat.id as string, { texto: 'hola' });
    await procesarChat(chat.id as string);

    expect(chat.atencion).toBe(true);
    expect(textoDelTurno()).not.toContain('flyers de bienvenida');
  });

  it('una vez saludado no vuelve a mandar flyers', async () => {
    const chat = d.chat({ saludo_enviado: true, atendido_hasta: '2020-01-01T00:00:00.000Z' });
    d.mensaje(chat.id as string, { texto: 'para 10' });
    await procesarChat(chat.id as string);

    expect(h.mandarProducto).not.toHaveBeenCalled();
  });
});

describe('quien sólo pide info en el primer contacto nunca pasa a Claudia', () => {
  const pase = { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'pasar_a_claudia', input: { motivo: 'pide info' } }] };
  const enviados = () => h.enviarTexto.mock.calls.map((c) => c[1] as string);

  it.each(['Info', 'me pasas valor', 'cuanto sale', 'Hola! Quiero precios y medidas del fogonero', 'Hola'])('"%s" termina con la pregunta de bienvenida aunque el modelo quiera pasarla', async (texto) => {
    h.pedirRespuesta.mockResolvedValue(pase);
    const chat = d.chat();
    d.mensaje(chat.id as string, { texto });
    await procesarChat(chat.id as string);

    expect(enviados().at(-1)).toBe(PREGUNTA_DE_BIENVENIDA);
    expect(enviados().join(' ')).not.toMatch(/Claudia|compañera/);
    expect(chat).toMatchObject({ bot_activo: true, atencion: false });
  });

  it('si el modelo falla, igual sale la pregunta', async () => {
    h.pedirRespuesta.mockResolvedValue({ stop_reason: 'refusal', content: [] });
    const chat = d.chat();
    d.mensaje(chat.id as string, { texto: 'Info' });
    await procesarChat(chat.id as string);
    expect(enviados().at(-1)).toBe(PREGUNTA_DE_BIENVENIDA);
    expect(chat.bot_activo).toBe(true);
  });

  it('una pregunta puntual que no sabe sí se pasa', async () => {
    h.pedirRespuesta.mockResolvedValue(pase);
    const chat = d.chat();
    d.mensaje(chat.id as string, { texto: 'hacen factura A para una empresa?' });
    await procesarChat(chat.id as string);
    expect(chat).toMatchObject({ bot_activo: false, atencion: true });
  });
});

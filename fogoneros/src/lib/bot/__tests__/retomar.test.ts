import { describe, expect, it } from 'vitest';
import { hoyEnArgentina, sumarDias } from '../dia';
import { armarPedidoRetomar, HERRAMIENTA_RETOMAR, leerDecisionRetomar } from '../seguimiento-pedido';
import type { Mensaje } from '../../tipos';

const msj = (autor: Mensaje['autor'], texto: string, min: number): Mensaje => ({
  id: `m${min}`, chat_id: 'c', wa_id: null, borrado_at: null, autor, tipo: 'texto', texto, transcripcion: null,
  media_path: null, media_mime: null, media_nombre: null, estado: 'ok', error: null,
  creado: new Date(Date.UTC(2026, 11, 1, 15, min)).toISOString(),
});
const base = { contexto: [{ titulo: 'x', contenido: 'y' }], notas: [], ahora: new Date('2026-12-20T14:00:00Z') };

describe('día en Argentina', () => {
  it('a las 23 de Argentina sigue siendo el mismo día', () => {
    expect(hoyEnArgentina(new Date('2026-12-10T02:30:00Z'))).toBe('2026-12-09');
  });
  it('suma días cruzando el mes', () => {
    expect(sumarDias('2026-12-25', 10)).toBe('2027-01-04');
  });
});

describe('armarPedidoRetomar', () => {
  it('lleva lo que pidió Claudia', () => {
    const p = armarPedidoRetomar({ ...base, mensajes: [msj('cliente', 'hola', 1), msj('bot', 'te paso precios', 2)], nota: 'ofrecele el Full 100' })!;
    expect(p.system.at(-1)!.text).toContain('ofrecele el Full 100');
    expect(p.messages.at(-1)!.role).toBe('user');
  });

  it('si la persona habló último, la marca va en su mismo turno', () => {
    const p = armarPedidoRetomar({ ...base, mensajes: [msj('cliente', 'precio?', 1), msj('bot', 'te paso precios', 2), msj('cliente', 'te escribo en enero', 3)], nota: null })!;
    const roles = p.messages.map((m) => m.role);
    expect(roles).toEqual(['user', 'assistant', 'user']);
    expect(JSON.stringify(p.messages.at(-1)!.content)).toContain('te escribo en enero');
    expect(JSON.stringify(p.messages.at(-1)!.content)).toContain('Retomar');
  });

  it('sin charla no hay nada que retomar', () => {
    expect(armarPedidoRetomar({ ...base, mensajes: [], nota: 'x' })).toBeNull();
  });
});

describe('leerDecisionRetomar', () => {
  const llamada = (input: unknown) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: HERRAMIENTA_RETOMAR, input }] });
  it('enviar devuelve el mensaje limpio', () => {
    expect(leerDecisionRetomar(llamada({ accion: 'enviar', motivo: 'x', mensaje: 'hola, seguís con ganas del 100?' }))).toEqual({ accion: 'enviar', mensaje: 'hola, seguís con ganas del 100?' });
  });
  it('ahora_no trae el motivo', () => {
    expect(leerDecisionRetomar(llamada({ accion: 'ahora_no', motivo: 'ya compró', mensaje: '' }))).toEqual({ accion: 'ahora_no', motivo: 'ya compró' });
  });
  it('sin llamada o sin texto no sale nada', () => {
    expect(leerDecisionRetomar({ stop_reason: 'end_turn', content: [] })).toBeNull();
    expect(leerDecisionRetomar(llamada({ accion: 'enviar', motivo: 'x', mensaje: '  ' }))).toBeNull();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { completarRespuesta, type Pedido, type Situacion } from '../completar';
import { fraseDePase, PREGUNTA_SIN_FLYERS } from '../prompt';

const DIA = new Date('2026-12-16T15:00:00Z');
const NOCHE = new Date('2026-12-16T23:30:00Z');
const pedido: Pedido = { system: [], messages: [{ role: 'user', content: 'x' }], tools: [] };
const texto = (t: string) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: t }] }) as never;
const pase = (t?: string) =>
  ({ stop_reason: 'tool_use', content: [...(t ? [{ type: 'text', text: t }] : []), { type: 'tool_use', id: 't1', name: 'pasar_a_claudia', input: { motivo: 'm' } }] }) as never;
const charla = (over: Partial<Situacion> = {}): Situacion => ({ ahora: DIA, primerContacto: false, flyersMandados: false, escrito: ['hola'], ...over });

describe('completarRespuesta', () => {
  it('más adelante en la charla, si pasa a quien sólo pidió precio, se le pide que conteste', async () => {
    const pedir = vi.fn().mockResolvedValue(texto('El de 80 sale $436.000. Lo querés con estaca?'));
    const r = await completarRespuesta(pedir, pedido, pase(), charla({ escrito: ['me pasas valor del de 80'] }));
    expect(r.pasarMotivo).toBeNull();
    expect(r.partes[0]).toContain('$436.000');
    expect(pedir.mock.calls[0][0].messages.at(-1).content[0]).toMatchObject({ type: 'tool_result', tool_use_id: 't1' });
  });

  it('si insiste en pasarla, la pasa con la frase y no pregunta una tercera vez', async () => {
    const pedir = vi.fn().mockResolvedValue(pase());
    const r = await completarRespuesta(pedir, pedido, pase(), charla({ escrito: ['precio'] }));
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ pasarMotivo: 'm', partes: [fraseDePase(DIA)] });
  });

  it('un pase sin texto pide el mensaje en vez de mandar una frase que no tiene que ver', async () => {
    const pedir = vi.fn().mockResolvedValue(texto('Dale, sin apuro, te espero'));
    const r = await completarRespuesta(pedir, pedido, pase(), charla({ escrito: ['estoy esperando cobrar'] }));
    expect(r).toMatchObject({ pasarMotivo: 'm', partes: ['Dale, sin apuro, te espero'] });
  });

  it('si esa vuelta se cae, sale la frase de pase del horario', async () => {
    const pedir = vi.fn().mockRejectedValue(new Error('caído'));
    const r = await completarRespuesta(pedir, pedido, pase(), charla({ ahora: NOCHE, escrito: ['llega el viernes?'] }));
    expect(r.partes).toEqual([fraseDePase(NOCHE)]);
  });

  it('de noche no promete que escribe enseguida', async () => {
    const r = await completarRespuesta(vi.fn(), pedido, pase('Eso lo ve mi compañera, enseguida te escribe'), charla({ ahora: NOCHE, escrito: ['llega el viernes?'] }));
    expect(r.partes).toEqual(['Eso lo ve mi compañera, apenas pueda te escribe']);
  });

  it('sin flyers, la bienvenida lleva las medidas en el texto', async () => {
    const r = await completarRespuesta(vi.fn(), pedido, pase(), charla({ primerContacto: true, escrito: ['Info'] }));
    expect(r).toMatchObject({ pasarMotivo: null, partes: [PREGUNTA_SIN_FLYERS] });
  });

  it('si el texto de bienvenida no pregunta nada, se suma la pregunta', async () => {
    const r = await completarRespuesta(vi.fn(), pedido, texto('Ahí te pasé todo'), charla({ primerContacto: true, flyersMandados: true, escrito: ['Info'] }));
    expect(r.partes).toHaveLength(2);
    expect(r.partes[1]).toContain('para cuántas personas');
  });

  it('con una foto o un documento de por medio decide el modelo', async () => {
    const r = await completarRespuesta(vi.fn().mockResolvedValue(texto('SILENCIO')), pedido, pase('Lo ve mi compañera'), charla({ primerContacto: true, escrito: null }));
    expect(r.pasarMotivo).toBe('m');
  });
});

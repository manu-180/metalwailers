import { describe, expect, it } from 'vitest';
import { interpretarRespuesta, puedeMarcarPerdido } from '../respuesta';

describe('interpretarRespuesta', () => {
  it('saca el texto e ignora thinking', () => {
    const r = interpretarRespuesta({
      stop_reason: 'end_turn',
      content: [
        { type: 'thinking' },
        { type: 'text', text: 'Para donde lo queres?' },
      ],
    });
    expect(r).toEqual({ partes: ['Para donde lo queres?'], pasarMotivo: null, productos: [], cuotasProducto: null, perdidoMotivo: null, fallo: null });
  });

  it('toma pasar_a_claudia con su motivo', () => {
    const r = interpretarRespuesta({
      stop_reason: 'tool_use',
      content: [
        { type: 'text', text: 'Eso te lo confirma Claudia, ya te escribe' },
        { type: 'tool_use', name: 'pasar_a_claudia', input: { motivo: 'pide precio' } },
      ],
    });
    expect(r).toEqual({ partes: ['Eso te lo confirma Claudia, ya te escribe'], pasarMotivo: 'pide precio', productos: [], cuotasProducto: null, perdidoMotivo: null, fallo: null });
  });

  it('una tool con motivo vacío igual pasa', () => {
    const r = interpretarRespuesta({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'pasar_a_claudia', input: {} }] });
    expect(r.pasarMotivo).toBeTruthy();
  });

  it('refusal es fallo y no manda texto', () => {
    const r = interpretarRespuesta({ stop_reason: 'refusal', content: [{ type: 'text', text: 'parcial' }] });
    expect(r).toMatchObject({ partes: [], fallo: 'rechazo' });
  });

  it('cortada por max_tokens no manda texto a medias', () => {
    const r = interpretarRespuesta({ stop_reason: 'max_tokens', content: [{ type: 'text', text: 'parcial' }] });
    expect(r).toMatchObject({ partes: [], fallo: 'cortada' });
  });

  it('texto que el filtro deja en nada pasa a Claudia', () => {
    const r = interpretarRespuesta({ stop_reason: 'end_turn', content: [{ type: 'text', text: '<interno>x</interno>' }] });
    expect(r.partes).toEqual([]);
    expect(r.pasarMotivo).toBeTruthy();
  });

  it('sin texto no pasa a nadie', () => {
    expect(interpretarRespuesta({ stop_reason: 'end_turn', content: [] }).pasarMotivo).toBeNull();
  });

  it('SILENCIO es no responder', () => {
    const r = interpretarRespuesta({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'SILENCIO' }] });
    expect(r).toEqual({ partes: [], pasarMotivo: null, productos: [], cuotasProducto: null, perdidoMotivo: null, fallo: null });
  });

  it('lee los productos de mandar_fotos, sin repetir y con tope de dos', () => {
    const r = interpretarRespuesta({
      stop_reason: 'tool_use',
      content: [
        { type: 'text', text: 'Te paso fotos del Combo Full 80' },
        { type: 'tool_use', name: 'mandar_fotos', input: { producto: 'full-80' } },
        { type: 'tool_use', name: 'mandar_fotos', input: { producto: 'full-80' } },
        { type: 'tool_use', name: 'mandar_fotos', input: { producto: 'carreton-100' } },
        { type: 'tool_use', name: 'mandar_fotos', input: { producto: 'clasico-60' } },
        { type: 'tool_use', name: 'mandar_fotos', input: { producto: '../x' } },
      ],
    });
    expect(r.productos).toEqual(['full-80', 'carreton-100']);
    expect(r.pasarMotivo).toBeNull();
  });

  it('sólo fotos sin texto no se toma como respuesta perdida', () => {
    const r = interpretarRespuesta({
      stop_reason: 'tool_use',
      content: [{ type: 'tool_use', name: 'mandar_fotos', input: { producto: 'full-80' } }],
    });
    expect(r).toEqual({ partes: [], pasarMotivo: null, productos: ["full-80"], cuotasProducto: null, perdidoMotivo: null, fallo: null });
  });
});

describe('marcar_perdido', () => {
  it('trae el motivo y la despedida', () => {
    const r = interpretarRespuesta({
      stop_reason: 'tool_use',
      content: [
        { type: 'text', text: 'Dale, cualquier cosa escribime por aca' },
        { type: 'tool_use', name: 'marcar_perdido', input: { motivo: 'Ya compró en otro lado' } },
      ],
    });
    expect(r.perdidoMotivo).toBe('Ya compró en otro lado');
    expect(r.partes).toHaveLength(1);
    expect(r.pasarMotivo).toBeNull();
  });
});

describe('puedeMarcarPerdido', () => {
  const base = { atencion: false, bot_activo: true, etiqueta: null, interes: null };
  it('en una charla común sí', () => expect(puedeMarcarPerdido(base)).toBe(true));
  it('no si Claudia tiene la charla', () => {
    expect(puedeMarcarPerdido({ ...base, atencion: true })).toBe(false);
    expect(puedeMarcarPerdido({ ...base, bot_activo: false })).toBe(false);
  });
  it('no si hubo interés, presupuesto o coordinación', () => {
    expect(puedeMarcarPerdido({ ...base, interes: 'interesado' })).toBe(false);
    expect(puedeMarcarPerdido({ ...base, etiqueta: 'presupuesto' })).toBe(false);
    expect(puedeMarcarPerdido({ ...base, etiqueta: 'coordinando' })).toBe(false);
  });

  it('lee la herramienta de links de cuotas', () => {
    const r = interpretarRespuesta({
      stop_reason: 'tool_use',
      content: [
        { type: 'text', text: 'Te paso los links para que elijas las cuotas' },
        { type: 'tool_use', name: 'links_de_cuotas', input: { producto: 'full-80' } },
      ],
    });
    expect(r.cuotasProducto).toBe('full-80');
    expect(r.pasarMotivo).toBeNull();
  });

  it('no toma una clave de producto con formato raro', () => {
    const r = interpretarRespuesta({ stop_reason: 'tool_use', content: [{ type: 'tool_use', name: 'links_de_cuotas', input: { producto: '../x' } }] });
    expect(r.cuotasProducto).toBeNull();
  });
});

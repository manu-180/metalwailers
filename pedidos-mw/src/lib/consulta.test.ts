import { describe, expect, it } from 'vitest';
import { esTrampa, leerConsulta, pedidoDeConsulta, sumarConsulta, type Consulta } from './consulta';
import type { PedidoWa } from './entrada';
import { LLEGO, TOPE_DESCRIPCION, TRABAJOS } from './pedidos';

const ID = '3f1c9a52-7c1e-4b7a-9d53-0c2b8f6e4a11';
const AHORA = '2026-12-23T15:00:00.000Z';
let n = 0;
const nuevoId = () => `e${++n}`;

const cuerpo = (extra: object = {}) => ({ id: ID, nombre: 'Marcelo Ruiz', telefono: '11 5555-0101', servicios: ['corte-laser'], detalle: '12 ménsulas según plano', ...extra });

function leer(extra: object = {}): Consulta {
  const r = leerConsulta(cuerpo(extra));
  if ('errores' in r) throw new Error(JSON.stringify(r.errores));
  return r.consulta;
}
const errores = (c: unknown) => {
  const r = leerConsulta(c);
  return 'errores' in r ? r.errores : {};
};

describe('lo que llega del formulario', () => {
  it('lee una consulta completa', () => {
    expect(leer({ empresa: ' Agro  Ruiz ', servicios: ['plegado', 'corte-laser'], material: 'Chapa de 3 mm', cantidad: '12', pagina: 'https://www.metalwailers.com/corte-laser?gclid=abc#form' })).toEqual({
      id: ID,
      nombre: 'Marcelo Ruiz',
      empresa: 'Agro Ruiz',
      chat: '5491155550101',
      servicios: ['Corte láser', 'Plegado'],
      tipos: ['laser', 'plegado'],
      detalle: '12 ménsulas según plano',
      material: 'Chapa de 3 mm',
      cantidad: '12',
      pagina: '/corte-laser',
    });
  });

  it('dice en cada campo qué falta', () => {
    expect(errores({})).toEqual({
      id: 'No pudimos leer el formulario. Recargá la página y probá de nuevo',
      nombre: 'Poné tu nombre',
      telefono: 'Poné tu teléfono',
      detalle: 'Contanos qué necesitás',
    });
    expect(errores(cuerpo({ nombre: '   ', detalle: ' \n ' }))).toEqual({ nombre: 'Poné tu nombre', detalle: 'Contanos qué necesitás' });
    for (const c of [null, 'hola', 7, []]) expect(errores(c)).toEqual({ formulario: 'No pudimos leer el formulario. Recargá la página y probá de nuevo' });
  });

  it('dice en cada campo si es muy largo', () => {
    const largo = 'a'.repeat(1201);
    expect(errores(cuerpo({ nombre: largo, empresa: largo, material: largo, cantidad: largo, detalle: largo }))).toEqual({
      nombre: 'El nombre es muy largo (hasta 80 letras)',
      empresa: 'El nombre de la empresa es muy largo (hasta 80 letras)',
      material: 'El material es muy largo (hasta 120 letras)',
      cantidad: 'La cantidad es muy larga (hasta 60 letras)',
      detalle: 'El detalle es muy largo (hasta 1200 letras)',
    });
    expect(errores(cuerpo({ detalle: 'a'.repeat(1200), nombre: 'b'.repeat(80) }))).toEqual({});
  });

  it('lo opcional puede no venir, venir vacío o venir como número', () => {
    for (const vacio of [undefined, null, '', '  ']) expect(leer({ empresa: vacio, material: vacio, cantidad: vacio, pagina: vacio, servicios: vacio == null ? vacio : [] })).toMatchObject({ empresa: '', material: '', cantidad: '', pagina: '', tipos: [] });
    expect(leer({ cantidad: 12 }).cantidad).toBe('12');
    expect(errores(cuerpo({ material: { x: 1 }, servicios: 'corte-laser' }))).toEqual({ material: 'El material es muy largo (hasta 120 letras)', servicios: 'No pudimos leer los servicios que elegiste' });
  });

  it('la página de origen nunca frena una consulta', () => {
    expect(leer({ pagina: 9 }).pagina).toBe('');
    expect(leer({ pagina: 'http://[roto' }).pagina).toBe('');
    expect(leer({ pagina: '/' + 'x'.repeat(900) }).pagina).toHaveLength(120);
  });

  it('saca los caracteres que la base rechaza y deja los saltos de línea del detalle', () => {
    const c = leer({ nombre: 'Marcelo\u0000\nRuiz\t', detalle: 'Dos cosas:\r\n\r\n\r\n- ménsulas\u0007\n- tapas 🔥\ud83d' });
    expect(c.nombre).toBe('Marcelo Ruiz');
    expect(c.detalle).toBe('Dos cosas:\n\n- ménsulas\n- tapas 🔥\ufffd');
  });
});

describe('el teléfono', () => {
  it('queda con la misma clave que usa su WhatsApp, lo escriba como lo escriba', () => {
    for (const t of ['1155550101', '11 5555-0101', '(011) 15-5555-0101', '+54 9 11 5555-0101', '+54 11 5555 0101', '5491155550101', '9 11 5555 0101', 1155550101]) expect(leer({ telefono: t }).chat, String(t)).toBe('5491155550101');
    expect(leer({ telefono: '0223 15 555-0101' }).chat).toBe('5492235550101');
    expect(leer({ telefono: '2965 55-0101' }).chat).toBe('5492965550101');
  });

  it('si no es argentino o le falta el código de área, lo pide con un ejemplo', () => {
    for (const t of ['5555-0101', '15 5555-0101', '123', 'no tengo', '+598 99 123 456', '11 5555-0101 / 11 5555-0102', '0800 555 0101']) expect(errores(cuerpo({ telefono: t })), t).toEqual({ telefono: 'Poné el teléfono con código de área, por ejemplo 11 2345-6789' });
  });
});

describe('los servicios de la web', () => {
  it('cada uno cae en un trabajo del taller', () => {
    const casos: [string, string[]][] = [
      ['corte-laser', ['laser']],
      ['corte-plasma', ['plasma']],
      ['guillotinado', ['guillotina']],
      ['punzonado', ['punzonado']],
      ['balancinado', ['punzonado']],
      ['plegado', ['plegado']],
      ['curvado', ['curvado']],
      ['cilindrado', ['cilindrado']],
      ['rolado', ['cilindrado']],
      ['soldadura', ['soldadura']],
      ['pintura-a-horno', ['pintura']],
      ['asesoramiento', []],
    ];
    for (const [slug, tipos] of casos) expect(leer({ servicios: [slug] }).tipos, slug).toEqual(tipos);
    expect(new Set(casos.flatMap(([, t]) => t))).toEqual(new Set(TRABAJOS.map((t) => t.id)));
  });

  it('no repite y pasa por alto lo que no conoce', () => {
    const c = leer({ servicios: ['balancinado', 'punzonado', 'corte-con-agua', 'constructor', '__proto__', ' Corte-Laser '] });
    expect(c.tipos).toEqual(['laser', 'punzonado']);
    expect(c.servicios).toEqual(['Corte láser', 'Punzonado', 'Balancinado']);
  });
});

describe('la trampa para bots', () => {
  it('salta sólo si el campo escondido vino con algo', () => {
    expect(esTrampa({ web2: 'http://spam' })).toBe(true);
    expect(esTrampa({ web2: ['x'] })).toBe(true);
    for (const c of [{ web2: '' }, { web2: '  ' }, { web2: null }, {}, null, 'web2', []]) expect(esTrampa(c)).toBe(false);
  });
});

describe('el pedido que se crea', () => {
  it('entra por confirmar con todo lo que escribió', () => {
    const p = pedidoDeConsulta(leer({ empresa: 'Agro Ruiz', servicios: ['plegado', 'corte-laser'], material: 'Chapa de 3 mm', cantidad: '12' }), '5491155550101', AHORA, nuevoId);
    expect(p).toMatchObject({
      chat: '5491155550101',
      cliente: 'Marcelo Ruiz (Agro Ruiz)',
      telefono: '+5491155550101',
      descripcion: '12 ménsulas según plano.\nMaterial: Chapa de 3 mm.\nCantidad: 12.',
      tipos: ['laser', 'plegado'],
      historial: [{ at: AHORA, que: LLEGO.web }],
    });
    expect(p.etapas.map((e) => e.nombre)).toEqual(['Corte láser', 'Plegado']);
  });

  it('si pide asesoramiento, lo dice la descripción', () => {
    const p = pedidoDeConsulta(leer({ servicios: ['asesoramiento'], detalle: '¿Qué chapa me conviene?' }), '5491155550101', AHORA, nuevoId);
    expect(p.descripcion).toBe('¿Qué chapa me conviene?\nPide asesoramiento.');
    expect(p.tipos).toEqual([]);
  });

  it('un contacto excluido deja el pedido sin chat', () => {
    expect(pedidoDeConsulta(leer(), null, AHORA, nuevoId)).toMatchObject({ chat: null, telefono: '+5491155550101' });
  });

  it('entra siempre en los topes de la base y de la pantalla', () => {
    const p = pedidoDeConsulta(leer({ nombre: 'n'.repeat(80), empresa: 'e'.repeat(80), detalle: 'd'.repeat(1200), material: 'm'.repeat(120), cantidad: 'c'.repeat(60), servicios: ['asesoramiento'] }), null, AHORA, nuevoId);
    expect(p.cliente).toHaveLength(120);
    expect(p.cliente.endsWith('e)')).toBe(true);
    expect(p.descripcion.length).toBeLessThanOrEqual(TOPE_DESCRIPCION);
    expect(p.descripcion.endsWith('Pide asesoramiento.')).toBe(true);
  });
});

describe('cuando esa persona ya tiene un pedido abierto', () => {
  const abierto = (extra: Partial<PedidoWa> = {}): PedidoWa => ({
    id: 'p1',
    chat: '5491155550101',
    estado: 'por_confirmar',
    cliente: 'Marcelo Agro',
    descripcion: 'Corte láser de 20 chapas de 3 mm',
    tipos: ['laser'],
    etapas: [{ id: 'l', nombre: 'Corte láser', hecha: false, hechaEl: null }],
    presupuesto: null,
    entrega: null,
    historial: [{ at: AHORA, que: LLEGO.whatsapp }],
    pagosPorConfirmar: [],
    ...extra,
  });

  it('por confirmar, le completa la descripción y los trabajos', () => {
    const c = sumarConsulta(abierto(), leer({ servicios: ['plegado'], cantidad: '12' }), AHORA, nuevoId);
    expect(c.descripcion).toBe('Corte láser de 20 chapas de 3 mm\n12 ménsulas según plano.\nCantidad: 12.');
    expect(c.tipos).toEqual(['laser', 'plegado']);
    expect(c.etapas?.map((e) => [e.id === 'l', e.nombre])).toEqual([[true, 'Corte láser'], [false, 'Plegado']]);
    expect(c.historial?.map((h) => h.que)).toEqual([LLEGO.whatsapp, 'Escribió desde la web: 12 ménsulas según plano. Cantidad: 12.']);
    expect(c).not.toHaveProperty('cliente');
  });

  it('si manda dos veces lo mismo no repite la descripción', () => {
    const p = abierto({ descripcion: '12 ménsulas según plano.' });
    expect(sumarConsulta(p, leer(), AHORA, nuevoId)).not.toHaveProperty('descripcion');
    expect(sumarConsulta(p, leer(), AHORA, nuevoId)).not.toHaveProperty('tipos');
  });

  it('la descripción nunca pasa el tope de la pantalla', () => {
    const c = sumarConsulta(abierto({ descripcion: 'x'.repeat(1000) }), leer({ detalle: 'y'.repeat(1200) }), AHORA, nuevoId);
    expect(c.descripcion).toHaveLength(TOPE_DESCRIPCION);
    expect(c.descripcion?.endsWith('y…')).toBe(true);
  });

  it.each(['pendiente', 'en_proceso', 'frenado', 'terminado'])('ya confirmado (%s), no pisa nada y queda en el historial', (estado) => {
    const c = sumarConsulta(abierto({ estado }), leer({ servicios: ['plegado'], detalle: 'Sumale el plegado' }), AHORA, nuevoId);
    expect(Object.keys(c)).toEqual(['historial']);
    expect(c.historial?.at(-1)).toEqual({ at: AHORA, que: 'Escribió desde la web: Sumale el plegado.' });
  });

  it('si el pedido no tenía nombre, le pone el del formulario', () => {
    expect(sumarConsulta(abierto({ cliente: '+5491155550101' }), leer({ empresa: 'Agro Ruiz' }), AHORA, nuevoId).cliente).toBe('Marcelo Ruiz (Agro Ruiz)');
    expect(sumarConsulta(abierto({ cliente: 'Sin nombre', estado: 'en_proceso' }), leer(), AHORA, nuevoId).cliente).toBe('Marcelo Ruiz');
  });
});

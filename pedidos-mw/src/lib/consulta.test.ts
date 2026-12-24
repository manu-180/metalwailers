import { describe, expect, it } from 'vitest';
import { esTrampa, leerConsulta, pedidoDeConsulta, type Consulta } from './consulta';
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
      telefono: '5491155550101',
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
    const largo = 'a'.repeat(1501);
    expect(errores(cuerpo({ nombre: largo, empresa: largo, material: largo, cantidad: largo, detalle: largo }))).toEqual({
      nombre: 'El nombre es muy largo (hasta 80 letras)',
      empresa: 'El nombre de la empresa es muy largo (hasta 80 letras)',
      material: 'El material es muy largo (hasta 120 letras)',
      cantidad: 'La cantidad es muy larga (hasta 60 letras)',
      detalle: 'El detalle es muy largo (hasta 1500 letras)',
    });
    expect(errores(cuerpo({ detalle: 'a'.repeat(1500), nombre: 'b'.repeat(80) }))).toEqual({});
  });

  it('lo opcional puede no venir, venir vacío o venir como número', () => {
    for (const vacio of [undefined, null, '', '  ']) expect(leer({ empresa: vacio, material: vacio, cantidad: vacio, pagina: vacio, servicios: vacio == null ? vacio : [] })).toMatchObject({ empresa: '', material: '', cantidad: '', pagina: '', tipos: [] });
    expect(leer({ cantidad: 12 }).cantidad).toBe('12');
    expect(errores(cuerpo({ material: { x: 1 }, servicios: 'corte-laser' }))).toEqual({ material: 'El material es muy largo (hasta 120 letras)', servicios: 'No pudimos leer los servicios que elegiste' });
  });

  it('la página de origen nunca frena una consulta', () => {
    expect(leer({ pagina: 9 }).pagina).toBe('');
    expect(leer({ pagina: 'http://[roto' }).pagina).toBe('');
    expect(leer({ pagina: 'a:<img src=x>' }).pagina).toBe('');
    expect(leer({ pagina: '/<b>' }).pagina).toBe('/%3Cb%3E');
    expect(leer({ pagina: '/' + 'x'.repeat(900) }).pagina).toHaveLength(120);
  });

  it('saca los caracteres que la base rechaza y deja los saltos de línea del detalle', () => {
    const c = leer({ nombre: 'Marcelo\u0000\nRuiz\t', detalle: 'Dos cosas:\r\n\r\n\r\n- ménsulas\u0007\n- tapas 🔥\ud83d' });
    expect(c.nombre).toBe('Marcelo Ruiz');
    expect(c.detalle).toBe('Dos cosas:\n\n- ménsulas\n- tapas 🔥\ufffd');
  });
});

describe('lo que se usa para hacer trampa', () => {
  it('un id que el panel después no podría guardar no entra', () => {
    for (const id of ['7f3a91c2-aaaa-0aaa-0aaa-aaaaaaaaaaaa', 'no-es-un-id', '', 7]) expect(Object.keys(errores(cuerpo({ id }))), String(id)).toEqual(['id']);
    expect(leer({ id: ID.toUpperCase() }).id).toBe(ID);
  });

  it('los caracteres que no se ven no cuentan como nombre ni dan vuelta el texto', () => {
    expect(errores(cuerpo({ nombre: '\u200b\u200b\u2060' }))).toEqual({ nombre: 'Poné tu nombre' });
    expect(leer({ nombre: 'Marce\u200blo \u202eziuR', detalle: 'uno\ufeff\ndos' })).toMatchObject({ nombre: 'Marcelo ziuR', detalle: 'uno\ndos' });
  });
});

describe('el teléfono', () => {
  it('queda con la misma clave que usa su WhatsApp, lo escriba como lo escriba', () => {
    for (const t of ['1155550101', '11 5555-0101', '(011) 15-5555-0101', '+54 9 11 5555-0101', '+54 11 5555 0101', '5491155550101', '9 11 5555 0101', 1155550101]) expect(leer({ telefono: t }).telefono, String(t)).toBe('5491155550101');
    expect(leer({ telefono: '0223 15 555-0101' }).telefono).toBe('5492235550101');
    expect(leer({ telefono: '2965 55-0101' }).telefono).toBe('5492965550101');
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
    const p = pedidoDeConsulta(leer({ empresa: 'Agro Ruiz', servicios: ['plegado', 'corte-laser'], material: 'Chapa de 3 mm', cantidad: '12' }), null, AHORA, nuevoId);
    expect(p).not.toHaveProperty('chat');
    expect(p).toMatchObject({
      cliente: 'Marcelo Ruiz (Agro Ruiz)',
      telefono: '+5491155550101',
      descripcion: '12 ménsulas según plano.\nMaterial: Chapa de 3 mm.\nCantidad: 12.',
      tipos: ['laser', 'plegado'],
      historial: [{ at: AHORA, que: LLEGO.web }],
    });
    expect(p.etapas.map((e) => e.nombre)).toEqual(['Corte láser', 'Plegado']);
  });

  it('si pide asesoramiento, lo dice la descripción', () => {
    const p = pedidoDeConsulta(leer({ servicios: ['asesoramiento'], detalle: '¿Qué chapa me conviene?' }), null, AHORA, nuevoId);
    expect(p.descripcion).toBe('¿Qué chapa me conviene?\nPide asesoramiento.');
    expect(p.tipos).toEqual([]);
  });

  it('si el teléfono coincide con el de otro pedido abierto, lo avisa en el último renglón', () => {
    expect(pedidoDeConsulta(leer({ cantidad: 12 }), 'Agro Don Mario', AHORA, nuevoId)).toMatchObject({
      telefono: '+5491155550101',
      descripcion: '12 ménsulas según plano.\nCantidad: 12.\nPuso el mismo teléfono que el pedido abierto de Agro Don Mario. Fijate que sea la misma persona.',
      historial: [{ at: AHORA, que: LLEGO.web }],
    });
  });

  it('entra siempre en los topes de la base y de la pantalla', () => {
    const p = pedidoDeConsulta(leer({ nombre: 'n'.repeat(80), empresa: 'e'.repeat(80), detalle: 'd'.repeat(1500), material: 'm'.repeat(120), cantidad: 'c'.repeat(60), servicios: ['asesoramiento'] }), 'o'.repeat(120), AHORA, nuevoId);
    expect(p.cliente).toHaveLength(120);
    expect(p.cliente.endsWith('e)')).toBe(true);
    expect(p.descripcion.length).toBeLessThanOrEqual(TOPE_DESCRIPCION);
    expect(p.descripcion.endsWith('oo. Fijate que sea la misma persona.')).toBe(true);
  });
});

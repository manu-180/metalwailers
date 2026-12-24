import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LLEGO, TRABAJOS, anotarPago, armarInicio, avisoDeEstado, cambiarEstado, coincide, cortable, cuando, darPaso, destrabar, etapasDe, fotoDe, gruposDe, linkLlamar, linkWhatsApp, mezclar, origenDe, origenEnBase, pasoDe, progreso, reabrirComprobante, recortar, resolverPagoPendiente, saldo, tildar, tildarEtapa, type Pedido } from './pedidos';

let n = 0;
const id = () => `e${++n}`;
const AHORA = '2026-12-17T15:00:00.000Z';

function pedido(extra: Partial<Pedido> = {}): Pedido {
  return {
    id: 'p1',
    numero: 1,
    cliente: 'Agro Don Mario',
    telefono: '11 5555-0101',
    descripcion: '',
    tipos: ['laser', 'plegado', 'pintura'],
    etapas: etapasDe(['pintura', 'laser', 'plegado'], id),
    estado: 'pendiente',
    estadoAntes: null,
    motivo: null,
    presupuesto: 100000,
    pagos: [],
    pagosPorConfirmar: [],
    entrega: null,
    origen: 'manual',
    historial: [],
    archivado: false,
    creado: AHORA,
    ...extra,
  };
}

describe('etapas', () => {
  it('se arman en el orden del taller, no en el que se tocaron', () => {
    expect(pedido().etapas.map((e) => e.nombre)).toEqual(['Corte láser', 'Plegado', 'Pintura a horno']);
  });

  it('al cambiar los trabajos conserva lo ya tildado y las etapas propias', () => {
    let p = pedido();
    p = tildarEtapa(p, p.etapas[0].id, AHORA);
    const propias = [...p.etapas, { id: 'x', nombre: 'Embalar', hecha: false, hechaEl: null }];
    const nuevas = etapasDe(['laser', 'soldadura'], id, propias);
    expect(nuevas.map((e) => [e.nombre, e.hecha])).toEqual([['Corte láser', true], ['Soldadura', false], ['Embalar', false]]);
  });

  it('tildar la primera lo pone en proceso y la última lo termina', () => {
    let p = pedido();
    p = tildarEtapa(p, p.etapas[0].id, AHORA);
    expect(p.estado).toBe('en_proceso');
    p = tildarEtapa(p, p.etapas[1].id, AHORA);
    p = tildarEtapa(p, p.etapas[2].id, AHORA);
    expect(p.estado).toBe('terminado');
    expect(progreso(p)).toEqual({ hechas: 3, total: 3 });
  });

  it('destildar una etapa de un terminado lo devuelve al taller', () => {
    let p = cambiarEstado(pedido(), 'terminado', AHORA);
    expect(p.etapas.every((e) => e.hecha)).toBe(true);
    p = tildarEtapa(p, p.etapas[2].id, AHORA);
    expect(p.estado).toBe('en_proceso');
  });

  it('tildar en un frenado no lo destraba', () => {
    let p = cambiarEstado(pedido(), 'frenado', AHORA, 'Falta material');
    p = tildarEtapa(p, p.etapas[0].id, AHORA);
    expect(p.estado).toBe('frenado');
  });
});

describe('frenado', () => {
  it('guarda el motivo y al destrabar vuelve a donde estaba', () => {
    let p = cambiarEstado(pedido({ estado: 'en_proceso' }), 'frenado', AHORA, 'Falta material');
    expect(p.motivo).toBe('Falta material');
    p = destrabar(p, AHORA);
    expect(p.estado).toBe('en_proceso');
    expect(p.motivo).toBeNull();
  });
});

describe('plata', () => {
  it('el saldo es lo que falta y nunca negativo', () => {
    let p = anotarPago(pedido(), { id: 'a', monto: 40000, fecha: '2026-12-17', medio: 'Transferencia' }, AHORA);
    expect(saldo(p)).toBe(60000);
    p = anotarPago(p, { id: 'b', monto: 90000, fecha: '2026-12-17', medio: 'Efectivo' }, AHORA);
    expect(saldo(p)).toBe(0);
    expect(saldo(pedido({ presupuesto: null }))).toBeNull();
  });
});

describe('inicio', () => {
  it('reparte cada pedido en un solo grupo y por su fecha', () => {
    const t = armarInicio(
      [
        pedido({ id: 'a', estado: 'en_proceso' }),
        pedido({ id: 'b', entrega: '2026-12-16' }),
        pedido({ id: 'c', entrega: '2026-12-22' }),
        pedido({ id: 'c2', entrega: '2026-12-17', estado: 'en_proceso' }),
        pedido({ id: 'c3', entrega: '2026-12-18' }),
        pedido({ id: 'd', estado: 'frenado', motivo: 'Falta seña', entrega: '2026-12-17' }),
        pedido({ id: 'e', estado: 'terminado' }),
        pedido({ id: 'f', estado: 'entregado', pagos: [{ id: 'x', monto: 100000, fecha: '2026-12-10', medio: 'Efectivo' }] }),
        pedido({ id: 'g', estado: 'entregado' }),
        pedido({ id: 'h', estado: 'por_confirmar' }),
        pedido({ id: 'i', archivado: true, estado: 'en_proceso' }),
      ],
      '2026-12-17',
    );
    expect(t.atrasados.map((p) => p.id)).toEqual(['b']);
    expect(t.hoy.map((p) => p.id)).toEqual(['c2']);
    expect(t.manana.map((p) => p.id)).toEqual(['c3']);
    expect(t.despues.map((p) => p.id)).toEqual(['c']);
    expect(t.sinFecha.map((p) => p.id)).toEqual(['a']);
    expect(t.frenados.map((p) => p.id)).toEqual(['d']);
    expect(t.listos.map((p) => p.id)).toEqual(['e']);
    expect(t.sinCobrar.map((p) => p.id)).toEqual(['g']);
    expect(t.porConfirmar.map((p) => p.id)).toEqual(['h']);
    const todos = [t.porConfirmar, t.atrasados, t.hoy, t.manana, t.despues, t.sinFecha, t.frenados, t.listos, t.sinCobrar].flat().map((p) => p.id);
    expect(new Set(todos).size).toBe(todos.length);
  });

  it('los frenados van juntos por motivo y después por nombre', () => {
    const t = armarInicio(
      [
        pedido({ id: 'a', cliente: 'Zeta', estado: 'frenado', motivo: 'Falta material' }),
        pedido({ id: 'b', cliente: 'Beto', estado: 'frenado', motivo: 'Falta seña' }),
        pedido({ id: 'c', cliente: 'alba', estado: 'frenado', motivo: 'Falta material' }),
      ],
      '2026-12-17',
    );
    expect(t.frenados.map((p) => p.id)).toEqual(['c', 'a', 'b']);
  });

  it('dice la fecha con palabras', () => {
    expect(cuando('2026-12-15', '2026-12-17')).toEqual({ texto: '2 días tarde', tono: 'tarde' });
    expect(cuando('2026-12-16', '2026-12-17')).toEqual({ texto: 'Era para ayer', tono: 'tarde' });
    expect(cuando('2026-12-17', '2026-12-17').texto).toBe('Hoy');
    expect(cuando('2026-12-18', '2026-12-17').texto).toBe('Mañana');
    expect(cuando('2026-12-22', '2026-12-17').texto).toBe('mar 22 dic');
    expect(cuando(null, '2026-12-17').tono).toBe('vacio');
  });

  it('la foto es la del proceso que sigue', () => {
    const etapas = etapasDe(['laser', 'plegado'], () => 'x');
    expect(fotoDe({ tipos: ['laser', 'plegado'], etapas })?.nombre).toBe('Corte láser');
    expect(fotoDe({ tipos: ['laser', 'plegado'], etapas: etapas.map((e, i) => ({ ...e, hecha: i === 0 })) })?.nombre).toBe('Plegado');
    expect(fotoDe({ tipos: [], etapas: [] })).toBeNull();
  });

  it('cada trabajo tiene su miniatura y su franja en el sitio', () => {
    for (const t of TRABAJOS) {
      const foto = fotoDe({ tipos: [t.id], etapas: [] })!;
      for (const archivo of [foto.src, foto.franja]) expect(existsSync(path.join(import.meta.dirname, '../../public', archivo)), archivo).toBe(true);
    }
  });
});

describe('los grupos', () => {
  const HOY = '2026-12-17';

  it('van en el orden del día y se llaman igual en todos lados', () => {
    expect(gruposDe(armarInicio([], HOY)).map((g) => g.nombre)).toEqual(['A confirmar', 'Atrasados', 'Para hoy', 'Para mañana', 'Más adelante', 'Frenados', 'Para entregar', 'Sin cobrar']);
  });

  it('lo que no tiene fecha queda al final de Más adelante', () => {
    const t = armarInicio([pedido({ id: 'a' }), pedido({ id: 'b', entrega: '2026-12-30' }), pedido({ id: 'c', entrega: '2026-12-22' })], HOY);
    expect(gruposDe(t).find((g) => g.id === 'mas-adelante')?.pedidos.map((p) => p.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('el paso que sigue', () => {
  const con = (tipos: string[], hechas: number, extra: Partial<Pedido> = {}) => {
    const etapas = etapasDe(tipos, id).map((e, i) => ({ ...e, hecha: i < hechas }));
    return pedido({ tipos, etapas, estado: hechas ? 'en_proceso' : 'pendiente', ...extra });
  };

  it('se dice con el nombre de lo que hay que hacer', () => {
    expect(pasoDe(pedido({ estado: 'por_confirmar' }))?.texto).toBe('Es un pedido');
    expect(pasoDe(con(['laser', 'soldadura'], 1))?.texto).toBe('Terminé soldadura');
    expect(pasoDe(con(['plasma'], 0))?.texto).toBe('Ya está listo');
    expect(pasoDe(pedido({ etapas: [] }))?.texto).toBe('Ya está listo');
    expect(pasoDe(pedido({ estado: 'frenado', motivo: 'Falta seña' }))?.texto).toBe('Destrabar');
    expect(pasoDe(pedido({ estado: 'terminado' }))?.texto).toBe('Ya lo entregué');
    expect(pasoDe(pedido({ estado: 'entregado' }))?.texto).toBe('Cobrar $ 100.000');
    expect(pasoDe(pedido({ estado: 'entregado', presupuesto: null }))).toBeNull();
  });

  it('una etapa del medio queda terminada y el pedido sigue en el taller', () => {
    const r = darPaso(con(['laser', 'soldadura', 'pintura'], 1), AHORA)!;
    expect([r.pedido.estado, progreso(r.pedido).hechas, r.aviso]).toEqual(['en_proceso', 2, 'Soldadura terminada']);
    expect(darPaso(con(['laser', 'plegado'], 0), AHORA)?.aviso).toBe('Corte láser terminado');
  });

  it('una etapa escrita a mano no se fuerza a concordar', () => {
    const p = pedido({ etapas: [{ id: 'x', nombre: 'Embalar', hecha: false, hechaEl: null }, { id: 'y', nombre: 'Entrega', hecha: false, hechaEl: null }] });
    expect(darPaso(p, AHORA)?.aviso).toBe('Embalar: terminado');
  });

  it('la última lo manda a Para entregar', () => {
    const r = darPaso(con(['laser', 'plegado'], 1), AHORA)!;
    expect([r.pedido.estado, r.aviso]).toEqual(['terminado', 'Pasó a Para entregar']);
    expect(darPaso(pedido({ etapas: [] }), AHORA)?.aviso).toBe('Pasó a Para entregar');
  });

  it('confirmar, entregar y destrabar dicen a dónde fue', () => {
    expect(darPaso(pedido({ estado: 'por_confirmar' }), AHORA)).toMatchObject({ pedido: { estado: 'pendiente' }, aviso: 'Pasó a Sin empezar' });
    expect(darPaso(pedido({ estado: 'terminado' }), AHORA)).toMatchObject({ pedido: { estado: 'entregado' }, aviso: 'Entregado' });
    expect(darPaso(pedido({ estado: 'frenado', motivo: 'x', estadoAntes: 'en_proceso' }), AHORA)).toMatchObject({ pedido: { estado: 'en_proceso' }, aviso: 'Pasó a En proceso' });
  });

  it('cobrar no se da solo: hay que decir cuánto y cómo', () => {
    expect(darPaso(pedido({ estado: 'entregado' }), AHORA)).toBeNull();
  });
});

describe('whatsapp', () => {
  it('arma el link con 549', () => {
    expect(linkWhatsApp('11 6291-3437')).toBe('https://wa.me/5491162913437');
    expect(linkWhatsApp('011 15 6291-3437')).toBe('https://wa.me/5491162913437');
    expect(linkWhatsApp('')).toBeNull();
  });
});

describe('comprobantes', () => {
  const x = { id: 'c1', monto: 40000, fecha: '2026-12-17', banco: 'Galicia' };

  it('deshacer un pago confirmado lo saca de lo cobrado y lo devuelve a por confirmar', () => {
    const p = pedido({ pagosPorConfirmar: [x] });
    const confirmado = resolverPagoPendiente(p, 'c1', true, AHORA);
    expect(saldo(confirmado)).toBe(60000);
    const vuelto = reabrirComprobante(confirmado, x, AHORA);
    expect(vuelto.pagos).toEqual([]);
    expect(vuelto.pagosPorConfirmar).toEqual([x]);
    expect(reabrirComprobante(vuelto, x, AHORA)).toBe(vuelto);
  });
});

describe('lo que llega del servidor', () => {
  const a = pedido({ id: 'a' });
  const b = pedido({ id: 'b' });

  it('reemplaza lo local, menos lo que se tocó después de pedirlo', () => {
    const tocado = { ...a, cliente: 'Cambiado' };
    const nuevo = pedido({ id: 'c' });
    expect(mezclar([tocado, b], [a, nuevo], new Set())).toEqual([a, nuevo]);
    expect(mezclar([tocado, b], [a, nuevo], new Set(['a']))).toEqual([tocado, nuevo]);
  });

  it('conserva un pedido recién creado y no revive uno recién sacado', () => {
    expect(mezclar([a, b], [b], new Set(['a']))).toEqual([a, b]);
    expect(mezclar([b], [a, b], new Set(['a']))).toEqual([b]);
  });
});

describe('de dónde vino', () => {
  const desde = (que: string) => [{ at: AHORA, que }, { at: AHORA, que: 'Sin empezar' }];

  it('lo de la web se guarda como manual y se reconoce por la primera línea del historial', () => {
    expect(origenEnBase('web')).toBe('manual');
    expect(origenEnBase('manual')).toBe('manual');
    expect(origenEnBase('whatsapp')).toBe('whatsapp');
    expect(origenDe('manual', desde(LLEGO.web))).toBe('web');
    expect(origenDe('manual', desde(LLEGO.manual))).toBe('manual');
    expect(origenDe('manual', [])).toBe('manual');
    expect(origenDe('whatsapp', desde(LLEGO.whatsapp))).toBe('whatsapp');
  });

  it('que alguien de WhatsApp o del mostrador escriba después por la web no le cambia el origen', () => {
    expect(origenDe('manual', [{ at: AHORA, que: LLEGO.manual }, { at: AHORA, que: LLEGO.web }])).toBe('manual');
    expect(origenDe('whatsapp', desde(LLEGO.web))).toBe('whatsapp');
  });

  it('por más que se lo mueva, el historial no pierde esa primera línea', () => {
    let p = pedido({ historial: [{ at: AHORA, que: LLEGO.web }] });
    for (let i = 0; i < 80; i++) p = tildarEtapa(p, p.etapas[i % 3].id, AHORA);
    expect(p.historial).toHaveLength(60);
    expect(p.historial[0].que).toBe(LLEGO.web);
    expect(p.historial.at(-1)?.que).toContain('Plegado: listo');
  });
});

it('recortar no parte un emoji: medio emoji hace que la base rechace la fila', () => {
  expect(recortar('hola', 10)).toBe('hola');
  expect(recortar('abc🔥', 4)).toBe('abc');
  expect(recortar('abc🔥', 5)).toBe('abc🔥');
});

it('para llamar van los diez dígitos nacionales: el número guardado lleva el 9 de celular aunque sea un fijo', () => {
  expect(linkLlamar('+5491155550101')).toBe('tel:1155550101');
  expect(linkLlamar('+54 11 4555-0101')).toBe('tel:1145550101');
  expect(linkLlamar('+5492235550101')).toBe('tel:2235550101');
  expect(linkLlamar('11 5555-0101')).toBe('tel:1155550101');
  expect(linkLlamar('+598 99 123 456')).toBe('tel:+59899123456');
});

describe('lo que dice el aviso', () => {
  it('al tildar, qué etapa quedó; al destildar, cuál vuelve a faltar', () => {
    const p = pedido({ tipos: ['laser', 'soldadura'], etapas: etapasDe(['laser', 'soldadura'], id) });
    const tildada = tildar(p, p.etapas[1].id, AHORA)!;
    expect(tildada.aviso).toBe('Soldadura terminada');
    expect(tildar(tildada.pedido, p.etapas[1].id, AHORA)?.aviso).toBe('Soldadura: vuelve a faltar');
    expect(tildar(tildada.pedido, p.etapas[0].id, AHORA)?.aviso).toBe('Pasó a Para entregar');
    expect(tildar(p, 'no-existe', AHORA)).toBeNull();
  });

  it('con el pedido frenado, la última etapa no lo manda a ningún lado', () => {
    const p = pedido({ estado: 'frenado', motivo: 'Falta seña', tipos: ['laser'], etapas: etapasDe(['laser'], id) });
    expect(tildar(p, p.etapas[0].id, AHORA)).toMatchObject({ pedido: { estado: 'frenado' }, aviso: 'Corte láser terminado' });
  });

  it('al cambiar el estado a mano usa el nombre del estado', () => {
    expect([avisoDeEstado('en_proceso'), avisoDeEstado('terminado'), avisoDeEstado('entregado')]).toEqual(['Pasó a En proceso', 'Pasó a Listo', 'Entregado']);
  });
});

describe('buscar un pedido', () => {
  const p = pedido({ cliente: 'Carolina Méndez', descripcion: 'Portón de 4 m', telefono: '+54 9 11 5555-0134' });
  it.each([
    ['mendez', true],
    ['MÉNDEZ', true],
    ['porton', true],
    ['mendez porton', true],
    ['1155550134', true],
    ['5555 0134', true],
    ['  ', true],
    ['mendoza', false],
    ['4', true],
    ['99', false],
  ])('"%s"', (texto, esta) => expect(coincide(p, texto)).toBe(esta));
});

describe('cortable', () => {
  it('un nombre común queda igual, aunque tenga palabras largas', () => {
    for (const n of ['Cervecería Puerto Tigre', 'Electromecánica del Oeste', 'Industrializadora San Martín', '+5491155550201']) expect(cortable(n)).toBe(n);
  });

  it('una tira sin espacios que no entraría en la tarjeta gana dónde cortarse, sin perder ni una letra', () => {
    const nombre = 'Compras metalurgicaindustrialdelnorte@ejemplo.com.ar';
    const r = cortable(nombre);
    expect(r.replaceAll('\u200b', '')).toBe(nombre);
    expect(Math.max(...r.split(/[ \u200b]/).map((x) => x.length))).toBeLessThanOrEqual(18);
  });
});

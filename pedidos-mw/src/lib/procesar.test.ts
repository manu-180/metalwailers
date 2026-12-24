import { describe, expect, it } from 'vitest';
import { claveDeTexto, codigoWeb, esSaludoVacio, leerMensaje, leerRespuestaIA, prefiltro, type CambiosWa, type Clasificacion, type MensajeWa, type NuevoWa, type PedidoWa } from './entrada';
import { procesar, type Almacen, type Deps, type Pregunta } from './procesar';
import { LLEGO, TOPE_DESCRIPCION, resolverPagoPendiente, type Pedido } from './pedidos';

const AHORA = new Date('2026-12-18T15:00:00Z');
const CLIENTE = '5491155550101@s.whatsapp.net';

function upsert(id: string, texto: string, extra: { jid?: string; fromMe?: boolean; message?: unknown; pushName?: string } = {}) {
  return {
    event: 'messages.upsert',
    instance: 'metalwailers-santi',
    data: {
      key: { id, remoteJid: extra.jid ?? CLIENTE, fromMe: extra.fromMe ?? false },
      pushName: extra.pushName ?? 'Marcelo Agro',
      messageTimestamp: 1766070000,
      message: extra.message ?? { conversation: texto },
    },
  };
}

const NADA = { trabajo: false, nota: '', resumen: '', cliente: null, tipos: [], presupuesto: null, entrega: null, comprobante: null } satisfies Clasificacion;

function entorno(respuestas: (q: Pregunta) => Partial<Clasificacion>) {
  const pedidos: PedidoWa[] = [];
  const mensajes: MensajeWa[] = [];
  const vistos = new Set<string>();
  const bloqueados = new Set<string>();
  const preguntas: Pregunta[] = [];
  let seq = 0;
  const almacen: Almacen = {
    reclamar: async (id) => !vistos.has(id) && !!vistos.add(id),
    soltar: async (id) => void vistos.delete(id),
    chatBloqueado: async (c) => bloqueados.has(c),
    pedidoAbierto: async (c) => {
      const p = pedidos.find((x) => x.chat === c && x.estado !== 'entregado');
      return p ? { ...p } : null;
    },
    ultimos: async (id) => mensajes.filter((m) => pedidos.find((p) => p.id === id)?.chat === m.chat).map((m) => ({ deSanti: m.deSanti, texto: m.texto })),
    crearPedido: async (p: NuevoWa, m) => {
      pedidos.push({ ...p, id: `ped${++seq}`, estado: 'por_confirmar' });
      mensajes.push(m);
    },
    actualizarPedido: async (id, c: CambiosWa & { cliente?: string }, m) => {
      const p = pedidos.find((x) => x.id === id)!;
      Object.assign(p, c);
      if (m) mensajes.push(m);
    },
    pedidoWeb: async () => null,
    vincular: async () => false,
    guardarConexion: async () => {},
  };
  let n = 0;
  const deps: Deps = {
    almacen,
    clasificar: async (q) => {
      preguntas.push(q);
      return { ...NADA, ...respuestas(q) };
    },
    descargar: async () => ({ base64: 'AAAA', mimetype: 'image/jpeg' }),
    transcribir: async () => null,
    ahora: () => AHORA,
    id: () => `id${++n}`,
    hoy: () => '2026-12-18',
  };
  return { deps, pedidos, mensajes, vistos, bloqueados, preguntas };
}

const LASER = { trabajo: true, nota: 'Pide presupuesto de corte láser', resumen: 'Corte láser de 20 chapas de 3 mm según plano', tipos: ['laser'] };

describe('lectura del mensaje', () => {
  it('lee un texto de un contacto', () => {
    const m = leerMensaje(upsert('A1', 'Hola Santi, necesito cortar 20 chapas de 3 mm').data, AHORA)!;
    expect(m).toMatchObject({ id: 'A1', chat: '5491155550101', telefono: '5491155550101', tipo: 'texto', deSanti: false, nombre: 'Marcelo Agro' });
    expect(m.at).toBe('2025-12-18T15:00:00.000Z');
  });

  it('ignora grupos, estados, stickers y reacciones', () => {
    expect(leerMensaje(upsert('G', 'hola', { jid: '120363@g.us' }).data)!.tipo).toBe('ignorar');
    expect(leerMensaje(upsert('S', '', { jid: 'status@broadcast' }).data)!.tipo).toBe('ignorar');
    expect(leerMensaje(upsert('X', '', { message: { stickerMessage: {} } }).data)!.tipo).toBe('ignorar');
    expect(leerMensaje(upsert('R', '', { message: { reactionMessage: { text: '👍' } } }).data)!.tipo).toBe('ignorar');
    expect(leerMensaje(upsert('P', '', { message: { protocolMessage: {} } }).data)!.tipo).toBe('ignorar');
  });

  it('un celular argentino queda con la misma clave con o sin el 9 y como lo tipee Santi', () => {
    expect(leerMensaje(upsert('N1', 'hola', { jid: '541155550101@s.whatsapp.net' }).data)!.chat).toBe('5491155550101');
    for (const t of ['11 5555-0101', '+54 9 11 5555-0101', '54 11 5555 0101', '011 15 5555-0101', '9 11 5555-0101']) expect(claveDeTexto(t), t).toBe('5491155550101');
    expect(claveDeTexto('+1 415 555 2671')).toBe('14155552671');
    expect(claveDeTexto('123')).toBeNull();
  });

  it('resuelve un LID con el teléfono real y, si no lo hay, lo ignora', () => {
    const con = { ...upsert('L', 'hola').data, key: { id: 'L', remoteJid: '1234@lid', remoteJidAlt: CLIENTE, fromMe: false } };
    expect(leerMensaje(con)!.chat).toBe('5491155550101');
    const sin = { ...upsert('L2', 'hola').data, key: { id: 'L2', remoteJid: '1234@lid', fromMe: false } };
    expect(leerMensaje(sin)!.tipo).toBe('ignorar');
  });

  it('entiende imagen con epígrafe, documento y audio, también dentro de un sobre', () => {
    const foto = leerMensaje(upsert('F', '', { message: { ephemeralMessage: { message: { imageMessage: { caption: 'este es el plano', mimetype: 'image/jpeg' } } } } }).data)!;
    expect(foto).toMatchObject({ tipo: 'imagen', texto: 'este es el plano' });
    const doc = leerMensaje(upsert('D', '', { message: { documentMessage: { fileName: 'pieza.dxf', mimetype: 'application/octet-stream' } } }).data)!;
    expect(doc).toMatchObject({ tipo: 'documento', archivo: 'pieza.dxf' });
    expect(leerMensaje(upsert('U', '', { message: { audioMessage: { seconds: 14, ptt: true } } }).data)).toMatchObject({ tipo: 'audio', segundos: 14 });
  });
});

describe('filtro barato', () => {
  const m = (texto: string, extra: Partial<Parameters<typeof prefiltro>[0]> = {}) => ({ ...leerMensaje(upsert('F', texto).data, AHORA)!, ...extra });
  it('saludos, risas y emojis sueltos no llegan a la IA', () => {
    for (const t of ['hola', 'Buen día, ¿cómo andás?', 'jajaja', '👍', 'gracias!', 'ok dale', 'Feliz navidad']) expect(esSaludoVacio(t), t).toBe(true);
  });
  it('un mensaje larguísimo armado para trabar el filtro no lo traba', () => {
    const antes = performance.now();
    expect(esSaludoVacio('j' + 'a'.repeat(60_000) + 'x')).toBe(false);
    expect(codigoWeb('pedido web' + ' '.repeat(60_000) + 'x')).toBeNull();
    expect(performance.now() - antes).toBeLessThan(2000);
    expect(codigoWeb('Pedido web:  7F3A91C2')).toBe('7f3a91c2');
  });
  it('lo que tiene contenido de trabajo sí', () => {
    for (const t of ['hola santi, cuanto sale cortar 20 chapas de 3 mm?', 'ya esta lo que te pedi?', 'te paso el plano']) expect(esSaludoVacio(t), t).toBe(false);
  });
  it('mensajes propios sin pedido abierto, chats bloqueados y audios sin pedido se ignoran', () => {
    expect(prefiltro(m('son 45000 con pintura', { deSanti: true }), { bloqueado: false, abierto: false })).toBe('ignorar');
    expect(prefiltro(m('presupuesto de corte laser'), { bloqueado: true, abierto: false })).toBe('ignorar');
    expect(prefiltro({ ...m(''), tipo: 'audio' }, { bloqueado: false, abierto: false })).toBe('ignorar');
    expect(prefiltro({ ...m(''), tipo: 'audio' }, { bloqueado: false, abierto: true })).toBe('registrar');
  });
  it('un archivo de CAD es trabajo sin gastar IA', () => {
    expect(prefiltro({ ...m(''), tipo: 'documento', archivo: 'soporte.DXF' }, { bloqueado: false, abierto: false })).toBe('directo');
  });
  it('una respuesta corta con pedido abierto sigue yendo a la IA', () => {
    expect(prefiltro(m('ya esta?'), { bloqueado: false, abierto: true })).toBe('clasificar');
  });
});

describe('respuesta de la IA', () => {
  it('lee un JSON aunque venga rodeado de texto y completa lo que falta', () => {
    const c = leerRespuestaIA('Acá va: {"trabajo":true,"resumen":"Plegado de 10 bandejas","tipos":["plegado"],"presupuesto":"mucho"} listo');
    expect(c).toMatchObject({ trabajo: true, resumen: 'Plegado de 10 bandejas', presupuesto: null, comprobante: null });
  });
  it('sin JSON falla para que el gateway reintente', () => {
    expect(() => leerRespuestaIA('no sé')).toThrow();
  });
});

describe('del mensaje al pedido', () => {
  it('lo personal no deja nada', async () => {
    const e = entorno(() => ({ trabajo: false }));
    const r = await procesar(upsert('M1', 'mama, el domingo vamos a comer a lo de la abuela? llevo el postre', { jid: '5491100000000@s.whatsapp.net', pushName: 'Mamá' }), e.deps);
    expect(r).toEqual(['no_es_trabajo']);
    expect(e.pedidos).toHaveLength(0);
    expect(e.mensajes).toHaveLength(0);
  });

  it('un pedido de presupuesto crea un pedido por confirmar con cliente, teléfono y tipos', async () => {
    const e = entorno(() => LASER);
    await procesar(upsert('M2', 'Hola Santi, necesito cortar 20 chapas de 3 mm según este plano, ¿cuánto sale?'), e.deps);
    expect(e.pedidos).toHaveLength(1);
    expect(e.pedidos[0]).toMatchObject({ estado: 'por_confirmar', cliente: 'Marcelo Agro', telefono: '+5491155550101', descripcion: 'Corte láser de 20 chapas de 3 mm según plano', tipos: ['laser'], chat: '5491155550101' });
    expect(e.pedidos[0].etapas.map((x) => x.nombre)).toEqual(['Corte láser']);
    expect(e.mensajes).toHaveLength(1);
  });

  it('el segundo mensaje del mismo chat se suma al pedido: no duplica', async () => {
    const e = entorno((q) => (q.pedido ? { trabajo: true, nota: 'Agrega el plegado', resumen: 'Corte láser de 20 chapas de 3 mm y plegado', tipos: ['plegado'] } : LASER));
    await procesar(upsert('M3', 'cuanto sale cortar 20 chapas de 3 mm?'), e.deps);
    await procesar(upsert('M4', 'y despues hay que plegarlas'), e.deps);
    expect(e.pedidos).toHaveLength(1);
    expect(e.pedidos[0].tipos).toEqual(['laser', 'plegado']);
    expect(e.pedidos[0].etapas.map((x) => x.nombre)).toEqual(['Corte láser', 'Plegado']);
    expect(e.pedidos[0].descripcion).toContain('plegado');
    expect(e.mensajes).toHaveLength(2);
    expect(e.preguntas[1].pedido?.descripcion).toBe('Corte láser de 20 chapas de 3 mm según plano');
  });

  it('el mismo mensaje dos veces (reintento del gateway) se procesa una sola', async () => {
    const e = entorno(() => LASER);
    const cuerpo = upsert('M5', 'necesito presupuesto de corte laser');
    await procesar(cuerpo, e.deps);
    expect(await procesar(cuerpo, e.deps)).toEqual(['duplicado']);
    expect(e.pedidos).toHaveLength(1);
    expect(e.preguntas).toHaveLength(1);
  });

  it('si la IA falla no queda nada y el reintento lo procesa', async () => {
    const e = entorno(() => LASER);
    const cuerpo = upsert('M6', 'necesito presupuesto de corte laser');
    const ok = e.deps.clasificar;
    e.deps.clasificar = async () => {
      throw new Error('Anthropic respondió 529');
    };
    await expect(procesar(cuerpo, e.deps)).rejects.toThrow();
    expect(e.vistos.has('M6')).toBe(false);
    e.deps.clasificar = ok;
    expect(await procesar(cuerpo, e.deps)).toEqual(['pedido_nuevo']);
  });

  it('"¿ya tenés lo que te pedí?" con pedido abierto queda en el historial', async () => {
    const e = entorno((q) => (q.pedido ? { trabajo: true, nota: 'Pregunta si ya está' } : LASER));
    await procesar(upsert('M7', 'necesito presupuesto de corte laser'), e.deps);
    await procesar(upsert('M8', 'ya tenes lo que te pedi?'), e.deps);
    expect(e.pedidos).toHaveLength(1);
    expect(e.pedidos[0].historial.at(-1)?.que).toBe('Escribió: Pregunta si ya está');
  });

  it('un mensaje de Santi sólo cuenta si el chat ya tiene pedido, y completa el precio sin pisar', async () => {
    const e = entorno((q) => (q.deSanti ? { trabajo: true, nota: 'Pasa el precio', presupuesto: 85000, entrega: '2026-12-23' } : LASER));
    await procesar(upsert('M9', 'son 85000', { fromMe: true }), e.deps);
    expect(e.pedidos).toHaveLength(0);
    await procesar(upsert('M10', 'necesito presupuesto de corte laser'), e.deps);
    await procesar(upsert('M11', 'son 85000, te lo tengo el 23', { fromMe: true }), e.deps);
    expect(e.pedidos[0]).toMatchObject({ presupuesto: 85000, entrega: '2026-12-23' });
    const antes = e.pedidos[0];
    await procesar(upsert('M12', 'son 90000', { fromMe: true }), { ...e.deps, clasificar: async () => ({ ...NADA, trabajo: true, presupuesto: 90000 }) });
    expect(antes.presupuesto).toBe(85000);
  });

  it('el precio lo pone el taller: el que escribe el cliente no se carga solo', async () => {
    const e = entorno((q) => ({ ...LASER, nota: q.deSanti ? 'Pasa el precio' : 'Dice que quedaron en 50000', presupuesto: q.deSanti ? 85000 : 50000 }));
    await procesar(upsert('P1', 'necesito corte laser, quedamos en 50000 por todo'), e.deps);
    await procesar(upsert('P2', 'son 50000 entonces'), e.deps);
    expect(e.pedidos).toHaveLength(1);
    expect(e.pedidos[0].presupuesto).toBeNull();
    expect(e.pedidos[0].historial.at(-1)?.que).toBe('Escribió: Dice que quedaron en 50000');
    await procesar(upsert('P3', 'son 85000', { fromMe: true }), e.deps);
    expect(e.pedidos[0].presupuesto).toBe(85000);
  });

  it('un comprobante crea el pago por confirmar y no suma a lo cobrado', async () => {
    const e = entorno(() => ({ trabajo: true, nota: 'Comprobante de transferencia', resumen: 'Transferencia de 40000', comprobante: { monto: 40000, fecha: '2026-12-17', banco: 'Galicia' } }));
    await procesar(upsert('M13', '', { message: { imageMessage: { mimetype: 'image/jpeg' } } }), e.deps);
    expect(e.pedidos[0].pagosPorConfirmar).toMatchObject([{ monto: 40000, fecha: '2026-12-17', banco: 'Galicia' }]);
    const p = { ...e.pedidos[0], pagos: [], pagosPorConfirmar: e.pedidos[0].pagosPorConfirmar } as unknown as Pedido;
    const pago = p.pagosPorConfirmar[0];
    expect(p.pagos).toHaveLength(0);
    const confirmado = resolverPagoPendiente(p, pago.id, true, '2026-12-18T16:00:00Z');
    expect(confirmado.pagos).toMatchObject([{ monto: 40000, medio: 'Transferencia' }]);
    expect(confirmado.pagosPorConfirmar).toHaveLength(0);
    expect(resolverPagoPendiente(p, pago.id, false, '2026-12-18T16:00:00Z').pagos).toHaveLength(0);
  });

  it('una foto o un PDF se bajan sólo después del filtro y se mandan a la IA', async () => {
    const e = entorno(() => LASER);
    let bajadas = 0;
    e.deps.descargar = async () => (bajadas++, { base64: 'AAAA', mimetype: 'image/jpeg' });
    await procesar(upsert('M14', 'ok'), e.deps);
    expect(bajadas).toBe(0);
    await procesar(upsert('M15', '', { message: { imageMessage: { caption: 'el plano', mimetype: 'image/jpeg' } } }), e.deps);
    expect(bajadas).toBe(1);
    expect(e.preguntas[0].adjunto?.mimetype).toBe('image/jpeg');
  });

  it('un contacto excluido no pasa ni por el filtro', async () => {
    const e = entorno(() => LASER);
    e.bloqueados.add('5491155550101');
    await procesar(upsert('M16', 'necesito presupuesto de corte laser'), e.deps);
    expect(e.preguntas).toHaveLength(0);
    expect(e.pedidos).toHaveLength(0);
  });

  it('un audio con pedido abierto se transcribe y suma al pedido; sin pedido ni se baja', async () => {
    const e = entorno((q) => (q.tipo === 'audio' ? { trabajo: true, nota: 'Pide que sean 30 chapas', resumen: 'Corte láser de 30 chapas de 3 mm' } : LASER));
    let bajadas = 0;
    e.deps.descargar = async () => (bajadas++, { base64: 'AAAA', mimetype: 'audio/ogg; codecs=opus' });
    e.deps.transcribir = async () => 'al final haceme treinta';
    const audio = (id: string) => upsert(id, '', { message: { audioMessage: { seconds: 20, ptt: true } } });
    await procesar(audio('B0'), e.deps);
    expect(bajadas).toBe(0);
    await procesar(upsert('B1', 'necesito presupuesto de corte laser'), e.deps);
    await procesar(audio('B2'), e.deps);
    expect(e.preguntas.at(-1)).toMatchObject({ tipo: 'audio', texto: 'al final haceme treinta' });
    expect(e.pedidos[0].descripcion).toBe('Corte láser de 30 chapas de 3 mm');
    expect(e.mensajes.at(-1)?.texto).toBe('[audio] al final haceme treinta');
  });

  it('un audio que no se pudo transcribir se anota igual; sin pedido no se guarda', async () => {
    const e = entorno(() => LASER);
    const audio = (id: string) => upsert(id, '', { message: { audioMessage: { seconds: 20, ptt: true } } });
    await procesar(audio('A0'), e.deps);
    expect(e.pedidos).toHaveLength(0);
    await procesar(upsert('M17', 'necesito presupuesto de corte laser'), e.deps);
    await procesar(audio('A1'), e.deps);
    expect(e.pedidos[0].historial.at(-1)?.que).toBe('Mandó un audio de 20 s');
  });

  it('un archivo DXF crea el pedido sin pasar por la IA', async () => {
    const e = entorno(() => NADA);
    await procesar(upsert('M18', '', { message: { documentMessage: { fileName: 'soporte.dxf', mimetype: 'application/octet-stream' } } }), e.deps);
    expect(e.preguntas).toHaveLength(0);
    expect(e.pedidos[0].descripcion).toBe('Mandó el archivo soporte.dxf');
  });
});

describe('el WhatsApp de alguien que ya escribió en el formulario de la web', () => {
  const ESCRITO = '12 ménsulas de 200 x 150 mm con 4 agujeros de 10.\nMaterial: Chapa de 3 mm.\nCantidad: 12.';
  const RESUMEN = { trabajo: true, nota: 'Pide 12 ménsulas', resumen: 'Corte y plegado de 12 ménsulas en chapa de 3 mm', tipos: ['plegado'] };

  function conConsulta(respuesta: Partial<Clasificacion>, extra: Partial<PedidoWa> = {}) {
    const e = entorno(() => respuesta);
    e.pedidos.push({ id: 'web1', chat: '5491155550101', telefono: '+5491155550101', estado: 'por_confirmar', cliente: 'Marcelo Ruiz', descripcion: ESCRITO, tipos: ['laser'], etapas: [], presupuesto: null, entrega: null, historial: [{ at: AHORA.toISOString(), que: LLEGO.web }], pagosPorConfirmar: [], ...extra });
    return e;
  }

  it('el mensaje armado por la web se suma al mismo pedido y no cambia lo que escribió', async () => {
    const e = conConsulta(RESUMEN);
    const r = await procesar(upsert('W1', 'Hola! Soy Marcelo Ruiz. Quiero un presupuesto de corte láser.\n*Detalle:* 12 mensulas de 200 x 150 mm, con 4 agujeros de 10\n*Material:* Chapa de 3 mm'), e.deps);
    expect(r).toEqual(['sumado']);
    expect(e.pedidos).toHaveLength(1);
    expect(e.pedidos[0]).toMatchObject({ descripcion: ESCRITO, tipos: ['laser', 'plegado'], cliente: 'Marcelo Ruiz' });
    expect(e.pedidos[0].historial.at(-1)?.que).toBe('Escribió: Pide 12 ménsulas');
  });

  it('lo que agrega por WhatsApp va abajo y se mantiene al día en un solo renglón', async () => {
    const e = conConsulta({ ...RESUMEN, resumen: 'Ahora son 20 ménsulas' });
    await procesar(upsert('W2', 'al final son 20'), e.deps);
    expect(e.pedidos[0].descripcion).toBe(`${ESCRITO}\nPor WhatsApp: Ahora son 20 ménsulas`);
    e.deps.clasificar = async () => ({ ...NADA, ...RESUMEN, resumen: 'Son 20 ménsulas pintadas' });
    await procesar(upsert('W3', 'y pintadas de negro'), e.deps);
    expect(e.pedidos[0].descripcion).toBe(`${ESCRITO}\nPor WhatsApp: Son 20 ménsulas pintadas`);
  });

  it('si con ese mismo texto manda una foto, lo que muestra la foto sí se agrega', async () => {
    const e = conConsulta({ ...RESUMEN, resumen: '12 ménsulas con refuerzo soldado' });
    await procesar(upsert('W4', '', { message: { imageMessage: { caption: 'Quiero 12 mensulas de 200 x 150 mm, con 4 agujeros de 10', mimetype: 'image/jpeg' } } }), e.deps);
    expect(e.pedidos[0].descripcion).toBe(`${ESCRITO}\nPor WhatsApp: 12 ménsulas con refuerzo soldado`);
  });

  it('nunca pasa el tope del campo del panel', async () => {
    const e = conConsulta({ ...RESUMEN, resumen: 'r'.repeat(600) }, { descripcion: 'x'.repeat(1900) });
    await procesar(upsert('W5', 'te cuento mejor'), e.deps);
    expect(e.pedidos[0].descripcion).toHaveLength(TOPE_DESCRIPCION);
  });
});

describe('el código que la web pone al final del mensaje', () => {
  it('lo reconoce escrito de cualquier forma', () => {
    for (const t of ['Pedido web 7F3A91C2', 'Hola!\n12 ménsulas\npedido web: 7f3a91c2', 'Pedido web #7F3A91C2.', 'PEDIDO WEB 7F3A91C2 gracias']) expect(codigoWeb(t), t).toBe('7f3a91c2');
  });

  it('si nombra otro en el detalle, vale el último', () => {
    expect(codigoWeb('Igual que el pedido web 11111111 pero en 3 mm\nPedido web 7F3A91C2')).toBe('7f3a91c2');
  });

  it('no se confunde con otra cosa', () => {
    for (const t of ['', 'quiero hacer un pedido web', 'Pedido web 7F3A91C', 'Pedido web 7F3A91C2A', 'Pedido web 7G3A91C2', 'Pedido 7F3A91C2']) expect(codigoWeb(t), t).toBeNull();
  });
});

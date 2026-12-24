// Un PostgREST mínimo, en memoria, para ver y probar el panel sin la base real:
//   npm run local                  la prende junto con el panel
//   node scripts/base-local.mjs    la prende sola, en el puerto 3211
// Contesta sólo lo que este proyecto pide y rechaza el resto a los gritos. Los valores por defecto y los
// checks copian los de supabase/migrations: si cambian allá y no acá, los tests dejan de proteger.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const falla = (code, message, status = 400) => Object.assign(new Error(message), { code, status });
const invalido = (tipo, v) => falla('22P02', `invalid input syntax for type ${tipo}: "${v}"`);

const LEER = {
  text: String,
  uuid: (v) => (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? v.toLowerCase() : null),
  integer: (v) => (Number.isInteger(Number(v)) ? Number(v) : null),
  numeric: (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : null),
  boolean: (v) => ({ true: true, false: false })[v] ?? null,
  date: (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null),
  timestamptz: (v) => (Number.isNaN(Date.parse(v)) ? null : new Date(v).toISOString().replace(/\.?0*Z$/, '+00:00')),
  'text[]': (v) => (Array.isArray(v) ? v.map(String) : null),
  jsonb: (v) => v,
};

const vacio = () => '';
const lista = () => [];
const no = () => false;
const ahora = () => new Date().toISOString();
const es = (columna, ...valores) => (f) => valores.includes(f[columna]);

// Cada columna es [tipo, valor por defecto]: sin segundo valor es obligatoria, con null acepta quedar vacía.
const ESQUEMA = {
  mw_pedidos: {
    columnas: {
      id: ['uuid', randomUUID],
      numero: ['integer', 'identity'],
      cliente: ['text'],
      telefono: ['text', vacio],
      descripcion: ['text', vacio],
      tipos: ['text[]', lista],
      etapas: ['jsonb', lista],
      estado: ['text', () => 'pendiente'],
      estado_antes: ['text', null],
      motivo: ['text', null],
      presupuesto: ['numeric', null],
      pagos: ['jsonb', lista],
      entrega: ['date', null],
      origen: ['text', () => 'manual'],
      historial: ['jsonb', lista],
      archivado: ['boolean', no],
      es_demo: ['boolean', no],
      demo_base: ['date', null],
      created_at: ['timestamptz', ahora],
      updated_at: ['timestamptz', ahora],
      chat: ['text', null],
      pagos_por_confirmar: ['jsonb', lista],
    },
    checks: {
      mw_pedidos_cliente_check: (f) => [...f.cliente].length >= 1 && [...f.cliente].length <= 120,
      mw_pedidos_estado_check: es('estado', 'por_confirmar', 'pendiente', 'en_proceso', 'frenado', 'terminado', 'entregado'),
      mw_pedidos_origen_check: es('origen', 'manual', 'whatsapp'),
      mw_pedidos_frenado_con_motivo: (f) => f.estado !== 'frenado' || !!f.motivo,
    },
  },
  mw_wa_chats: {
    clave: 'chat',
    columnas: { chat: ['text'], nombre: ['text', vacio], motivo: ['text'], created_at: ['timestamptz', ahora] },
    checks: { mw_wa_chats_motivo_check: es('motivo', 'excluido', 'descartado') },
  },
  mw_wa_mensajes: {
    columnas: { id: ['text'], chat: ['text'], pedido_id: ['uuid'], de_santi: ['boolean', no], tipo: ['text', () => 'texto'], texto: ['text', vacio], at: ['timestamptz', ahora] },
    checks: {},
    cascada: ['pedido_id', 'mw_pedidos'],
  },
  mw_wa_vistos: { columnas: { id: ['text'], at: ['timestamptz', ahora] }, checks: {} },
  mw_wa_conexion: {
    columnas: { id: ['boolean', () => true], estado: ['text'], motivo: ['text', null], at: ['timestamptz', ahora] },
    checks: { mw_wa_conexion_id_check: es('id', true) },
  },
};

const COMPARAR = {
  eq: (a, b) => a === b,
  neq: (a, b) => a !== b,
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
  like: (a, b) => new RegExp(`^${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('%', '.*').replaceAll('_', '.')}$`, 's').test(a),
};

const RESERVADOS = ['select', 'order', 'limit', 'on_conflict', 'columns'];

export function crearBase(datos = {}) {
  /** @type {Record<string, Record<string, any>[]>} */
  const tablas = Object.fromEntries(Object.keys(ESQUEMA).map((t) => [t, []]));
  let ultimoNumero = 0;

  const columna = (tabla, c) => {
    const col = ESQUEMA[tabla].columnas[c];
    if (!col) throw falla('42703', `column ${tabla}.${c} does not exist`);
    return col;
  };

  const leer = (tipo, v) => {
    if (v === null) return null;
    const leido = LEER[tipo](v);
    if (leido === null) throw invalido(tipo, v);
    return leido;
  };

  function filtro(tabla, c, expresion) {
    const [tipo] = columna(tabla, c);
    if (expresion === 'is.null') return (f) => f[c] === null;
    const op = expresion.slice(0, expresion.indexOf('.'));
    if (!COMPARAR[op]) throw falla('PGRST100', `la base local no conoce el filtro ${c}=${expresion}`);
    const valor = leer(tipo, expresion.slice(op.length + 1));
    // En SQL comparar contra NULL no da verdadero, tampoco con "distinto de".
    return (f) => f[c] !== null && COMPARAR[op](f[c], valor);
  }

  function filtros(tabla, q) {
    return [...q].flatMap(([clave, valor]) => {
      if (RESERVADOS.includes(clave)) return [];
      if (clave !== 'or') return [filtro(tabla, clave, valor)];
      const partes = valor.slice(1, -1).split(',').map((x) => filtro(tabla, x.slice(0, x.indexOf('.')), x.slice(x.indexOf('.') + 1)));
      return [(f) => partes.some((p) => p(f))];
    });
  }

  function ordenar(tabla, filas, orden) {
    const por = (orden ?? '').split(',').filter(Boolean).map((x) => x.split('.'));
    por.forEach(([c]) => columna(tabla, c));
    // NULL es el mayor de todos: último de menor a mayor, primero al revés.
    const comparar = (a, b) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1);
    return [...filas].sort((a, b) => por.reduce((r, [c, sentido]) => r || comparar(a[c], b[c]) * (sentido === 'desc' ? -1 : 1), 0));
  }

  const elegir = (tabla, filas, select) => {
    if (!select || select === '*') return filas;
    const cols = select.split(',');
    cols.forEach((c) => columna(tabla, c));
    return filas.map((f) => Object.fromEntries(cols.map((c) => [c, f[c]])));
  };

  function leerCambios(tabla, cambios) {
    return Object.fromEntries(
      Object.entries(cambios).map(([c, v]) => {
        const col = ESQUEMA[tabla].columnas[c];
        if (!col) throw falla('PGRST204', `Could not find the '${c}' column of '${tabla}' in the schema cache`);
        if (col[1] === 'identity') throw falla('428C9', `cannot insert a non-DEFAULT value into column "${c}"`);
        return [c, leer(col[0], v)];
      }),
    );
  }

  function validar(tabla, fila) {
    const { columnas, checks, cascada } = ESQUEMA[tabla];
    for (const [c, [, defecto]] of Object.entries(columnas)) {
      if (fila[c] == null && defecto !== null) throw falla('23502', `null value in column "${c}" of relation "${tabla}" violates not-null constraint`);
    }
    for (const [nombre, ok] of Object.entries(checks)) {
      if (!ok(fila)) throw falla('23514', `new row for relation "${tabla}" violates check constraint "${nombre}"`);
    }
    if (cascada && !tablas[cascada[1]].some((f) => f.id === fila[cascada[0]])) throw falla('23503', `insert or update on table "${tabla}" violates foreign key constraint "${tabla}_${cascada[0]}_fkey"`, 409);
    return fila;
  }

  function completar(tabla, cambios) {
    return Object.fromEntries(
      Object.entries(ESQUEMA[tabla].columnas).map(([c, [tipo, defecto]]) => {
        if (c in cambios) return [c, cambios[c]];
        if (defecto === 'identity') return [c, ++ultimoNumero];
        return [c, defecto ? leer(tipo, defecto()) : null];
      }),
    );
  }

  function insertar(tabla, cuerpo, { columnas, repetidos }) {
    const clave = ESQUEMA[tabla].clave ?? 'id';
    const despues = [...tablas[tabla]];
    const tocadas = [];
    for (const cruda of [cuerpo].flat()) {
      // Con varias filas PostgREST pone en NULL (no el valor por defecto) la columna que trae otra y ésta no.
      const cambios = leerCambios(tabla, { ...Object.fromEntries(columnas.map((c) => [c, null])), ...cruda });
      const nueva = validar(tabla, completar(tabla, cambios));
      const i = despues.findIndex((f) => f[clave] === nueva[clave]);
      if (i < 0) {
        despues.push(nueva);
        tocadas.push(nueva);
      } else if (repetidos === 'merge') {
        despues[i] = validar(tabla, { ...despues[i], ...cambios });
        tocadas.push(despues[i]);
      } else if (repetidos !== 'ignore') {
        throw falla('23505', `duplicate key value violates unique constraint "${tabla}_pkey"`, 409);
      }
    }
    tablas[tabla] = despues;
    return tocadas;
  }

  function borrar(tabla, cumple) {
    const fuera = tablas[tabla].filter(cumple);
    tablas[tabla] = tablas[tabla].filter((f) => !cumple(f));
    for (const [hija, { cascada }] of Object.entries(ESQUEMA)) {
      if (cascada?.[1] === tabla) tablas[hija] = tablas[hija].filter((f) => !fuera.some((p) => p.id === f[cascada[0]]));
    }
    return fuera;
  }

  function cambiar(tabla, cumple, cuerpo) {
    const cambios = leerCambios(tabla, cuerpo);
    const tocadas = [];
    tablas[tabla] = tablas[tabla].map((f) => {
      if (!cumple(f)) return f;
      const nueva = validar(tabla, { ...f, ...cambios });
      tocadas.push(nueva);
      return nueva;
    });
    return tocadas;
  }

  function atender(metodo, tabla, q, prefer, cuerpo) {
    if (!ESQUEMA[tabla]) throw falla('PGRST205', `Could not find the table 'public.${tabla}' in the schema cache`, 404);
    const condiciones = filtros(tabla, q);
    const cumple = (f) => condiciones.every((c) => c(f));
    if (metodo === 'GET') {
      const filas = ordenar(tabla, tablas[tabla].filter(cumple), q.get('order')).slice(0, Number(q.get('limit') ?? Infinity));
      return { status: 200, filas: elegir(tabla, filas, q.get('select')) };
    }
    const devolver = prefer.includes('return=representation');
    // Se mira antes de escribir: pedir de vuelta una columna que no existe no puede dejar la fila hecha.
    elegir(tabla, [], q.get('select'));
    let filas;
    if (metodo === 'POST') {
      const columnas = (q.get('columns') ?? '').split(',').filter(Boolean).map((c) => c.replaceAll('"', ''));
      filas = insertar(tabla, cuerpo, { columnas, repetidos: /resolution=(merge|ignore)-duplicates/.exec(prefer)?.[1] });
    } else if (metodo === 'PATCH' || metodo === 'DELETE') {
      if (condiciones.length === 0) throw falla('21000', `${metodo === 'PATCH' ? 'UPDATE' : 'DELETE'} requires a WHERE clause`);
      filas = metodo === 'PATCH' ? cambiar(tabla, cumple, cuerpo) : borrar(tabla, cumple);
    } else throw falla('PGRST117', `la base local no conoce el método ${metodo}`, 405);
    if (!devolver) return { status: metodo === 'POST' ? 201 : 204, filas: null };
    return { status: metodo === 'POST' ? 201 : 200, filas: elegir(tabla, filas, q.get('select')) };
  }

  for (const [tabla, filas] of Object.entries(datos)) for (const f of filas) insertar(tabla, f, { columnas: [] });
  return { tablas, atender };
}

async function leerCuerpo(req) {
  let crudo = '';
  for await (const parte of req.setEncoding('utf8')) crudo += parte;
  if (!crudo) return null;
  return JSON.parse(crudo, (_, v) => {
    if (typeof v === 'string' && (v.includes('\0') || !v.isWellFormed())) throw falla('22P05', 'unsupported Unicode escape sequence');
    return v;
  });
}

export async function escuchar(servidor, puerto) {
  await new Promise((listo, mal) => servidor.once('error', mal).listen(puerto, '127.0.0.1', listo));
  return {
    url: `http://127.0.0.1:${servidor.address().port}`,
    cerrar: () =>
      new Promise((listo) => {
        servidor.close(() => listo());
        servidor.closeAllConnections();
      }),
  };
}

export async function levantarBase({ puerto = 0, datos = {} } = {}) {
  const base = crearBase(datos);
  const servidor = createServer(async (req, res) => {
    const contestar = (status, cuerpo) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(cuerpo == null ? undefined : JSON.stringify(cuerpo));
    };
    try {
      const url = new URL(req.url, 'http://local');
      const tabla = /^\/rest\/v1\/(\w+)$/.exec(url.pathname)?.[1];
      if (!tabla) return contestar(404, { message: `la base local no conoce ${url.pathname}` });
      const { status, filas } = base.atender(req.method, tabla, url.searchParams, req.headers.prefer ?? '', await leerCuerpo(req));
      if (filas && req.headers.accept?.includes('vnd.pgrst.object')) {
        if (filas.length !== 1) throw falla('PGRST116', 'JSON object requested, multiple (or no) rows returned', 406);
        return contestar(status, filas[0]);
      }
      contestar(status, filas);
    } catch (e) {
      contestar(e.status ?? 500, { code: e.code ?? 'XX000', message: e.message, details: null, hint: null });
    }
  });
  return { ...(await escuchar(servidor, puerto)), tablas: base.tablas };
}

if (process.argv[1] === import.meta.filename) {
  const { datosLocales } = await import('./pedidos-demo.mjs');
  const { url } = await levantarBase({ puerto: Number(process.env.PORT ?? 3211), datos: datosLocales() });
  console.log(`Base local en ${url}/rest/v1/mw_pedidos`);
}

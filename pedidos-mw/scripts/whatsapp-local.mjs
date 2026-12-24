// Un gateway de WhatsApp de mentira, para ver esa hoja del panel sin tocar el de verdad. Como el número de Santi, sólo
// escucha: acá tampoco hay una ruta para mandar nada.
import { createServer } from 'node:http';
import { escuchar } from './base-local.mjs';

// Tiene la forma de un QR pero no lleva a ningún lado.
function qrDeMentira() {
  const n = 29;
  const esquinas = [[0, 0], [n - 7, 0], [0, n - 7]];
  let puntos = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const enEsquina = esquinas.some(([a, b]) => x >= a - 1 && x <= a + 7 && y >= b - 1 && y <= b + 7);
      if (!enEsquina && Math.random() < 0.48) puntos += `M${x} ${y}h1v1h-1z`;
    }
  }
  const ojos = esquinas.map(([x, y]) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><path fill="#fff" d="M-2-2h${n + 4}v${n + 4}h-${n + 4}z"/><path fill-rule="evenodd" d="${puntos}${ojos}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

// A los `demora` ms de pedir el código se conecta solo, como si alguien lo hubiera escaneado.
export async function levantarWhatsApp({ conectado = true, demora = 25_000 } = {}) {
  let estado = conectado ? 'open' : 'close';
  let webhook = null;
  let escaneado;
  const pedirCodigo = (numero) => {
    if (estado === 'close') escaneado = setTimeout(() => (estado = 'open'), demora);
    estado = 'connecting';
    return { base64: qrDeMentira(), pairingCode: numero ? 'MW4KT7LQ' : null };
  };
  const rutas = {
    'GET /instance/connectionState': () => ({ instance: { state: estado } }),
    'GET /instance/fetchInstances': () => [{ ownerJid: estado === 'open' ? '5491155550100@s.whatsapp.net' : null }],
    'GET /instance/connect': (q) => pedirCodigo(q.get('number')),
    'DELETE /instance/logout': () => {
      clearTimeout(escaneado);
      estado = 'close';
      return {};
    },
    'GET /webhook/find': () => webhook,
    'POST /webhook/set': (_, cuerpo) => (webhook = cuerpo.webhook),
  };
  const servidor = createServer(async (req, res) => {
    let crudo = '';
    for await (const parte of req.setEncoding('utf8')) crudo += parte;
    const url = new URL(req.url, 'http://local');
    const ruta = rutas[`${req.method} ${url.pathname.split('/').slice(0, 3).join('/')}`];
    res.writeHead(ruta ? 200 : 404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(ruta ? ruta(url.searchParams, crudo && JSON.parse(crudo)) : { message: `el WhatsApp de mentira no conoce ${url.pathname}` }));
  });
  const { url, cerrar } = await escuchar(servidor, 0);
  return { url, cerrar: () => (clearTimeout(escaneado), cerrar()) };
}

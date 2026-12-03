import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const DIR = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const plata = (n) => '$' + n.toLocaleString('es-AR');
const solo = process.argv[2];

const FIERRO = ['Parrilla de barrote 8 mm', 'Brasero', 'Plancha de hierro'];
const estaca = (cm) => `Estaca asador ${cm <= 80 ? '0,75 m' : '1 m'}`;
const P = { 60: 6, 80: 10, 100: 15, 120: 25 };
const productos = [
  { clave: 'clasico-60', linea: 'Combo Clásico', num: '60', cm: 60, inc: ['Fogonero 60 cm', ...FIERRO], p: [295000, 355500, 378000, 440900] },
  { clave: 'clasico-80', linea: 'Combo Clásico', num: '80', cm: 80, inc: ['Fogonero 80 cm', ...FIERRO], p: [436000, 525250, 558600, 651500] },
  { clave: 'clasico-100', linea: 'Combo Clásico', num: '100', cm: 100, inc: ['Fogonero 100 cm', ...FIERRO], p: [565000, 680500, 725000, 845000] },
  { clave: 'clasico-120', linea: 'Combo Clásico', num: '120', cm: 120, inc: ['Fogonero 120 cm', ...FIERRO], p: [760000, 915600, 975000] },
  { clave: 'full-60', linea: 'Combo Full', num: '60', cm: 60, inc: ['Fogonero 60 cm', ...FIERRO, estaca(60)], p: [397000, 480000, 510000, 595000] },
  { clave: 'full-80', linea: 'Combo Full', num: '80', cm: 80, inc: ['Fogonero 80 cm', ...FIERRO, estaca(80)], regalo: 'Sartén o provoletera de regalo', p: [517000, 622800, 662400, 772600] },
  { clave: 'full-100', linea: 'Combo Full', num: '100', cm: 100, inc: ['Fogonero 100 cm', ...FIERRO, estaca(100)], regalo: 'Sartén o provoletera de regalo', p: [650000, 783100, 832800, 971500] },
  { clave: 'full-120', linea: 'Combo Full', num: '120', cm: 120, inc: ['Fogonero 120 cm', ...FIERRO, estaca(120)], regalo: 'Sartén o provoletera de regalo', p: [795000, 957700, 1018500, 1188100] },
  { clave: 'ranchada-80', linea: 'Fogón y Ranchada', num: '80', cm: 80, inc: ['Fogonero 80 cm', 'Parrilla de barrote 8 mm', 'Brasero', 'Provoletera'], p: [390000, 470000, 500000, 585000] },
  { clave: 'ranchada-100', linea: 'Fogón y Ranchada', num: '100', cm: 100, inc: ['Fogonero 100 cm', 'Parrilla de barrote 8 mm', 'Brasero', 'Provoletera'], p: [515000] },
  { clave: 'campero-100', linea: 'Campero', num: '100', cm: 100, sub: 'con ruedas de 55 cm', inc: ['Fogonero 100 cm a 65 cm de altura', ...FIERRO, estaca(100)], regalo: 'Sartén o provoletera de regalo', p: [907000, 1092500, 1160000, 1360000] },
  { clave: 'carreton-100', linea: 'Carretón', num: '100', cm: 100, sub: 'con ruedas de 65 cm', inc: ['Fogonero 100 cm a 75 cm de altura', ...FIERRO, estaca(100)], regalo: 'Sartén o provoletera de regalo', p: [960000, 1160000, 1230000, 1435000] },
  { clave: 'carreton-120', linea: 'Carretón', num: '120', cm: 120, sub: 'con ruedas de 65 cm', foto: 'rec/foto-carreton-120.jpg', inc: ['Fogonero 120 cm a 75 cm de altura', ...FIERRO, estaca(120), 'Sartén grande, mediana y provoletera'], regalo: 'Palita y atizador de regalo', soloEfectivo: true, p: [1138000, 1370000, 1458100, 1700500] },
  { clave: 'parrilla-movil', linea: 'Parrilla móvil', num: '1,50', unidad: 'm', personas: 50, sub: '1,50 × 0,70 × 0,90 m, con ruedas', inc: ['3 parrillas desmontables', 'Brasero', estaca(120), 'Estante inferior de malla'], regalo: 'Pala y atizador de regalo en efectivo', p: [1300000, 1565000, 1665500] },
];

const css = fs.readFileSync(path.join(DIR, 'flyer.css'), 'utf8');

function cuotas(p) {
  return [[3, p[1]], [6, p[2]], [12, p[3]]].filter(([, t]) => t).map(([n, t]) => `<div class="cuota"><b>${n}</b><span>cuotas de</span><em>${plata(Math.round(t / n))}</em></div>`).join('');
}

function html(x) {
  const personas = x.personas ?? P[x.cm];
  const fotoMode = Boolean(x.foto);
  const img = fotoMode ? x.foto : `rec/${x.clave}.png`;
  const largo = x.num.length > 2 ? 'largo' : '';
  const ancho = { 60: 560, 80: 640, 100: 740, 120: 820 }[x.cm];
  const alto = { 60: 520, 80: 565, 100: 605, 120: 640 }[x.cm];
  const tam = fotoMode ? '' : /^(clasico|ranchada)/.test(x.clave) ? `width:${ancho}px` : `height:${alto}px`;
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;800;900&family=Manrope:wght@400;500;600;700;800&display=block" rel="stylesheet">
<style>${css}</style></head><body class="${fotoMode ? 'foto' : 'recorte'} ${x.clave}">
<main class="flyer">
  <section class="escena">
    <div class="numero ${largo}"><span>${x.num}</span>${x.unidad ? `<i>${x.unidad}</i>` : ''}</div>
    <img class="producto" src="${img}" style="${tam}">
    <header class="cabecera">
      <div class="marca"><img class="logo" src="rec/logo-alfa.png"></div>
      <div class="sello"><b>3 años</b><span>de garantía de fábrica</span></div>
    </header>
    <div class="titulo">
      <p class="linea">${x.linea}</p>
      <p class="medida">${x.unidad ? '' : `Fogonero de ${x.cm} cm · `}hasta ${personas} personas</p>
      ${x.sub ? `<p class="sub">${x.sub}</p>` : ''}
    </div>
    ${x.regalo ? `<div class="regalo"><span></span>${x.regalo}</div>` : ''}
  </section>
  <section class="panel">
    <div class="precio">
      <p class="etq">${x.soloEfectivo ? 'Efectivo' : 'Efectivo o transferencia'}</p>
      <p class="monto">${plata(x.p[0])}</p>
      ${x.p.length > 1 ? `<div class="cuotas">${cuotas(x.p)}</div><p class="mp">Cuotas fijas con link de Mercado Pago</p>` : `<p class="mp">Consultanos por cuotas</p>`}
    </div>
    <ul class="incluye">${x.inc.map((i) => `<li>${i}</li>`).join('')}</ul>
    <footer class="pie">
      <span>Chapa de 3,2 mm</span><span>Pintura de 650°</span><span>Showroom en Benavídez</span><span class="wa">11 7107-0390</span>
    </footer>
  </section>
</main></body></html>`;
}

function guia() {
  const ms = [['clasico-60', 60, 6], ['clasico-80', 80, 10], ['clasico-100', 100, 15], ['clasico-120', 120, 25]];
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;800;900&family=Manrope:wght@400;500;600;700;800&display=block" rel="stylesheet">
<style>${css}</style></head><body class="guia">
<main class="flyer">
  <section class="escena">
    <header class="cabecera"><div class="marca"><img class="logo" src="rec/logo-alfa.png"></div><div class="sello"><b>3 años</b><span>de garantía de fábrica</span></div></header>
    <div class="titulo"><p class="linea">Qué medida te sirve</p><p class="medida">Personas que comen de la parrilla</p></div>
    <div class="fila">${ms.map(([c, cm, pe]) => `<figure style="--cm:${cm}"><img src="rec/${c}.png"><figcaption><b>${cm}</b><span>cm</span><em>hasta ${pe}</em></figcaption></figure>`).join('')}</div>
  </section>
  <section class="panel">
    <div class="combos">
      <div><h3>Clásico</h3><p>Fogonero, parrilla de barrote, brasero y plancha</p></div>
      <div><h3>Full</h3><p>Lo del Clásico más la estaca asador</p></div>
      <div><h3>Fogón y Ranchada</h3><p>Fogonero, parrilla, brasero y provoletera</p></div>
      <div><h3>Campero y Carretón</h3><p>El Full sobre ruedas, a la altura de la mesa</p></div>
    </div>
    <footer class="pie"><span>Chapa de 3,2 mm</span><span>Pintura de 650°</span><span>Showroom en Benavídez</span><span class="wa">11 7107-0390</span></footer>
  </section>
</main></body></html>`;
}

fs.mkdirSync(path.join(DIR, 'out'), { recursive: true });
const trabajos = [...productos.map((x) => [x.clave, html(x)]), ['guia-medidas', guia()]].filter(([c]) => !solo || c === solo);
for (const [clave, contenido] of trabajos) {
  const archivo = path.join(DIR, `_${clave}.html`);
  fs.writeFileSync(archivo, contenido);
  const png = path.join(DIR, 'out', `${clave}.png`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1080,1350', '--virtual-time-budget=8000', `--screenshot=${png}`, 'file:///' + archivo.replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log(clave);
}

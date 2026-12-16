import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const DIR = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Z]:)/, '$1');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const plata = (n) => '$' + n.toLocaleString('es-AR');
const solo = process.argv[2];

const FIERRO = ['Parrilla de barrote 8 mm', 'Brasero', 'Plancha de hierro'];
const estaca = (cm) => `Estaca libro ${cm <= 80 ? '0,75 m' : '1 m'}`;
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
      <div><h3>Full</h3><p>Lo del Clásico más la estaca libro</p></div>
      <div><h3>Fogón y Ranchada</h3><p>Fogonero, parrilla, brasero y provoletera</p></div>
      <div><h3>Campero y Carretón</h3><p>El Full sobre ruedas, a la altura de la mesa</p></div>
    </div>
    <footer class="pie"><span>Chapa de 3,2 mm</span><span>Pintura de 650°</span><span>Showroom en Benavídez</span><span class="wa">11 7107-0390</span></footer>
  </section>
</main></body></html>`;
}

// Primer contacto: Santi pidió (04/12) audio, dos flyers y una pregunta. Los precios son el
// Combo Clásico (fogonero, parrilla, brasero y plancha) de cada medida y los de ruedas el precio
// en efectivo, sin "desde" (Santi, 06/12): si cambian, van acá.
const CABEZA = `<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;800;900&family=Manrope:wght@400;500;600;700;800&display=block" rel="stylesheet">`;

function bienvenidaPatas() {
  const ms = [['clasico-60', 60, 6, 295000], ['clasico-80', 80, 10, 436000], ['clasico-100', 100, 15, 565000], ['clasico-120', 120, 25, 760000]];
  const virtudes = [['3,2', 'mm', 'Chapa gruesa en todo el fogonero'], ['650°', '', 'Pintura de alta temperatura'], ['8', 'mm', 'Parrilla de barrote redondo que no se revira'], ['3', 'años', 'De garantía de fábrica']];
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">${CABEZA}<style>${css}</style></head><body class="bienvenida patas">
<main class="flyer">
  <section class="escena">
    <header class="cabecera"><div class="marca"><img class="logo" src="rec/logo-alfa.png"></div><div class="sello"><b>Fábrica</b><span>propia en Benavídez</span></div></header>
    <div class="titulo"><p class="tipo">Fogoneros MW</p><p class="linea">Un fogonero para toda la vida</p><p class="medida">Precio del Combo Clásico. Con estaca libro, el Combo Full</p></div>
    <div class="fila">${ms.map(([c, cm, pe, p]) => `<figure style="--cm:${cm}"><img src="rec/${c.replace('clasico', 'full')}.png"><figcaption><b>${cm}</b><span>cm</span><em>hasta ${pe} personas</em><small>${plata(p)}</small></figcaption></figure>`).join('')}</div>
  </section>
  <section class="panel">
    <div class="virtudes">${virtudes.map(([n, u, t]) => `<div><p><b>${n}</b><i>${u}</i></p><span>${t}</span></div>`).join('')}</div>
    <footer class="pie"><span>Combos con parrilla, brasero y plancha</span><span>Envíos a todo el país</span><span class="wa">11 7107-0390</span></footer>
  </section>
</main></body></html>`;
}

function bienvenidaFull() {
  const ms = [['full-60', 60, 6, 397000], ['full-80', 80, 10, 517000], ['full-100', 100, 15, 650000], ['full-120', 120, 25, 795000]];
  const incluye = ['Parrilla de barrote 8 mm', 'Brasero', 'Plancha de hierro', 'Estaca libro', 'Sartén o provoletera de regalo desde el 80'];
  const virtudes = [['3,2', 'mm', 'Chapa gruesa en todo el fogonero'], ['650°', '', 'Pintura de alta temperatura'], ['8', 'mm', 'Parrilla de barrote redondo'], ['3', 'años', 'De garantía de fábrica']];
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">${CABEZA}<style>${css}</style></head><body class="bienvenida patas full">
<main class="flyer">
  <section class="escena">
    <header class="cabecera"><div class="marca"><img class="logo" src="rec/logo-alfa.png"></div><div class="sello"><b>3 años</b><span>de garantía de fábrica</span></div></header>
    <div class="titulo"><p class="tipo">Fogoneros MW</p><p class="linea">Combo Full</p><p class="medida">El fogonero con todo y la estaca libro</p></div>
    <div class="fila">${ms.map(([c, cm, pe, p]) => `<figure style="--cm:${cm}"><img src="rec/${c}.png"><figcaption><b>${cm}</b><span>cm</span><em>hasta ${pe} personas</em><small>${plata(p)}</small></figcaption></figure>`).join('')}</div>
  </section>
  <section class="panel">
    <div class="trae"><p class="etq">El Combo Full trae</p><ul>${incluye.map((i) => `<li>${i}</li>`).join('')}</ul></div>
    <div class="virtudes">${virtudes.map(([n, u, t]) => `<div><p><b>${n}</b><i>${u}</i></p><span>${t}</span></div>`).join('')}</div>
    <footer class="pie"><span>Efectivo o transferencia</span><span>Cuotas fijas con Mercado Pago</span><span>Envíos a todo el país</span><span class="wa">11 7107-0390</span></footer>
  </section>
</main></body></html>`;
}

function bienvenidaRuedas() {
  const ms = [
    ['campero-100', 'Campero', '100', 15, 'Ruedas de 55 cm', 'Parrilla a 65 cm', 907000],
    ['carreton-100', 'Carretón', '100', 15, 'Ruedas de 65 cm', 'Parrilla a 75 cm', 960000],
    ['carreton-120', 'Carretón', '120', 25, 'Ruedas de 65 cm', 'Parrilla a 75 cm', 1138000],
  ];
  const incluye = ['Parrilla de barrote 8 mm', 'Brasero', 'Plancha de hierro', 'Estaca libro 1 m', 'Regalo en cada modelo'];
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">${CABEZA}<style>${css}</style></head><body class="bienvenida ruedas">
<main class="flyer">
  <section class="escena">
    <header class="cabecera"><div class="marca"><img class="logo" src="rec/logo-alfa.png"></div><div class="sello"><b>3 años</b><span>de garantía de fábrica</span></div></header>
    <div class="titulo"><p class="tipo">Fogoneros MW</p><p class="linea">Sobre ruedas</p><p class="medida">A la altura de la mesa y lo movés por todo el jardín</p></div>
    <div class="fila">${ms.map(([c, linea, cm, pe, r, alt, p]) => `<figure class="${c}"><div class="img"><img src="rec/${c}.png"></div><figcaption><p class="nom">${linea} <b>${cm}</b></p><em>hasta ${pe} personas</em><span>${r} · ${alt}</span><small>${plata(p)}</small></figcaption></figure>`).join('')}</div>
  </section>
  <section class="panel">
    <div class="trae"><p class="etq">Los tres traen</p><ul>${incluye.map((i) => `<li>${i}</li>`).join('')}</ul></div>
    <footer class="pie"><span>Precios en efectivo</span><span>Cuotas fijas con Mercado Pago</span><span>Showroom en Benavídez</span><span class="wa">11 7107-0390</span></footer>
  </section>
</main></body></html>`;
}

// Accesorios: la web los vende "a consultar según medida" y la lista de Clau no trae su
// precio, así que el flyer no lleva monto: muestra las medidas y lo que lo hace bueno.
const accesorios = [
  { clave: 'fundas', linea: 'Funda impermeable', sub: 'A medida de tu fogonero', medidasEtq: 'Para fogoneros de', medidas: ['60', '80', '100', '120'], unidad: 'cm', inc: ['Capa externa 100% impermeable', 'Capa interna de malla reforzada', 'Lona pesada de doble capa', 'Lo cuida de la lluvia, el polvo y la humedad'], pos: '50% 50%' },
  { clave: 'tapa-mesa', linea: 'Tapa mesa', sub: 'Tapa tu fogonero y lo convierte en mesa', medidasEtq: 'Para fogoneros de', medidas: ['60', '80', '100', '120'], unidad: 'cm', inc: ['Doble uso: protege y suma una mesa', 'Tapa mixta de madera y hierro', 'Apoya firme sobre el aro del fogonero'], pos: '50% 46%' },
  { clave: 'discos', linea: 'Disco de hierro', sub: 'Con patas desmontables', medidasEtq: 'Diámetros', medidas: ['32', '40', '50', '55'], unidad: 'cm', inc: ['Para fuego directo, brasas u hornalla', 'Patas que se sacan para guardarlo', 'Tapa opcional', 'Hierro grueso y soldaduras reforzadas'], pos: '50% 55%' },
  { clave: 'extensiones', linea: 'Extensiones de patas', sub: 'Tu fogonero a la altura de la mesa', medidasEtq: 'Largos', medidas: ['20', '30', '40'], unidad: 'cm', inc: ['20 cm: parrilla a 60 cm del piso', '30 cm: parrilla a 70 cm del piso', '40 cm: parrilla a 80 cm del piso', 'Encastran en las patas de cualquier MW'], pos: '50% 62%' },
  { clave: 'sartenes', linea: 'Sartenes de hierro', sub: 'Para cocinar arriba del fogonero', medidasEtq: 'Tamaños', medidas: ['Provoletera', 'Mediana', 'Grande'], unidad: '', inc: ['Hierro fundido artesanal', 'Van sobre la parrilla o la plancha', 'Sueltas o el combo de las tres'], pos: '50% 64%' },
];

function accesorio(x) {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600;800;900&family=Manrope:wght@400;500;600;700;800&display=block" rel="stylesheet">
<style>${css}</style></head><body class="acc ${x.clave}">
<main class="flyer">
  <section class="escena">
    <img class="fondo" src="rec/acc-${x.clave}.jpg" style="object-position:${x.pos}">
    <header class="cabecera">
      <div class="marca"><img class="logo" src="rec/logo-alfa.png"></div>
      <div class="sello"><b>Fábrica</b><span>propia en Benavídez</span></div>
    </header>
    <div class="titulo">
      <p class="tipo">Accesorio Fogoneros MW</p>
      <p class="linea">${x.linea}</p>
      <p class="medida">${x.sub}</p>
    </div>
  </section>
  <section class="panel">
    <div class="precio">
      <p class="etq">${x.medidasEtq}</p>
      <div class="chips">${x.medidas.map((m) => `<span${m.length > 3 ? ' class="txt"' : ''}><b>${m}</b>${x.unidad ? `<i>${x.unidad}</i>` : ''}</span>`).join('')}</div>
      <p class="mp">El precio depende de la medida: consultanos</p>
    </div>
    <ul class="incluye">${x.inc.map((i) => `<li>${i}</li>`).join('')}</ul>
    <footer class="pie">
      <span>Envíos a todo el país</span><span>Showroom en Benavídez</span><span class="wa">11 7107-0390</span>
    </footer>
  </section>
</main></body></html>`;
}


// Seguimiento (08/12): una idea por pieza, van como imagen del mensaje diario. Las de cuotas
// llevan precios: salen de `productos`.
const base = (clase, cuerpo) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">${CABEZA}<style>${css}</style></head><body class="seg ${clase}"><main class="flyer">${cuerpo}</main></body></html>`;
const logo = '<div class="marca"><img class="logo" src="rec/logo-alfa.png"></div>';
const wa = (izq = '') => `<footer class="pie"><span>${izq}</span><span class="wa">11 7107-0390</span></footer>`;

function segCuotas(x) {
  const planes = [[3, x.p[1]], [6, x.p[2]], [12, x.p[3]]].filter(([, t]) => t);
  const [n, total] = planes.at(-1);
  const ancho = { 60: 476, 80: 544, 100: 629, 120: 697 }[x.cm];
  const alto = { 60: 400, 80: 425, 100: 450, 120: 465 }[x.cm];
  const tam = /^(clasico|ranchada)/.test(x.clave) ? `width:${ancho}px` : `height:${alto}px`;
  return base('cuotas', `<section class="escena"><img class="producto" src="rec/${x.clave}.png" style="${tam}">
    <header class="cabecera">${logo}<div class="sello"><b>3 años</b><span>de garantía de fábrica</span></div></header>
    <div class="titulo"><p class="linea">${x.linea}</p><p class="medida">Fogonero de ${x.cm} cm · hasta ${P[x.cm]} personas</p></div></section>
  <section class="panel"><p class="etq">${n} cuotas fijas de</p><p class="heroe">${plata(Math.round(total / n))}</p>
    <div class="otras">${planes.slice(0, -1).map(([c, t]) => `<div><span>${c} cuotas de</span><b>${plata(Math.round(t / c))}</b></div>`).join('')}</div>
    <p class="efectivo">En efectivo o transferencia: ${plata(x.p[0])}</p>${wa('Con link de Mercado Pago')}</section>`);
}

const seguimientos = {
  durar: () => base('durar', `<section class="escena"><img class="foto-full" src="rec/foto-carreton-120.jpg"><header class="cabecera">${logo}</header><p class="grande">Lo comprás<br>una vez</p></section>
    <section class="panel"><div class="virtudes">${[['3,2', 'mm', 'Chapa gruesa en todo el fogonero'], ['650°', '', 'Pintura de alta temperatura'], ['8', 'mm', 'Parrilla de barrote redondo, no se revira'], ['3', 'años', 'De garantía de fábrica']].map(([n, u, t]) => `<div><p><b>${n}</b><i>${u}</i></p><span>${t}</span></div>`).join('')}</div>${wa('Fábrica propia en Benavídez')}</section>`),
  fuego: () => base('sangre fuego', `<img class="foto-full" src="rec/foto-fuego.jpg"><header class="cabecera">${logo}</header>
    <div class="abajo"><p class="grande">Prendé<br>el fuego</p><p class="apoyo">Lo demás viene solo</p></div>${wa()}`),
  showroom: () => base('sangre showroom', `<img class="foto-full" src="rec/foto-showroom.webp"><header class="cabecera">${logo}</header>
    <div class="abajo"><p class="grande">Vení<br>a verlo</p><p class="horario">Mar a vie 16 a 19<br>Sábados 11 a 16</p><p class="apoyo">Showroom en Altos Mall, Benavídez. Sin cita previa</p></div>${wa()}`),
  envio: () => base('envio', `<section class="escena"><div class="numero"><span>50</span><i>km</i></div><img class="producto" src="rec/full-80.png" style="height:520px">
    <header class="cabecera">${logo}</header><div class="titulo"><p class="grande">Te lo<br>llevamos</p></div></section>
    <section class="panel"><div class="dos"><div><h3>Envío propio</h3><p>Hasta 50 km de Benavídez</p></div><div><h3>Andreani</h3><p>A todo el país</p></div></div><p class="nota">Decinos tu localidad y te pasamos el costo</p>${wa()}</section>`),
};
const trabajosSeg = [
  ...productos.filter((x) => x.p.length > 1 && !x.soloEfectivo && !x.personas).map((x) => [`seg-cuotas-${x.clave}`, segCuotas(x)]),
  ...Object.entries(seguimientos).map(([c, f]) => [`seg-${c}`, f()]),
];

fs.mkdirSync(path.join(DIR, 'out'), { recursive: true });
const trabajos = [...productos.map((x) => [x.clave, html(x)]), ['guia-medidas', guia()], ['bienvenida-patas', bienvenidaPatas()], ['bienvenida-full', bienvenidaFull()], ['bienvenida-ruedas', bienvenidaRuedas()], ...accesorios.map((x) => [x.clave, accesorio(x)]), ...trabajosSeg].filter(([c]) => !solo || c === solo || (solo === 'seg' && c.startsWith('seg-')));
for (const [clave, contenido] of trabajos) {
  const archivo = path.join(DIR, `_${clave}.html`);
  fs.writeFileSync(archivo, contenido);
  const png = path.join(DIR, 'out', `${clave}.png`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1080,1350', '--virtual-time-budget=8000', `--screenshot=${png}`, 'file:///' + archivo.replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log(clave);
}

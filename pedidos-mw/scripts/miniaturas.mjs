// Pasa los renders de cada trabajo a lo que usa el panel: public/trabajos/<id>.webp (la miniatura de la tarjeta) y
// <id>-franja.webp (la cabeza de la hoja). Lee <slug>-4x5.png y <slug>-16x9.png de la carpeta que se le pase:
//   node scripts/miniaturas.mjs /ruta/a/los/renders
import { access, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// `foco` es el centro de lo que se tiene que reconocer a 48 px, en fracción del 4:5, y `zoom` cuánto ancho entra.
const TRABAJOS = {
  laser: { slug: 'corte-laser', foco: [0.4, 0.5], zoom: 0.66 },
  plasma: { slug: 'corte-plasma', foco: [0.52, 0.36], zoom: 0.72 },
  guillotina: { slug: 'guillotinado', foco: [0.6, 0.36], zoom: 0.8 },
  punzonado: { slug: 'punzonado', foco: [0.56, 0.28], zoom: 0.66 },
  plegado: { slug: 'plegado', foco: [0.55, 0.36], zoom: 0.74 },
  curvado: { slug: 'curvado', foco: [0.42, 0.52], zoom: 0.9 },
  cilindrado: { slug: 'cilindrado', foco: [0.57, 0.4], zoom: 0.86 },
  soldadura: { slug: 'soldadura', foco: [0.62, 0.4], zoom: 0.76 },
  pintura: { slug: 'pintura-a-horno', foco: [0.5, 0.46], zoom: 0.92 },
};
const LADO = 192;
const FRANJA = { width: 1040, height: 400 };

const origen = process.argv[2];
if (!origen) {
  console.error('Falta la carpeta con los renders: node scripts/miniaturas.mjs /ruta/a/los/renders');
  process.exit(1);
}
const destino = path.resolve(import.meta.dirname, '..', 'public', 'trabajos');
const de = (slug, forma) => path.join(origen, `${slug}-${forma}.png`);

const faltan = [];
for (const { slug } of Object.values(TRABAJOS)) {
  for (const forma of ['4x5', '16x9']) await access(de(slug, forma)).catch(() => faltan.push(`${slug}-${forma}.png`));
}
if (faltan.length) {
  console.error(`No se tocó nada, faltan: ${faltan.join(', ')}`);
  process.exit(1);
}

await mkdir(destino, { recursive: true });
for (const [id, { slug, foco, zoom }] of Object.entries(TRABAJOS)) {
  const { width, height } = await sharp(de(slug, '4x5')).metadata();
  const lado = Math.round(width * zoom);
  const borde = (centro, largo) => Math.round(Math.min(Math.max(centro * largo - lado / 2, 0), largo - lado));
  const mini = path.join(destino, `${id}.webp`);
  const franja = path.join(destino, `${id}-franja.webp`);
  await sharp(de(slug, '4x5'))
    .extract({ left: borde(foco[0], width), top: borde(foco[1], height), width: lado, height: lado })
    .resize(LADO, LADO)
    .webp({ quality: 74 })
    .toFile(mini);
  await sharp(de(slug, '16x9')).resize({ ...FRANJA, fit: 'cover', position: 'centre' }).webp({ quality: 66 }).toFile(franja);
  const kb = async (f) => `${((await stat(f)).size / 1024).toFixed(1)} KB`;
  console.log(`${id}: miniatura ${await kb(mini)}, franja ${await kb(franja)}`);
}

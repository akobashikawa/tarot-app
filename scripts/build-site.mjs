// Compone el sitio publicado en GitHub Pages (SPEC 53): la landing en la raíz
// y la app intacta en /app/. Solo copia archivos: sin dependencias ni build.
//
// Uso: node scripts/build-site.mjs [--out <dir>]

import { copyFile, cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Imágenes de la muestra de la landing, relativas a public/decks/rws/img/.
// Única lista de qué arte se copia a assets/cards/.
export const CARD_IMAGES = [
  'back-03.webp',
  'major_17.thumb.webp',
  'major_18.thumb.webp',
  'major_19.thumb.webp',
];

export const RWS_IMG_DIR = 'public/decks/rws/img';

// Reconstruye outDir desde cero: landing en la raíz, public/ en app/,
// tokens.css en la raíz y las imágenes del manifiesto en assets/cards/.
export const composeSite = async ({ root, outDir }) => {
  const out = resolve(outDir);
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });

  await cp(join(root, 'landing'), out, { recursive: true });
  await cp(join(root, 'public'), join(out, 'app'), { recursive: true });
  await copyFile(join(root, 'public/styles/tokens.css'), join(out, 'tokens.css'));

  await mkdir(join(out, 'assets/cards'), { recursive: true });
  for (const image of CARD_IMAGES) {
    await copyFile(join(root, RWS_IMG_DIR, image), join(out, 'assets/cards', image));
  }
  return out;
};

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCli) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const outFlag = process.argv.indexOf('--out');
  const outDir = outFlag !== -1 && process.argv[outFlag + 1]
    ? resolve(process.argv[outFlag + 1])
    : join(root, '_site');
  await composeSite({ root, outDir });
  console.log(`Sitio compuesto en ${outDir}`);
}

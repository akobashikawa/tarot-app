import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARD_IMAGES, SHOWCASE_DECKS, composeSite } from '../scripts/build-site.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

const tempDir = (prefix) => mkdtempSync(join(tmpdir(), prefix));

const listFiles = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = join(dir, entry.name);
  return entry.isDirectory() ? listFiles(full, base) : [relative(base, full)];
});

const tempRoot = tempDir('tarot-site-');
const outDir = join(tempRoot, 'site');
await composeSite({ root, outDir });
after(() => rmSync(tempRoot, { recursive: true, force: true }));

test('compone la landing en la raíz y la app en app/', () => {
  const expected = [
    'index.html',
    'landing.css',
    'tokens.css',
    'favicon.svg',
    'robots.txt',
    'sitemap.xml',
    'assets/og.png',
    'assets/shuffle.png',
    'assets/cards/back-03.webp',
    'assets/cards/cardback.webp',
    'app/index.html',
    'app/guia.html',
    'app/js/app.js',
    'app/styles/tokens.css',
    'app/decks/rws/deck.json',
  ];
  for (const file of expected) assert.ok(existsSync(join(outDir, file)), file);
});

test('app/ es una copia exacta de public/', () => {
  const source = listFiles(join(root, 'public')).sort();
  const copied = listFiles(join(outDir, 'app')).sort();
  assert.deepEqual(copied, source);
  for (const file of source) {
    const expected = readFileSync(join(root, 'public', file));
    const actual = readFileSync(join(outDir, 'app', file));
    assert.ok(expected.equals(actual), file);
  }
});

test('tokens.css de la raíz es idéntico al de la app', () => {
  const source = readFileSync(join(root, 'public/styles/tokens.css'));
  const copied = readFileSync(join(outDir, 'tokens.css'));
  assert.ok(source.equals(copied));
});

test('copia solo las imágenes del manifiesto de cada baraja, byte a byte', () => {
  assert.deepEqual(listFiles(join(outDir, 'assets/cards')).sort(), [...CARD_IMAGES].sort());
  assert.equal(new Set(CARD_IMAGES).size, CARD_IMAGES.length, 'nombres únicos');
  for (const deck of SHOWCASE_DECKS) {
    for (const image of deck.images) {
      const source = readFileSync(join(root, deck.dir, image));
      const copied = readFileSync(join(outDir, 'assets/cards', image));
      assert.ok(source.equals(copied), image);
      assert.ok(source.length > 0, image);
    }
  }
});

test('recomponer elimina archivos obsoletos', async () => {
  const scratchRoot = tempDir('tarot-site-clean-');
  const scratchOut = join(scratchRoot, 'site');
  try {
    await composeSite({ root, outDir: scratchOut });
    writeFileSync(join(scratchOut, 'obsoleto.txt'), 'viejo');
    await composeSite({ root, outDir: scratchOut });
    assert.equal(existsSync(join(scratchOut, 'obsoleto.txt')), false);
    assert.ok(existsSync(join(scratchOut, 'index.html')));
    assert.ok(existsSync(join(scratchOut, 'app/index.html')));
  } finally {
    rmSync(scratchRoot, { recursive: true, force: true });
  }
});

test('public/index.html y public/guia.html no usan rutas absolutas de raíz', () => {
  for (const file of ['public/index.html', 'public/guia.html']) {
    const html = readFileSync(join(root, file), 'utf8');
    assert.equal(/(?:href|src)\s*=\s*["']\/(?!\/)/.test(html), false, file);
  }
});

test('la CLI compone el sitio en --out', () => {
  const cliRoot = tempDir('tarot-site-cli-');
  const cliOut = join(cliRoot, 'site');
  try {
    const result = spawnSync(process.execPath, ['scripts/build-site.mjs', '--out', cliOut], {
      cwd: root,
      encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(existsSync(join(cliOut, 'index.html')));
    assert.ok(existsSync(join(cliOut, 'app/index.html')));
  } finally {
    rmSync(cliRoot, { recursive: true, force: true });
  }
});

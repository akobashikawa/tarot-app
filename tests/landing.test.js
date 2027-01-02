import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARD_IMAGES, composeSite } from '../scripts/build-site.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const landingDir = join(root, 'landing');
const html = readFileSync(join(landingDir, 'index.html'), 'utf8');
const css = readFileSync(join(landingDir, 'landing.css'), 'utf8');
const robots = readFileSync(join(landingDir, 'robots.txt'), 'utf8');
const sitemap = readFileSync(join(landingDir, 'sitemap.xml'), 'utf8');
const decks = [
  JSON.parse(readFileSync(join(root, 'public/decks/rws/deck.json'), 'utf8')),
  JSON.parse(readFileSync(join(root, 'public/decks/marseille/deck.json'), 'utf8')),
];

const BASE_URL = 'https://akobashikawa.github.io/tarot-app/';
const REPO_URL = 'https://github.com/akobashikawa/tarot-app';

const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '');
const attributes = (source) => Object.fromEntries(
  [...source.matchAll(/([\w:-]+)="([^"]*)"/g)].map((match) => [match[1], match[2]]),
);
const tags = (source, name) => [...source.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'gi'))]
  .map((match) => attributes(match[1]));

const listFiles = (dir, base = dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = join(dir, entry.name);
  return entry.isDirectory() ? listFiles(full, base) : [relative(base, full)];
});

const siteRoot = mkdtempSync(join(tmpdir(), 'tarot-landing-'));
const siteDir = join(siteRoot, 'site');
await composeSite({ root, outDir: siteDir });
after(() => rmSync(siteRoot, { recursive: true, force: true }));

const anchors = tags(html, 'a');
const links = tags(html, 'link');
const metas = tags(html, 'meta');
const meta = (key) => metas.find((tag) => tag.name === key || tag.property === key)?.content;

test('la landing no usa JavaScript ni archivos .js', () => {
  assert.equal(/<script\b/i.test(html), false);
  assert.equal(/\.js(?:["'?#]|$)/.test(html), false);
  assert.equal(/<style\b/i.test(html), false);
  assert.equal(/\sstyle="/i.test(html), false);
  for (const file of listFiles(landingDir)) {
    assert.equal(file.endsWith('.js'), false, file);
    assert.match(file, /\.(?:html|css|svg|txt|xml|png)$/, file);
  }
});

test('los enlaces y recursos locales existen en el sitio compuesto', () => {
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1])
    .filter((ref) => !/^(?:https?:|mailto:|tel:)/.test(ref) && !ref.startsWith('#'));
  assert.ok(refs.length > 0);
  for (const ref of refs) {
    assert.equal(ref.startsWith('/'), false, ref);
    assert.equal(ref.startsWith('..'), false, ref);
    assert.ok(existsSync(join(siteDir, ref)), `${ref} no existe en _site`);
    if (ref.endsWith('/')) {
      assert.ok(existsSync(join(siteDir, ref, 'index.html')), `${ref}index.html`);
    }
  }
  for (const anchor of anchors.filter((a) => (a.href || '').startsWith('#'))) {
    const id = anchor.href.slice(1);
    assert.ok(html.includes(`id="${id}"`), `falta el destino ${anchor.href}`);
  }
});

test('acciones principales, guía y repositorio', () => {
  const primary = anchors.find((a) => (a.class || '').split(/\s+/).includes('button-primary'));
  const secondary = anchors.find((a) => (a.class || '').split(/\s+/).includes('button-secondary'));
  assert.equal(primary?.href, 'app/');
  assert.equal(secondary?.href, 'app/guia.html');
  assert.ok(anchors.some((a) => a.href === REPO_URL));
  assert.ok(anchors.some((a) => a.href === 'app/'), 'CTA en la cabecera');
});

test('solo hay URLs externas permitidas: el repositorio y la base del sitio', () => {
  const urls = [...html.matchAll(/="(https?:\/\/[^"]*)"/g)].map((match) => match[1]);
  for (const url of urls) {
    assert.ok(url === REPO_URL || url.startsWith(BASE_URL), url);
  }
  assert.equal(/="\/\//.test(html), false, 'sin URLs protocolo-relativas');
  assert.equal(/fonts\.googleapis|cdn\.|google-analytics|googletagmanager|plausible|umami/i.test(html), false);
  assert.equal(/http:\/\//.test(html), false);
});

test('la landing enlaza tokens.css antes que landing.css y no redeclara tokens', () => {
  const styles = links.filter((link) => link.rel === 'stylesheet').map((link) => link.href);
  assert.deepEqual(styles, ['tokens.css', 'landing.css']);
  const clean = stripComments(css);
  assert.equal(/--(?:z|tone|surface)-[a-z-]+\s*:/.test(clean), false);
  assert.match(clean, /var\(--surface-base\)/);
});

test('la muestra usa el dorso y las tres miniaturas reales de rws y marsella', () => {
  const refs = [...html.matchAll(/assets\/cards\/([^"]+)/g)].map((match) => match[1]);
  assert.deepEqual([...new Set(refs)].sort(), [...CARD_IMAGES].sort());
  for (const deck of decks) {
    assert.ok(CARD_IMAGES.includes(deck.backImage), deck.backImage);
    const byThumb = new Map(deck.cards.filter((card) => card.thumbnail).map((card) => [card.thumbnail, card.name]));
    const thumbs = CARD_IMAGES.filter((image) => byThumb.has(image));
    assert.equal(thumbs.length, 3, deck.id);
    for (const image of thumbs) {
      const name = byThumb.get(image);
      assert.ok(html.includes(`>${name}<`), `nombre visible ${name}`);
      assert.ok(html.includes(`alt="${name}"`), `alt ${name}`);
    }
  }
});

test('la muestra alterna entre barajas con radios CSS, sin JavaScript', () => {
  assert.match(html, /<input class="deck-radio" type="radio" name="showcase-deck" id="showcase-rws" checked>/);
  assert.match(html, /<input class="deck-radio" type="radio" name="showcase-deck" id="showcase-marseille">/);
  assert.match(html, /class="showcase-panel" data-deck="rws"/);
  assert.match(html, /class="showcase-panel" data-deck="marseille"/);
  assert.match(css, /#showcase-rws:checked ~ \.showcase-panel\[data-deck="rws"\]/);
  assert.match(css, /#showcase-marseille:checked ~ \.showcase-panel\[data-deck="marseille"\]/);
});

test('la landing muestra el mapa de gestos y la captura del barajado', () => {
  assert.match(html, /class="gesture-map"/);
  for (const key of ['Q', 'W', 'E', 'A', 'S', 'D', 'Z', 'X', 'C']) {
    assert.ok(html.includes(`<kbd>${key}</kbd>`), key);
  }
  const shuffle = tags(html, 'img').find((image) => image.src === 'assets/shuffle.png');
  assert.ok(shuffle, 'captura del barajado');
  assert.ok(shuffle.alt.length > 0);
  assert.equal(Number(shuffle.width), 520);
  assert.equal(Number(shuffle.height), 520);
  const png = readFileSync(join(landingDir, 'assets/shuffle.png'));
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 520);
  assert.equal(png.readUInt32BE(20), 520);
});

test('menciona varias barajas, la Cruz Celta y la lectura exportable a una IA', () => {
  for (const text of ['Tarot de Marsella', 'Cruz Celta', 'Copiar lectura', 'Markdown', 'una IA']) {
    assert.ok(html.includes(text), text);
  }
});

test('metadatos y SEO con la URL absoluta del proyecto', () => {
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.ok((meta('description') || '').length > 40);
  assert.equal(links.find((link) => link.rel === 'canonical')?.href, BASE_URL);
  assert.equal(meta('og:type'), 'website');
  assert.ok(meta('og:title'));
  assert.ok(meta('og:description'));
  assert.equal(meta('og:url'), BASE_URL);
  assert.equal(meta('og:image'), `${BASE_URL}assets/og.png`);
  assert.match(meta('og:locale') || '', /^es/);
  assert.equal(meta('twitter:card'), 'summary_large_image');
  assert.equal(meta('twitter:image'), `${BASE_URL}assets/og.png`);
  const icon = links.find((link) => link.rel === 'icon');
  assert.equal(icon?.href, 'favicon.svg');
  assert.ok(existsSync(join(siteDir, 'favicon.svg')));
});

test('og.png es un PNG de 1200×630 de 300 KB o menos', () => {
  const png = readFileSync(join(landingDir, 'assets/og.png'));
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.ok(png.length <= 300 * 1024, `${png.length} B`);
});

test('robots.txt y sitemap.xml apuntan a la base del sitio', () => {
  assert.match(robots, new RegExp(`Sitemap: ${BASE_URL.replace(/[.]/g, '\\.')}sitemap\\.xml`));
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.ok(locs.includes(BASE_URL));
  for (const loc of locs) assert.ok(loc.startsWith(BASE_URL), loc);
});

test('estructura semántica y accesible', () => {
  assert.match(html, /<header\b/);
  assert.match(html, /<main\b/);
  assert.match(html, /<footer\b/);
  assert.match(html, /<nav\b[^>]*aria-label="[^"]+"/);

  const headings = [...html.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
  assert.equal(headings.filter((level) => level === 1).length, 1);
  assert.equal(headings[0], 1);
  for (let index = 1; index < headings.length; index += 1) {
    assert.ok(headings[index] <= headings[index - 1] + 1, `salto de h${headings[index - 1]} a h${headings[index]}`);
  }

  const images = tags(html, 'img');
  assert.ok(images.length >= 4);
  for (const image of images) {
    assert.ok((image.alt || '').trim().length > 0, image.src);
    assert.ok(Number(image.width) > 0 && Number(image.height) > 0, image.src);
  }
});

test('el copy no promete offline, cuentas ni sincronización', () => {
  assert.equal(/offline|sin conexi[oó]n|service worker|sincroniz/i.test(html), false);
});

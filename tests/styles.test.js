import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMAND_CATALOG, TONE_NAMES } from '../public/js/core/command-catalog.js';

const stylesDir = fileURLToPath(new URL('../public/styles', import.meta.url));
const readFile = (path) => readFileSync(path, 'utf8');
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

const cssFiles = readdirSync(stylesDir).filter((name) => name.endsWith('.css')).sort();
const byFile = Object.fromEntries(cssFiles.map((name) => [name, readFile(join(stylesDir, name))]));
const tokens = stripComments(byFile['tokens.css']);
const guide = readFile(fileURLToPath(new URL('../public/guia.html', import.meta.url)));
const indexHtml = readFile(fileURLToPath(new URL('../public/index.html', import.meta.url)));

const rulesOf = (css) => [...stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({
  selectors: match[1].split(',').map((sel) => sel.trim()),
  body: match[2],
}));

const Z_LAYERS = [
  '.description-layer',
  '.gesture-feedback-layer',
  '.debug-bar',
  '.spread-strip',
  '.spreads-screen',
  '.deck-grid-screen',
  '.admin-screen',
  '.help-screen',
];

test('solo tokens.css declara propiedades --z-*', () => {
  for (const [name, css] of Object.entries(byFile)) {
    if (name === 'tokens.css') continue;
    assert.equal(/--z-[a-z-]+\s*:/.test(stripComments(css)), false, name);
  }
  assert.match(tokens, /--z-help\s*:/);
});

test('solo tokens.css declara propiedades --surface-*', () => {
  for (const [name, css] of Object.entries(byFile)) {
    if (name === 'tokens.css') continue;
    assert.equal(/--surface-[a-z-]+\s*:/.test(stripComments(css)), false, name);
  }
  assert.match(tokens, /--surface-base\s*:/);
});

test('las ocho capas globales usan la escala --z-*', () => {
  for (const selector of Z_LAYERS) {
    const rule = rulesOf(Object.values(byFile).join('\n'))
      .find((candidate) => candidate.selectors.includes(selector));
    assert.ok(rule, selector);
    assert.match(rule.body, /z-index:\s*var\(--z-[a-z-]+\)/, selector);
  }
});

test('cada tono del catálogo tiene sus tokens y su clase', () => {
  const used = new Set(Object.values(COMMAND_CATALOG).map((meta) => meta.tone).filter(Boolean));
  for (const tone of used) assert.ok(TONE_NAMES.includes(tone), tone);
  for (const tone of TONE_NAMES) {
    assert.match(tokens, new RegExp(`--tone-${tone}-bg\\s*:`), tone);
    assert.match(tokens, new RegExp(`--tone-${tone}-glow\\s*:`), tone);
    const rule = rulesOf(tokens).find((candidate) => candidate.selectors.includes(`.tone-${tone}`));
    assert.ok(rule, `.tone-${tone}`);
    assert.match(rule.body, new RegExp(`--tone-bg:\\s*var\\(--tone-${tone}-bg\\)`), tone);
    assert.match(rule.body, new RegExp(`--tone-glow:\\s*var\\(--tone-${tone}-glow\\)`), tone);
  }
});

test('la guía enlaza los tokens y no los copia', () => {
  assert.match(guide, /<link[^>]+href="styles\/tokens\.css"/);
  assert.equal(/--tone-[a-z-]+\s*:/.test(guide), false);
  assert.equal(/--surface-[a-z-]+\s*:/.test(guide), false);
  assert.equal(/\.tone-[a-z]+\s*\{/.test(guide), false);
});

test('los degradados de superficie terminan en --surface-base', () => {
  const gradients = [...tokens.matchAll(/radial-gradient\([^;]*\)/g)].map((match) => match[0]);
  assert.ok(gradients.length >= 3);
  for (const gradient of gradients) {
    assert.match(gradient, /var\(--surface-base\)/, gradient);
  }
  assert.match(guide, /radial-gradient\([^;]*var\(--surface-base\)/);
});

test('la carta ampliada usa capas locales dentro de la pantalla sin tokens nuevos', () => {
  const gridRules = rulesOf(byFile['grid.css']);
  const expanded = gridRules.find((rule) => rule.selectors.includes('.grid-expanded'));
  assert.ok(expanded);
  assert.match(expanded.body, /position:\s*fixed/);
  assert.match(expanded.body, /z-index:\s*\d+/);
  assert.doesNotMatch(expanded.body, /var\(--z-/);
  const actions = gridRules.find((rule) => rule.selectors.includes('.grid-actions'));
  assert.ok(actions);
  assert.match(actions.body, /z-index:\s*5/);
  assert.doesNotMatch(stripComments(byFile['grid.css']), /--(?:z|tone|surface)-[a-z-]+\s*:/);
});

test('la pista de inactividad vive en la capa de feedback y respeta el movimiento reducido', () => {
  const feedbackRules = rulesOf(byFile['feedback.css']);
  const ghost = feedbackRules.find((rule) =>
    rule.selectors.some((selector) => selector.endsWith('.gesture-ghost')));
  assert.ok(ghost);
  assert.match(ghost.body, /position:\s*fixed/);
  assert.match(ghost.body, /pointer-events:\s*none/);
  assert.doesNotMatch(ghost.body, /z-index/);
  assert.match(stripComments(byFile['feedback.css']), /@keyframes\s+hint-ghost/);
  assert.match(stripComments(byFile['feedback.css']), /@keyframes\s+hint-corner/);

  const hintCorner = feedbackRules.find((rule) =>
    rule.selectors.some((selector) => selector.endsWith('.corner-zone.hint-lit')));
  assert.ok(hintCorner);
  assert.match(hintCorner.body, /animation:\s*hint-corner\s+8s/);

  const feedbackReduced = byFile['feedback.css'].slice(
    byFile['feedback.css'].indexOf('prefers-reduced-motion'));
  assert.match(feedbackReduced, /\.gesture-ghost\s*\{[^}]*animation:\s*none/);
  assert.match(feedbackReduced, /\.corner-zone\.hint-lit\s*\{[^}]*animation:\s*none/);

  const deckRules = rulesOf(byFile['deck.css']);
  const breathe = deckRules.find((rule) =>
    rule.selectors.some((selector) => selector.endsWith('.pointer.inviting')));
  assert.ok(breathe);
  assert.match(breathe.body, /animation:\s*pointer-breathe\s+2\.4s/);
  assert.match(stripComments(byFile['deck.css']), /@keyframes\s+pointer-breathe/);
  const deckReduced = byFile['deck.css'].slice(
    byFile['deck.css'].indexOf('prefers-reduced-motion'));
  assert.match(deckReduced, /\.pointer\.inviting\s*\{[^}]*animation:\s*none/);

  // El fantasma vive dentro de la capa de feedback del index y el puntero
  // y la esquina de la ayuda llevan las clases de la pista.
  const layerAt = indexHtml.indexOf('class="gesture-feedback-layer"');
  const ghostAt = indexHtml.indexOf('class="gesture-ghost"');
  assert.ok(layerAt >= 0 && ghostAt > layerAt, 'el fantasma vive dentro de la capa de feedback');
  assert.match(indexHtml, /class="gesture-ghost"[^>]*v-if="showIdleHint"/);
  assert.match(indexHtml, /'inviting':\s*showIdleHint/);
  assert.match(indexHtml, /corner-zone top-right[\s\S]{0,120}hint-lit tone-help/);
});

test('el título de pantalla se comparte desde screens.css y el admin no lleva ayuda en la cabecera', () => {
  for (const [name, css] of Object.entries(byFile)) {
    const declared = rulesOf(css).some((rule) => rule.selectors.includes('.app-screen-title'));
    assert.equal(declared, name === 'screens.css', name);
  }
  assert.doesNotMatch(Object.values(byFile).join('\n'), /\.help-title\b/);
  assert.match(indexHtml, /class="app-screen-title"[^>]*>Ayuda<\/h1>/);
  assert.match(indexHtml, /class="app-screen-title"[^>]*>Administrador<\/h1>/);
  const adminStart = indexHtml.indexOf('class="admin-screen app-screen"');
  const helpStart = indexHtml.indexOf('<!-- ===== Pantalla de ayuda');
  const adminHtml = indexHtml.slice(adminStart, helpStart);
  assert.doesNotMatch(adminHtml, /class="[^"]*help-button/);
});

test('index.html enlaza todas las hojas en orden de cascada', () => {
  const linked = [...indexHtml.matchAll(/href="styles\/([a-z-]+\.css)"/g)].map((match) => match[1]);
  assert.deepEqual(linked, [
    'tokens.css', 'base.css', 'deck.css', 'grid.css', 'descriptions.css',
    'strip.css', 'feedback.css', 'spreads.css', 'screens.css', 'help.css',
    'admin.css',
  ]);
  assert.deepEqual([...linked].sort(), cssFiles);
});

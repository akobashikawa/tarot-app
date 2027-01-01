import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');

const indexHtml = read('../public/index.html');
const appJs = read('../public/js/app.js');
const helpCss = read('../public/styles/help.css');
const guideHtml = read('../public/guia.html');
const landingHtml = read('../landing/index.html');
const readme = read('../README.md');
const license = read('../LICENSE');

const REPO_URL = 'https://github.com/akobashikawa/tarot-app';

test('la URL del repositorio se define una vez en app.js y se expone a la ayuda', () => {
  assert.ok(appJs.includes(`const REPO_URL = '${REPO_URL}';`));
  assert.match(appJs, /repoUrl:\s*REPO_URL,/);
});

test('la ayuda termina con el enlace al repositorio y la licencia MIT', () => {
  const helpStart = indexHtml.indexOf('<!-- ===== Pantalla de ayuda');
  const helpEnd = indexHtml.indexOf('<!-- Anuncio accesible', helpStart);
  assert.ok(helpStart !== -1 && helpEnd > helpStart);
  const helpHtml = indexHtml.slice(helpStart, helpEnd);

  const docIndex = helpHtml.indexOf('help-doc');
  const repoIndex = helpHtml.indexOf('class="help-repo"');
  assert.ok(docIndex !== -1 && repoIndex > docIndex, 'el bloque del repo va después de la guía');

  const block = helpHtml.slice(repoIndex, repoIndex + 500);
  assert.match(block, /:href="repoUrl"/);
  assert.match(block, /target="_blank"/);
  assert.match(block, /rel="noopener noreferrer"/);
  assert.match(block, /Código en GitHub/);
  assert.match(block, /Licencia MIT/);
  assert.equal(helpHtml.includes(REPO_URL), false, 'la plantilla usa repoUrl, no la URL literal');
});

test('help.css estiliza el bloque del repositorio', () => {
  assert.match(helpCss, /\.help-repo\s*\{/);
  assert.match(helpCss, /\.help-repo-license\s*\{/);
});

test('LICENSE contiene el texto MIT con el titular akobashikawa', () => {
  assert.match(license, /^MIT License\n/);
  assert.match(license, /Copyright \(c\) 2027 akobashikawa/);
  assert.match(license, /Permission is hereby granted, free of charge/);
  assert.match(license, /The above copyright notice and this permission notice shall be included/);
  assert.match(license, /THE SOFTWARE IS PROVIDED "AS IS"/);
});

test('landing, guía y README mencionan el repositorio y la licencia MIT', () => {
  for (const [name, source] of [['landing/index.html', landingHtml], ['public/guia.html', guideHtml]]) {
    assert.ok(source.includes(`href="${REPO_URL}"`), name);
    assert.match(source, /Licencia MIT/, name);
  }
  assert.match(guideHtml, /target="_blank" rel="noopener noreferrer">GitHub<\/a>/);
  assert.match(readme, /## Licencia/);
  assert.match(readme, /licencia MIT/);
  assert.match(readme, /`LICENSE`/);
});

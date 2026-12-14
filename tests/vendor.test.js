import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const vueSource = readFileSync(new URL('../public/vendor/vue.global.prod.js', import.meta.url), 'utf8');
const interactHead = readFileSync(new URL('../public/vendor/interact.min.js', import.meta.url), 'utf8').slice(0, 200);

test('la copia vendorizada de Vue es la versión declarada', () => {
  const version = pkg.devDependencies.vue;
  assert.match(version, /^\d+\.\d+\.\d+$/); // pin exacto, sin rango
  assert.equal(pkg.vendor.vue, version);
  assert.ok(vueSource.includes(`"${version}"`));
});

test('la copia vendorizada de Interact es la versión declarada', () => {
  const match = interactHead.match(/interact\.js (\d+\.\d+\.\d+)/);
  assert.equal(match?.[1], pkg.vendor.interact);
});

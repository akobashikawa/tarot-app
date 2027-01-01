import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseDeck } from '../public/js/core/deck-contract.js';
import { parseSpread } from '../public/js/core/spread-contract.js';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

const island = (id) => {
  const match = html.match(new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`));
  assert.ok(match, `falta la isla ${id}`);
  return match[1];
};

test('la isla de la baraja de onboarding cumple el contrato', () => {
  const deck = parseDeck(island('built-in-onboarding-deck'));
  assert.equal(deck.id, 'onboarding');
  assert.equal(deck.cards.length, 1);
});

test('la isla de la tirada de onboarding cumple el contrato', () => {
  const spread = parseSpread(island('built-in-onboarding-spread'));
  assert.equal(spread.id, 'onboarding');
  assert.equal(spread.positions.length, 1);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  shuffleCards,
  resolveHiddenOrientation,
  orderCards,
} from '../public/js/core/deck-order.js';

const makeCards = (count) => Array.from({ length: count }, (_, index) => ({
  name: `carta-${index}`,
  faceUp: false,
  reversed: false,
  deckIndex: index,
}));

test('shuffleCards permuta sin perder ni duplicar referencias', () => {
  const original = makeCards(6);
  const shuffled = [...original];
  shuffleCards(shuffled, () => 0.2);
  assert.equal(shuffled.length, original.length);
  for (const card of original) {
    assert.equal(shuffled.filter((candidate) => candidate === card).length, 1);
  }
});

test('shuffleCards es determinista con el azar inyectado y desordena', () => {
  const first = makeCards(6);
  shuffleCards(first, () => 0.2);
  const second = makeCards(6);
  shuffleCards(second, () => 0.2);
  assert.deepEqual(first.map((card) => card.name), second.map((card) => card.name));
  assert.notDeepEqual(first.map((card) => card.deckIndex), [0, 1, 2, 3, 4, 5]);
});

test('shuffleCards con 0 o 1 carta es inocuo', () => {
  const empty = [];
  shuffleCards(empty, () => 0.2);
  assert.equal(empty.length, 0);
  const single = makeCards(1);
  shuffleCards(single, () => 0.2);
  assert.equal(single[0].deckIndex, 0);
});

test('resolveHiddenOrientation solo toca las cartas ocultas', () => {
  const deck = [
    { faceUp: true, reversed: false },
    { faceUp: false, reversed: false },
  ];
  resolveHiddenOrientation(deck, { reversedCards: true, random: () => 0.2 });
  assert.equal(deck[0].reversed, false);
  assert.equal(deck[1].reversed, true);
});

test('resolveHiddenOrientation con la preferencia apagada deja todo al derecho', () => {
  const deck = [
    { faceUp: false, reversed: true },
    { faceUp: false, reversed: false },
  ];
  resolveHiddenOrientation(deck, { reversedCards: false, random: () => 0.2 });
  assert.equal(deck[0].reversed, false);
  assert.equal(deck[1].reversed, false);
});

test('orderCards restaura el orden de fábrica sin mutar la entrada', () => {
  const original = makeCards(6);
  const shuffled = [...original];
  shuffleCards(shuffled, () => 0.2);
  const ordered = orderCards(shuffled);
  assert.deepEqual(ordered.map((card) => card.deckIndex), [0, 1, 2, 3, 4, 5]);
  for (let index = 0; index < original.length; index += 1) {
    assert.equal(ordered[index], original[index]);
  }
  assert.notDeepEqual(shuffled.map((card) => card.deckIndex), [0, 1, 2, 3, 4, 5]);
});

test('orderCards conserva caras e invertidas y admite 0 o 1 carta', () => {
  const deck = [
    { name: 'B', faceUp: true, reversed: false, deckIndex: 1 },
    { name: 'A', faceUp: false, reversed: true, deckIndex: 0 },
  ];
  const ordered = orderCards(deck);
  assert.deepEqual(ordered.map((card) => card.name), ['A', 'B']);
  assert.equal(ordered[0].faceUp, false);
  assert.equal(ordered[0].reversed, true);
  assert.equal(ordered[1].faceUp, true);
  assert.equal(deck[0].name, 'B');
  assert.deepEqual(orderCards([]), []);
  const single = [{ name: 'A', faceUp: false, reversed: false, deckIndex: 0 }];
  assert.equal(orderCards(single).length, 1);
});

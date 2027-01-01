import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID_PAGE_SIZE_COMPACT,
  GRID_PAGE_SIZE_WIDE,
  gridPageSizeForWidth,
  gridPageCount,
  clampGridPage,
  gridPageCards,
  gridPageForIndex,
  gridPageWindow,
  cutDeckAt,
  resolveGridTap,
  wrapDeckIndex,
} from '../public/js/core/deck-grid.js';

const deckOf = (count) => Array.from({ length: count }, (_, index) => ({
  id: `c${index}`,
  faceUp: index % 2 === 0,
  reversed: index % 3 === 0,
  deckIndex: index,
}));

test('el tamaño de página es 4 hasta 600 px y 9 desde 601 px', () => {
  assert.equal(gridPageSizeForWidth(360), GRID_PAGE_SIZE_COMPACT);
  assert.equal(gridPageSizeForWidth(600), GRID_PAGE_SIZE_COMPACT);
  assert.equal(gridPageSizeForWidth(601), GRID_PAGE_SIZE_WIDE);
  assert.equal(gridPageSizeForWidth(1200), GRID_PAGE_SIZE_WIDE);
});

test('la baraja vacía tiene una página y las páginas se calculan al alza', () => {
  assert.equal(gridPageCount(0, 4), 1);
  assert.equal(gridPageCount(1, 4), 1);
  assert.equal(gridPageCount(4, 4), 1);
  assert.equal(gridPageCount(5, 4), 2);
  assert.equal(gridPageCount(78, 9), 9);
  assert.equal(gridPageCount(78, 4), 20);
});

test('la página se limita al rango válido', () => {
  assert.equal(clampGridPage(-3, 10, 4), 0);
  assert.equal(clampGridPage(99, 10, 4), 2);
  assert.equal(clampGridPage(1, 0, 4), 0);
  assert.equal(clampGridPage(Number.NaN, 10, 4), 0);
});

test('la página devuelve sus cartas con el índice real de la baraja', () => {
  const deck = deckOf(10);
  const page = gridPageCards(deck, 1, 4);
  assert.deepEqual(page.map(({ deckIndex }) => deckIndex), [4, 5, 6, 7]);
  assert.equal(page[0].card, deck[4]);
  assert.equal(page[3].card, deck[7]);
  assert.equal(page[0].card.faceUp, deck[4].faceUp);
  assert.equal(page[0].card.reversed, deck[4].reversed);
});

test('la última página puede tener menos cartas y una página fuera de rango se limita', () => {
  const deck = deckOf(10);
  assert.deepEqual(
    gridPageCards(deck, 99, 4).map(({ deckIndex }) => deckIndex),
    [8, 9],
  );
  assert.deepEqual(gridPageCards([], 0, 4), []);
});

test('un índice de la baraja cae en su página de 4 o de 9', () => {
  assert.equal(gridPageForIndex(0, 4), 0);
  assert.equal(gridPageForIndex(3, 4), 0);
  assert.equal(gridPageForIndex(4, 4), 1);
  assert.equal(gridPageForIndex(8, 4), 2);
  assert.equal(gridPageForIndex(9, 9), 1);
  assert.equal(gridPageForIndex(-1, 4), 0);
  assert.equal(gridPageForIndex(Number.NaN, 4), 0);
});

test('cambiar de 4 a 9 recoloca el primer índice visible en su página', () => {
  const firstVisible = 8;
  assert.equal(gridPageForIndex(firstVisible, gridPageSizeForWidth(360)), 2);
  assert.equal(gridPageForIndex(firstVisible, gridPageSizeForWidth(900)), 0);
});

test('la ventana de montaje incluye la página actual y sus adyacentes', () => {
  assert.deepEqual(gridPageWindow(0, 1), [0]);
  assert.deepEqual(gridPageWindow(0, 4), [0, 1]);
  assert.deepEqual(gridPageWindow(1, 4), [0, 1, 2]);
  assert.deepEqual(gridPageWindow(2, 4), [1, 2, 3]);
  assert.deepEqual(gridPageWindow(4, 5), [3, 4]);
  assert.deepEqual(gridPageWindow(99, 3), [1, 2]);
  assert.deepEqual(gridPageWindow(0, 0), []);
});

test('cortar en la cima deja el mismo orden en una copia', () => {
  const deck = deckOf(5);
  const cut = cutDeckAt(deck, 0);
  assert.deepEqual(cut.map(({ id }) => id), ['c0', 'c1', 'c2', 'c3', 'c4']);
  assert.notEqual(cut, deck);
});

test('cortar en medio o al final trae la carta a la cima y deja las anteriores al fondo', () => {
  const deck = deckOf(5);
  assert.deepEqual(
    cutDeckAt(deck, 2).map(({ id }) => id),
    ['c2', 'c3', 'c4', 'c0', 'c1'],
  );
  assert.deepEqual(
    cutDeckAt(deck, 4).map(({ id }) => id),
    ['c4', 'c0', 'c1', 'c2', 'c3'],
  );
});

test('cortar conserva las referencias, la orientación, el deckIndex y no muta la entrada', () => {
  const deck = deckOf(5);
  const before = deck.map(({ id }) => id);
  const cut = cutDeckAt(deck, 3);
  assert.deepEqual(deck.map(({ id }) => id), before);
  cut.forEach((card) => assert.equal(deck.includes(card), true));
  const moved = cut[0];
  assert.equal(moved.id, 'c3');
  assert.equal(moved.faceUp, deck[3].faceUp);
  assert.equal(moved.reversed, deck[3].reversed);
  assert.equal(moved.deckIndex, 3);
  assert.equal(moved, deck[3]);
});

test('cortar con un índice inválido devuelve una copia sin girar la baraja', () => {
  const deck = deckOf(4);
  for (const index of [-1, 1.5, Number.NaN, 4, 99, '1']) {
    const cut = cutDeckAt(deck, index);
    assert.deepEqual(cut.map(({ id }) => id), ['c0', 'c1', 'c2', 'c3']);
    assert.notEqual(cut, deck);
  }
  assert.deepEqual(cutDeckAt(null, 1), []);
  assert.deepEqual(cutDeckAt([], 0), []);
});

test('resolveGridTap decide selección, volteo y ampliación en todos los estados', () => {
  assert.equal(resolveGridTap({ selected: false, faceUp: false, doubleTap: false }), 'select');
  assert.equal(resolveGridTap({ selected: false, faceUp: true, doubleTap: true }), 'select');
  assert.equal(resolveGridTap({ selected: true, faceUp: false, doubleTap: false }), 'flip');
  assert.equal(resolveGridTap({ selected: true, faceUp: false, doubleTap: true }), 'flip');
  assert.equal(resolveGridTap({ selected: true, faceUp: true, doubleTap: false }), 'flip');
  assert.equal(resolveGridTap({ selected: true, faceUp: true, doubleTap: true }), 'expand');
});

test('wrapDeckIndex recorre la baraja en círculo, también con una sola carta', () => {
  assert.equal(wrapDeckIndex(2, 1, 5), 3);
  assert.equal(wrapDeckIndex(4, 1, 5), 0);
  assert.equal(wrapDeckIndex(0, -1, 5), 4);
  assert.equal(wrapDeckIndex(80, 5, 78), 7);
  assert.equal(wrapDeckIndex(0, 1, 1), 0);
  assert.equal(wrapDeckIndex(0, -1, 1), 0);
});

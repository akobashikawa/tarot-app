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

test('el mazo vacío tiene una página y las páginas se calculan al alza', () => {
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

test('la página devuelve sus cartas con el índice real del mazo', () => {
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

test('un índice del mazo cae en su página de 4 o de 9', () => {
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

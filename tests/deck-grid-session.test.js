import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { nextTick } from 'vue';
import { createDeckGridSession } from '../public/js/ui/deck-grid-session.js';

globalThis.Vue = Vue;

const deckOf = (count) => Array.from({ length: count }, (_, index) => ({
  id: `c${index}`,
  name: `Carta ${index}`,
  faceUp: false,
  reversed: false,
  deckIndex: index,
}));

const setup = ({ count = 10, width = 360 } = {}) => {
  const deck = Vue.ref(deckOf(count));
  const session = createDeckGridSession({
    deck,
    viewportWidth: () => width,
  });
  return { deck, session };
};

test('arranca en la página 0 con el tamaño y la ventana que tocan', () => {
  const { session } = setup({ count: 10, width: 360 });
  assert.equal(session.page.value, 0);
  assert.equal(session.pageSize.value, 4);
  assert.equal(session.selectedDeckIndex.value, null);
  assert.equal(session.pageCount.value, 3);
  assert.deepEqual(session.cards.value.map(({ deckIndex }) => deckIndex), [0, 1, 2, 3]);
  assert.deepEqual(session.mountedPages.value, [0, 1]);
});

test('en ancho grande la página es de 9 y la ventana incluye adyacentes', () => {
  const { session } = setup({ count: 30, width: 900 });
  assert.equal(session.pageSize.value, 9);
  assert.deepEqual(session.cards.value.map(({ deckIndex }) => deckIndex),
    [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  session.goToPage(1);
  assert.deepEqual(session.mountedPages.value, [0, 1, 2]);
});

test('cardsForPage proyecta páginas adyacentes con su índice real', () => {
  const { session } = setup({ count: 10 });
  assert.deepEqual(
    session.cardsForPage(2).map(({ deckIndex }) => deckIndex),
    [8, 9],
  );
  assert.deepEqual(session.cardsForPage(99).map(({ deckIndex }) => deckIndex), [8, 9]);
});

test('reset vuelve a la página 0 y limpia la selección', () => {
  const { session } = setup();
  session.goToPage(2);
  session.selectByDeckIndex(9);
  assert.equal(session.page.value, 2);
  assert.equal(session.selectedDeckIndex.value, 9);
  session.reset();
  assert.equal(session.page.value, 0);
  assert.equal(session.selectedDeckIndex.value, null);
});

test('nextPage y previousPage se mueven y se limitan a las páginas válidas', () => {
  const { session } = setup({ count: 10 });
  session.nextPage();
  assert.equal(session.page.value, 1);
  session.nextPage();
  assert.equal(session.page.value, 2);
  session.nextPage();
  assert.equal(session.page.value, 2);
  session.previousPage();
  assert.equal(session.page.value, 1);
  session.previousPage();
  session.previousPage();
  assert.equal(session.page.value, 0);
});

test('cambiar de página mueve una selección existente a la primera carta', () => {
  const { session } = setup({ count: 10 });
  session.selectByDeckIndex(5);
  session.goToPage(2);
  assert.equal(session.page.value, 2);
  assert.equal(session.selectedDeckIndex.value, 8);
  session.previousPage();
  assert.equal(session.selectedDeckIndex.value, 4);
});

test('sin selección previa, las flechas eligen la primera o la última de la página', () => {
  const { session } = setup({ count: 10 });
  session.goToPage(1);
  session.moveSelection(1);
  assert.equal(session.selectedDeckIndex.value, 4);
  session.reset();
  session.goToPage(1);
  session.moveSelection(-1);
  assert.equal(session.selectedDeckIndex.value, 7);
});

test('la selección recorre el mazo en orden y la página acompaña al cruzar', () => {
  const { session } = setup({ count: 8 });
  session.selectByDeckIndex(3);
  session.moveSelection(1);
  assert.equal(session.selectedDeckIndex.value, 4);
  assert.equal(session.page.value, 1);
  session.moveSelection(1);
  assert.equal(session.selectedDeckIndex.value, 5);
  session.moveSelection(1);
  session.moveSelection(1);
  assert.equal(session.selectedDeckIndex.value, 7);
  session.moveSelection(1);
  assert.equal(session.selectedDeckIndex.value, 7);
  session.moveSelection(-1);
  assert.equal(session.selectedDeckIndex.value, 6);
});

test('selectByDeckIndex valida el índice y lleva la página a la carta', () => {
  const { session } = setup({ count: 10 });
  assert.equal(session.selectByDeckIndex(7), true);
  assert.equal(session.selectedDeckIndex.value, 7);
  assert.equal(session.page.value, 1);
  assert.equal(session.selectByDeckIndex(-1), false);
  assert.equal(session.selectByDeckIndex(10), false);
  assert.equal(session.selectByDeckIndex(1.5), false);
  assert.equal(session.selectedDeckIndex.value, 7);
});

test('un mazo vacío conserva página 0 sin cartas ni selección', () => {
  const { session } = setup({ count: 0 });
  assert.equal(session.pageCount.value, 1);
  assert.deepEqual(session.cards.value, []);
  assert.deepEqual(session.mountedPages.value, [0]);
  session.nextPage();
  session.moveSelection(1);
  assert.equal(session.page.value, 0);
  assert.equal(session.selectedDeckIndex.value, null);
});

test('si el mazo mengua se limita la página y se limpia una selección inválida', async () => {
  const { deck, session } = setup({ count: 10 });
  session.selectByDeckIndex(9);
  deck.value = deckOf(5);
  await nextTick();
  assert.equal(session.page.value, 1);
  assert.equal(session.selectedDeckIndex.value, null);
  assert.deepEqual(session.cards.value.map(({ deckIndex }) => deckIndex), [4]);
});

test('si el mazo mengua pero la selección sigue existiendo, se conserva', async () => {
  const { deck, session } = setup({ count: 10 });
  session.selectByDeckIndex(4);
  deck.value = deckOf(5);
  await nextTick();
  assert.equal(session.page.value, 1);
  assert.equal(session.selectedDeckIndex.value, 4);
});

test('cambiar el ancho conserva el primer índice visible y la selección', () => {
  const { session } = setup({ count: 30, width: 360 });
  session.goToPage(3); // primer índice visible: 12
  session.selectByDeckIndex(13);
  session.setViewportWidth(900);
  assert.equal(session.pageSize.value, 9);
  assert.equal(session.page.value, 1); // página 9..17: contiene el 12
  assert.equal(session.selectedDeckIndex.value, 13);
  session.setViewportWidth(360);
  assert.equal(session.pageSize.value, 4);
  assert.equal(session.page.value, 2); // página 8..11 no contiene 12; la 3 sí
});

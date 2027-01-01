import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDeck, parseDeck } from '../public/js/core/deck-contract.js';

const makeDeck = (patch = {}) => ({
  id: 'test-deck',
  name: 'Baraja de prueba',
  cards: [{ id: 'a', name: 'Carta A', image: 'a.png' }],
  ...patch,
});

test('una baraja que cumple el contrato no produce errores', () => {
  assert.deepEqual(validateDeck(makeDeck()), []);
});

test('una baraja que no es objeto se rechaza con un único error', () => {
  assert.deepEqual(validateDeck(null), ['la baraja debe ser un objeto']);
  assert.deepEqual(validateDeck([]), ['la baraja debe ser un objeto']);
});

test('el id debe cumplir el patrón de carpeta', () => {
  const errors = validateDeck(makeDeck({ id: 'Baraja Mala' }));
  assert.equal(errors.length, 1);
  assert.match(errors[0], /id ausente o con formato inválido/);
});

test('expectedId exige que el id coincida con la carpeta', () => {
  const errors = validateDeck(makeDeck(), 'otra-carpeta');
  assert.match(errors[0], /no coincide con la carpeta "otra-carpeta"/);
});

test('el nombre no puede estar vacío', () => {
  assert.match(validateDeck(makeDeck({ name: '  ' }))[0], /name ausente o vacío/);
});

test('description debe ser string si existe', () => {
  assert.match(validateDeck(makeDeck({ description: 3 }))[0], /description debe ser un string/);
});

test('backImage debe ser un nombre de archivo simple', () => {
  assert.match(validateDeck(makeDeck({ backImage: 'img/back.png' }))[0], /backImage debe ser un nombre de archivo simple/);
});

test('imageFit solo admite cover o contain', () => {
  assert.match(validateDeck(makeDeck({ imageFit: 'stretch' }))[0], /imageFit debe ser "cover" o "contain"/);
});

test('cards vacío se rechaza y corta la validación', () => {
  assert.deepEqual(validateDeck(makeDeck({ cards: [] })), ['cards debe ser un array no vacío']);
});

test('cada carta debe ser un objeto', () => {
  const errors = validateDeck(makeDeck({ cards: [null] }));
  assert.match(errors[0], /cards\[0\] debe ser un objeto/);
});

test('los ids de carta no pueden repetirse', () => {
  const card = { id: 'a', name: 'Carta A' };
  const errors = validateDeck(makeDeck({ cards: [card, { ...card }] }));
  assert.match(errors[0], /cards\[1\]\.id "a" duplicado/);
});

test('image y symbol de la carta respetan su regla', () => {
  const errors = validateDeck(makeDeck({ cards: [{ id: 'a', name: 'A', image: '../a.png', symbol: ' ' }] }));
  assert.equal(errors.length, 2);
  assert.match(errors[0], /cards\[0\]\.image debe ser un nombre de archivo simple/);
  assert.match(errors[1], /cards\[0\]\.symbol debe ser un string no vacío/);
});

test('thumbnail es opcional y debe ser un nombre de archivo simple', () => {
  assert.deepEqual(validateDeck(makeDeck({ cards: [{ id: 'a', name: 'A', image: 'a.webp', thumbnail: 'a.thumb.webp' }] })), []);
  for (const thumbnail of ['../a.webp', 'img/a.webp', 'img\\a.webp', '']) {
    const errors = validateDeck(makeDeck({ cards: [{ id: 'a', name: 'A', image: 'a.webp', thumbnail }] }));
    assert.equal(errors.length, 1);
    assert.match(errors[0], /cards\[0\]\.thumbnail debe ser un nombre de archivo simple/);
  }
});

test('parseDeck acepta texto JSON y devuelve el objeto', () => {
  assert.deepEqual(parseDeck(JSON.stringify(makeDeck())), makeDeck());
});

test('parseDeck rechaza JSON inválido', () => {
  assert.throws(() => parseDeck('{'), /JSON inválido/);
});

test('parseDeck aplica expectedId y lanza con el detalle', () => {
  assert.throws(() => parseDeck(makeDeck(), 'otra-carpeta'), /Baraja inválida: .*no coincide con la carpeta/);
});

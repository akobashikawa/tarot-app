import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSpread, parseSpread } from '../public/js/core/spread-contract.js';

const makeSpread = (patch = {}) => ({
  id: 'test-spread',
  name: 'Tirada de prueba',
  location: { x: 0, y: 0 },
  positions: [{ name: 'Uno', location: { x: 0, y: 0 }, rotation: 0 }],
  ...patch,
});

test('una tirada que cumple el contrato no produce errores', () => {
  assert.deepEqual(validateSpread(makeSpread()), []);
});

test('una tirada que no es objeto se rechaza', () => {
  assert.deepEqual(validateSpread('nada'), ['la tirada debe ser un objeto']);
});

test('el id debe cumplir el patrón de archivo', () => {
  assert.match(validateSpread(makeSpread({ id: 'Tirada Mala' }))[0], /id ausente o con formato inválido/);
});

test('expectedId exige que el id coincida con el archivo', () => {
  assert.match(validateSpread(makeSpread(), 'otra')[0], /no coincide con el archivo "otra"/);
});

test('el nombre no puede estar vacío', () => {
  assert.match(validateSpread(makeSpread({ name: '' }))[0], /name ausente o vacío/);
});

test('location debe ser un objeto con coordenadas numéricas', () => {
  assert.match(validateSpread(makeSpread({ location: [] }))[0], /location debe ser un objeto/);
  assert.match(validateSpread(makeSpread({ location: { x: '0', y: 0 } }))[0], /location\.x y location\.y deben ser números/);
});

test('positions vacío se rechaza y corta la validación', () => {
  assert.deepEqual(validateSpread(makeSpread({ positions: [] })), ['positions debe ser un array no vacío']);
});

test('cada posición debe ser un objeto con nombre', () => {
  const errors = validateSpread(makeSpread({ positions: [null] }));
  assert.match(errors[0], /positions\[0\] debe ser un objeto/);
});

test('los nombres de posición no pueden repetirse', () => {
  const position = { name: 'Uno', location: { x: 0, y: 0 }, rotation: 0 };
  const errors = validateSpread(makeSpread({ positions: [position, { ...position }] }));
  assert.match(errors[0], /positions\[1\]\.name "Uno" duplicado/);
});

test('rotation debe ser numérica', () => {
  const errors = validateSpread(makeSpread({ positions: [{ name: 'Uno', location: { x: 0, y: 0 }, rotation: '90' }] }));
  assert.match(errors[0], /positions\[0\]\.rotation debe ser un número/);
});

test('description y description-alt deben ser strings si existen', () => {
  const errors = validateSpread(makeSpread({
    positions: [{ name: 'Uno', location: { x: 0, y: 0 }, rotation: 0, 'description-alt': 1 }],
  }));
  assert.match(errors[0], /positions\[0\]\.description-alt debe ser un string/);
});

test('parseSpread acepta texto JSON y aplica expectedId', () => {
  assert.deepEqual(parseSpread(JSON.stringify(makeSpread()), 'test-spread').id, 'test-spread');
  assert.throws(() => parseSpread('{'), /JSON inválido/);
  assert.throws(() => parseSpread(makeSpread(), 'otra'), /Tirada inválida: /);
});

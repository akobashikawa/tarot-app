import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { nextTick } from 'vue';
import { createDescriptionCycler } from '../public/js/ui/description-cycler.js';
import { CARD_DESCRIPTION_VARIANTS, POSITION_DESCRIPTION_VARIANTS, preferredDescriptionIndex } from '../public/js/core/descriptions.js';
import { orientationOf } from '../public/js/core/orientation.js';

// El módulo ui resuelve la reactividad del global al construir el ciclo.
globalThis.Vue = Vue;

const card = (patch = {}) => ({
  name: 'La Luna',
  faceUp: true,
  reversed: false,
  description: 'Al derecho',
  'description-inverted': 'Invertida',
  'description-extra': 'Datos',
  ...patch,
});

const makeCycler = () => {
  const source = Vue.ref(null);
  const cycler = createDescriptionCycler({
    source,
    definitions: CARD_DESCRIPTION_VARIANTS,
    resetIndex: (variants, entity) => preferredDescriptionIndex(variants, orientationOf(entity)),
  });
  return { source, cycler };
};

const makePositionCycler = () => {
  const source = Vue.ref(null);
  const cycler = createDescriptionCycler({
    source,
    definitions: POSITION_DESCRIPTION_VARIANTS,
    resetIndex: () => 0,
  });
  return { source, cycler };
};

test('sin entidad no hay texto ni ciclo', () => {
  const { cycler } = makeCycler();
  assert.equal(cycler.text.value, '');
  assert.equal(cycler.canCycle.value, false);
  cycler.next();
  assert.equal(cycler.index.value, 0);
});

test('con una sola variante el ciclo no hace nada', async () => {
  const { source, cycler } = makeCycler();
  source.value = { name: 'Solo', faceUp: true, description: 'Única' };
  await nextTick();
  assert.equal(cycler.canCycle.value, false);
  cycler.next();
  cycler.previous();
  assert.equal(cycler.index.value, 0);
  assert.equal(cycler.previousLabel.value, '');
  assert.equal(cycler.nextLabel.value, '');
});

test('el ciclo envuelve en los dos sentidos y etiqueta a los vecinos', async () => {
  const { source, cycler } = makeCycler();
  source.value = card();
  await nextTick();
  assert.deepEqual(
    [cycler.label.value, cycler.previousLabel.value, cycler.nextLabel.value],
    ['Al derecho', 'Datos', 'Invertida'],
  );
  cycler.next();
  assert.equal(cycler.label.value, 'Invertida');
  cycler.next();
  assert.equal(cycler.label.value, 'Datos');
  cycler.next();
  assert.equal(cycler.label.value, 'Al derecho');
  cycler.previous();
  assert.equal(cycler.label.value, 'Datos');
});

test('una carta invertida arranca en la variante invertida', async () => {
  const { source, cycler } = makeCycler();
  source.value = card({ reversed: true });
  await nextTick();
  assert.equal(cycler.label.value, 'Invertida');
  assert.equal(cycler.text.value, 'Invertida');
});

test('una carta invertida sin campo invertido arranca en la primera', async () => {
  const { source, cycler } = makeCycler();
  source.value = { name: 'Solo', faceUp: true, reversed: true, description: 'Al derecho' };
  await nextTick();
  assert.equal(cycler.label.value, 'Al derecho');
});

test('cambiar de carta reinicia el ciclo', async () => {
  const { source, cycler } = makeCycler();
  source.value = card();
  await nextTick();
  cycler.next();
  assert.equal(cycler.label.value, 'Invertida');
  source.value = card({ name: 'El Sol', 'description-inverted': undefined });
  await nextTick();
  assert.equal(cycler.label.value, 'Al derecho');
});

test('invertir la carta en pantalla reinicia a su variante', async () => {
  const { source, cycler } = makeCycler();
  source.value = card();
  await nextTick();
  cycler.next();
  cycler.next();
  assert.equal(cycler.label.value, 'Datos');
  source.value.reversed = true;
  await nextTick();
  assert.equal(cycler.label.value, 'Invertida');
});

test('la posición arranca en la lectura principal', async () => {
  const { source, cycler } = makePositionCycler();
  source.value = { name: 'Uno', description: 'Principal', 'description-alt': 'Alternativa' };
  await nextTick();
  assert.equal(cycler.label.value, 'Lectura principal');
  assert.equal(cycler.canCycle.value, true);
});

test('cambiar de posición reinicia a la lectura principal', async () => {
  const { source, cycler } = makePositionCycler();
  source.value = { name: 'Uno', description: 'Principal', 'description-alt': 'Alternativa' };
  await nextTick();
  cycler.next();
  assert.equal(cycler.label.value, 'Lectura alternativa');
  source.value = { name: 'Dos', description: 'Otra principal', 'description-alt': 'Otra alternativa' };
  await nextTick();
  assert.equal(cycler.label.value, 'Lectura principal');
  assert.equal(cycler.text.value, 'Otra principal');
});

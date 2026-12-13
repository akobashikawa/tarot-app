import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CARD_DESCRIPTION_VARIANTS, POSITION_DESCRIPTION_VARIANTS, buildDescriptionVariants,
  preferredDescriptionIndex, getAdjacentDescriptionVariant,
} from '../public/js/core/descriptions.js';

const card = {
  description: 'Al derecho',
  'description-inverted': 'Invertida',
  'description-extra': 'Datos',
};

test('las tres variantes de carta conservan orden y etiquetas', () => {
  assert.deepEqual(
    buildDescriptionVariants(card, CARD_DESCRIPTION_VARIANTS).map((v) => [v.key, v.label]),
    [['description', 'Al derecho'], ['description-inverted', 'Invertida'], ['description-extra', 'Datos']],
  );
});

test('las variantes vacías o en blanco se descartan', () => {
  assert.deepEqual(
    buildDescriptionVariants({ description: '  ', 'description-inverted': 'Invertida' }, CARD_DESCRIPTION_VARIANTS)
      .map((v) => v.key),
    ['description-inverted'],
  );
});

test('una entidad nula no produce variantes', () => {
  assert.deepEqual(buildDescriptionVariants(null, CARD_DESCRIPTION_VARIANTS), []);
});

test('las variantes de posición usan sus propias etiquetas', () => {
  assert.deepEqual(
    buildDescriptionVariants({ description: 'A', 'description-alt': 'B' }, POSITION_DESCRIPTION_VARIANTS)
      .map((v) => v.label),
    ['Lectura principal', 'Lectura alternativa'],
  );
});

test('una carta invertida arranca en la variante invertida', () => {
  const variants = buildDescriptionVariants(card, CARD_DESCRIPTION_VARIANTS);
  assert.equal(preferredDescriptionIndex(variants, 'reversed'), 1);
});

test('una carta invertida sin campo invertido arranca en la primera', () => {
  const variants = buildDescriptionVariants({ description: 'Al derecho' }, CARD_DESCRIPTION_VARIANTS);
  assert.equal(preferredDescriptionIndex(variants, 'reversed'), 0);
});

test('una carta al derecho arranca en la principal', () => {
  const variants = buildDescriptionVariants(card, CARD_DESCRIPTION_VARIANTS);
  assert.equal(preferredDescriptionIndex(variants, 'upright'), 0);
});

test('con una sola variante no hay ciclo', () => {
  const variants = buildDescriptionVariants({ description: 'Solo' }, CARD_DESCRIPTION_VARIANTS);
  assert.equal(getAdjacentDescriptionVariant(variants, 0, 1), null);
  assert.equal(getAdjacentDescriptionVariant(variants, 0, -1), null);
});

test('el ciclo envuelve en los dos sentidos', () => {
  const variants = buildDescriptionVariants(card, CARD_DESCRIPTION_VARIANTS);
  assert.equal(getAdjacentDescriptionVariant(variants, 0, -1).key, 'description-extra');
  assert.equal(getAdjacentDescriptionVariant(variants, 2, 1).key, 'description');
});

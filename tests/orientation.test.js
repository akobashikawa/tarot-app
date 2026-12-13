import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isReversed, orientationOf, orientationAngleOf, toggleReversed, isCrossedPosition,
} from '../public/js/core/orientation.js';

test('isReversed solo es verdadero con el flag exacto', () => {
  assert.equal(isReversed(undefined), false);
  assert.equal(isReversed({}), false);
  assert.equal(isReversed({ reversed: 'true' }), false);
  assert.equal(isReversed({ reversed: true }), true);
});

test('orientationOf distingue dorso, al derecho e invertida', () => {
  assert.equal(orientationOf({ faceUp: false, reversed: false }), 'back');
  assert.equal(orientationOf({ faceUp: false, reversed: true }), 'back');
  assert.equal(orientationOf({ faceUp: true, reversed: false }), 'upright');
  assert.equal(orientationOf({ faceUp: true, reversed: true }), 'reversed');
});

test('orientationAngleOf da 0 o 180 según reversed', () => {
  assert.equal(orientationAngleOf({ reversed: false }), 0);
  assert.equal(orientationAngleOf({ reversed: true }), 180);
});

test('toggleReversed no toca nada sin carta', () => {
  assert.equal(toggleReversed(null), false);
});

test('toggleReversed invierte el flag y avisa del cambio', () => {
  const card = { reversed: false };
  assert.equal(toggleReversed(card), true);
  assert.equal(card.reversed, true);
  assert.equal(toggleReversed(card), true);
  assert.equal(card.reversed, false);
});

test('isCrossedPosition reconoce las rotaciones giradas', () => {
  assert.equal(isCrossedPosition({ rotation: 0 }), false);
  assert.equal(isCrossedPosition({ rotation: 90 }), true);
  assert.equal(isCrossedPosition({ rotation: 180 }), false);
});

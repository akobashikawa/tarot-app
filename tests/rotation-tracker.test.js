import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRotationTracker } from '../public/js/core/orientation.js';

const at = (angle, radius = 100) => ({
  x: radius * Math.cos((angle * Math.PI) / 180),
  y: radius * Math.sin((angle * Math.PI) / 180),
});

const makeTracker = (overrides = {}) => {
  const calls = [];
  const tracker = createRotationTracker({
    hitTest: () => 'target',
    isTargetFaceUp: () => true,
    canStart: () => true,
    onLock: (target) => calls.push(['lock', target]),
    onPreview: (delta) => calls.push(['preview', Math.round(delta)]),
    onYield: () => calls.push(['yield']),
    onFinish: (finish) => calls.push(['finish', finish]),
    ...overrides,
  });
  return { tracker, calls };
};

const twoFingers = (tracker) => {
  tracker.begin(1, 0, 0);
  tracker.begin(2, 100, 0);
};

test('un solo dedo no arma ningún gesto', () => {
  const { tracker, calls } = makeTracker();
  tracker.begin(1, 0, 0);
  tracker.move(1, 40, 0);
  tracker.end(1);
  assert.deepEqual(calls, []);
});

test('sin objetivo bajo el primer dedo no se arma', () => {
  const { tracker, calls } = makeTracker({ hitTest: () => null });
  twoFingers(tracker);
  tracker.move(2, ...Object.values(at(70)));
  assert.deepEqual(calls, []);
});

test('por debajo de la zona muerta no se bloquea ni se previsualiza', () => {
  const { tracker, calls } = makeTracker();
  twoFingers(tracker);
  const point = at(5);
  tracker.move(2, point.x, point.y);
  tracker.end(2);
  assert.deepEqual(calls, []);
});

test('un pellizco del 10 % gana la intención y rinde el giro', () => {
  const { tracker, calls } = makeTracker();
  twoFingers(tracker);
  tracker.move(2, 110, 0);
  assert.deepEqual(calls, [['yield']]);
});

test('girar 70 grados bloquea, previsualiza y commitea al soltar', () => {
  const { tracker, calls } = makeTracker();
  twoFingers(tracker);
  const point = at(70);
  tracker.move(2, point.x, point.y);
  tracker.end(2);
  assert.deepEqual(calls, [['lock', 'target'], ['preview', 70], ['finish', { committed: true, delta: 70, target: 'target' }]]);
});

test('girar 30 grados previsualiza pero no commitea', () => {
  const { tracker, calls } = makeTracker();
  twoFingers(tracker);
  const point = at(30);
  tracker.move(2, point.x, point.y);
  tracker.end(2);
  const finish = calls.find(([kind]) => kind === 'finish');
  assert.equal(finish[1].committed, false);
});

test('un tercer dedo cancela el gesto sin avisar del fin', () => {
  const { tracker, calls } = makeTracker();
  twoFingers(tracker);
  tracker.begin(3, 50, 50);
  assert.equal(calls.some(([kind]) => kind === 'finish'), false);
  assert.equal(tracker.pointerCount(), 0);
});

test('reset deja el tracker inactivo y sin punteros', () => {
  const { tracker } = makeTracker();
  twoFingers(tracker);
  tracker.reset();
  assert.equal(tracker.pointerCount(), 0);
  assert.equal(tracker.isActive(), false);
});

test('canStart falso impide armar el gesto', () => {
  const { tracker, calls } = makeTracker({ canStart: () => false });
  twoFingers(tracker);
  const point = at(70);
  tracker.move(2, point.x, point.y);
  assert.deepEqual(calls, []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTimers } from '../public/js/core/timers.js';
import { createTapDetector, TAP_WINDOW_MS } from '../public/js/core/tap-detector.js';
import { createFakeClock } from './helpers/fake-clock.js';

const setup = (options = {}) => {
  const clock = createFakeClock();
  const timers = createTimers({
    schedule: clock.schedule,
    cancel: clock.cancel,
    repeat: clock.repeat,
    cancelRepeat: clock.cancelRepeat,
  });
  const calls = [];
  const detector = createTapDetector({
    timers,
    key: 'tap',
    onSingle: (target, context) => calls.push(['single', target, context]),
    onDouble: (target) => calls.push(['double', target]),
    onOther: (target, previous) => calls.push(['other', target, previous]),
    ...options,
  });
  return { clock, detector, calls };
};

test('la ventana por defecto es de 300 ms', () => {
  assert.equal(TAP_WINDOW_MS, 300);
});

test('un toque simple se aplaza hasta que vence la ventana', () => {
  const { clock, detector, calls } = setup();
  detector.register('a');
  clock.advance(299);
  assert.deepEqual(calls, []);
  clock.advance(1);
  assert.deepEqual(calls, [['single', 'a', null]]);
});

test('el doble sobre el mismo objetivo dispara al instante y cancela el simple', () => {
  const { clock, detector, calls } = setup();
  detector.register('a');
  clock.advance(100);
  detector.register('a');
  assert.deepEqual(calls, [['double', 'a']]);
  clock.advance(1000);
  assert.deepEqual(calls, [['double', 'a']]);
});

test('tocar otro objetivo avisa y reinicia la ventana', () => {
  const { clock, detector, calls } = setup();
  detector.register('a');
  clock.advance(50);
  detector.register('b');
  assert.deepEqual(calls, [['other', 'b', 'a']]);
  clock.advance(300);
  assert.deepEqual(calls, [['other', 'b', 'a'], ['single', 'b', null]]);
});

test('el contexto del registro llega al toque simple', () => {
  const { clock, detector, calls } = setup();
  detector.register('a', { wasSelected: true });
  clock.advance(300);
  assert.deepEqual(calls, [['single', 'a', { wasSelected: true }]]);
});

test('onDouble recibe el contexto del primer toque y los callbacks antiguos siguen funcionando', () => {
  const { clock, detector, calls } = setup({
    onDouble: (target, context) => calls.push(['double', target, context]),
  });
  detector.register('a', { wasSelected: false, faceUp: false });
  clock.advance(100);
  detector.register('a', { wasSelected: true, faceUp: true });
  assert.deepEqual(calls, [['double', 'a', { wasSelected: false, faceUp: false }]]);
  clock.advance(1000);
  assert.deepEqual(calls, [['double', 'a', { wasSelected: false, faceUp: false }]]);

  // El callback existente que solo declara `target` no se ve afectado.
  const legacy = setup();
  legacy.detector.register('b', { ignored: true });
  legacy.clock.advance(50);
  legacy.detector.register('b', { ignored: false });
  assert.deepEqual(legacy.calls, [['double', 'b']]);
});

test('un objetivo nulo cancela el pendiente', () => {
  const { clock, detector, calls } = setup();
  detector.register('a');
  detector.register(null);
  clock.advance(1000);
  assert.deepEqual(calls, []);
  assert.equal(detector.isPending(), false);
});

test('cancel descarta el pendiente y su ventana', () => {
  const { clock, detector, calls } = setup();
  detector.register('a');
  detector.cancel();
  clock.advance(1000);
  assert.deepEqual(calls, []);
  assert.equal(detector.pendingTarget(), null);
});

test('tras vencer, otro toque vuelve a armar en vez de contar como doble', () => {
  const { clock, detector, calls } = setup();
  detector.register('a');
  clock.advance(300);
  detector.register('a');
  clock.advance(300);
  assert.deepEqual(calls, [['single', 'a', null], ['single', 'a', null]]);
});

test('la ventana se puede configurar', () => {
  const { clock, detector, calls } = setup({ windowMs: 100 });
  detector.register('a');
  clock.advance(99);
  assert.deepEqual(calls, []);
  clock.advance(1);
  assert.deepEqual(calls, [['single', 'a', null]]);
});

test('isPending y pendingTarget describen el estado', () => {
  const { clock, detector } = setup();
  assert.equal(detector.isPending(), false);
  detector.register('a');
  assert.equal(detector.isPending(), true);
  assert.equal(detector.pendingTarget(), 'a');
  clock.advance(300);
  assert.equal(detector.isPending(), false);
  assert.equal(detector.pendingTarget(), null);
});

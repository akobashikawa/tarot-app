import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { createTimers } from '../public/js/core/timers.js';
import { createFakeClock } from './helpers/fake-clock.js';
import { createShuffleSession, SHUFFLE_LEAVE_MS } from '../public/js/ui/shuffle-session.js';

globalThis.Vue = Vue;

const setup = ({ cards, random = () => 0, reversed = false } = {}) => {
  const clock = createFakeClock();
  const timers = createTimers({
    schedule: clock.schedule,
    cancel: clock.cancel,
    repeat: clock.repeat,
    cancelRepeat: clock.cancelRepeat,
  });
  const deck = Vue.ref(cards ?? [
    { name: 'A', faceUp: false, reversed: false },
    { name: 'B', faceUp: false, reversed: false },
    { name: 'C', faceUp: false, reversed: false },
  ]);
  const reversedCards = Vue.ref(reversed);
  const isDragging = Vue.ref(false);
  const calls = { charge: 0 };
  const session = createShuffleSession({
    deck,
    reversedCards,
    timers,
    isDragging,
    random,
    onChargeComplete: () => { calls.charge += 1; },
  });
  return { clock, timers, deck, isDragging, calls, session };
};

test('la carga dura 2 s y entra en barajado con el primer tick', () => {
  const { clock, session, calls } = setup();
  session.begin();
  assert.equal(session.phase.value, 'charging');
  clock.advance(1999);
  assert.equal(session.phase.value, 'charging');
  assert.equal(calls.charge, 0);
  clock.advance(1);
  assert.equal(session.phase.value, 'shuffling');
  assert.equal(calls.charge, 1);
});

test('mientras baraja, el tick se repite cada segundo y sube la época', () => {
  const { clock, session } = setup();
  session.begin();
  clock.advance(2000);
  const epochAfterFirst = session.epoch.value;
  assert.equal(epochAfterFirst, 1);
  clock.advance(3000);
  assert.equal(session.epoch.value, epochAfterFirst + 3);
});

test('mover durante la carga cancela el gesto sin barajar', () => {
  const { clock, timers, session } = setup();
  session.begin();
  clock.advance(500);
  session.cancelCharge();
  assert.equal(session.phase.value, 'idle');
  assert.equal(timers.size(), 0);
  clock.advance(5000);
  assert.equal(session.phase.value, 'idle');
  assert.equal(session.epoch.value, 0);
});

test('soltar tras barajar cierra con la salida visual', () => {
  const { clock, session } = setup();
  session.begin();
  clock.advance(2000);
  session.stop();
  assert.equal(session.phase.value, 'idle');
  assert.equal(session.isShuffleLeaving.value, true);
  clock.advance(SHUFFLE_LEAVE_MS);
  assert.equal(session.isShuffleLeaving.value, false);
});

test('un arrastre en curso conserva la fase hasta soltar', () => {
  const { clock, session, isDragging } = setup();
  session.begin();
  clock.advance(2000);
  isDragging.value = true;
  session.stop();
  assert.equal(session.phase.value, 'shuffling');
  isDragging.value = false;
  session.stop(true);
  assert.equal(session.phase.value, 'idle');
});

test('el barajado protegido solo permuta las cartas boca abajo', () => {
  const { session } = setup();
  const cards = [
    { name: 'A', faceUp: true },
    { name: 'B', faceUp: false },
    { name: 'C', faceUp: false },
  ];
  const changed = session.shuffleUnprotected(cards);
  assert.equal(changed, true);
  assert.equal(cards[0].name, 'A');
  assert.deepEqual(cards.slice(1).map((c) => c.name).sort(), ['B', 'C']);
  const oneHidden = [{ name: 'A', faceUp: true }, { name: 'B', faceUp: false }];
  assert.equal(session.shuffleUnprotected(oneHidden), false);
});

test('la orientación solo toca cartas ocultas y respeta la preferencia', () => {
  const { session } = setup({ reversed: true, random: () => 0.2 });
  const cards = [
    { name: 'A', faceUp: true, reversed: false },
    { name: 'B', faceUp: false, reversed: false },
  ];
  session.applyOrientation(cards);
  assert.equal(cards[0].reversed, false);
  assert.equal(cards[1].reversed, true);
});

test('la tecla B emula al puntero y suelta sin cortar otros gestos', () => {
  const { clock, session, deck } = setup();
  session.startKeyboard();
  assert.equal(session.isKeyboardHeld(), true);
  assert.equal(session.phase.value, 'charging');
  session.clearKeyboardHold();
  assert.equal(session.isKeyboardHeld(), false);
  clock.advance(2000);
  assert.equal(session.phase.value, 'shuffling');
  session.stopKeyboard();
  assert.equal(session.phase.value, 'idle');

  deck.value = [];
  session.startKeyboard();
  assert.equal(session.phase.value, 'idle');
});

test('reset cancela todo y deja el gesto en reposo', () => {
  const { clock, timers, session } = setup();
  session.begin();
  clock.advance(2000);
  assert.ok(timers.size() > 0);
  session.reset();
  assert.equal(timers.size(), 0);
  assert.equal(session.phase.value, 'idle');
  assert.equal(session.isShuffleLeaving.value, false);
  assert.equal(session.isKeyboardHeld(), false);
});

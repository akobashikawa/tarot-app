import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { createTimers } from '../public/js/core/timers.js';
import { createFakeClock } from './helpers/fake-clock.js';
import {
  IDLE_HINT_DELAY_MS,
  shouldShowIdleHint,
} from '../public/js/core/idle-hint.js';
import { createIdleHintSession } from '../public/js/ui/idle-hint-session.js';

globalThis.Vue = Vue;

// Condiciones de una baraja intacta y quieta en la pantalla de la baraja
const quietDeck = () => ({
  isInviting: true,
  activeScreen: 'deck',
  isDeckBusy: false,
  isDragging: false,
  hasFreshReading: true,
  hintLearned: false,
});

const setupSession = () => {
  const clock = createFakeClock();
  const timers = createTimers({
    schedule: clock.schedule,
    cancel: clock.cancel,
    repeat: clock.repeat,
    cancelRepeat: clock.cancelRepeat,
  });
  const session = createIdleHintSession({ timers });
  return { clock, timers, session };
};

test('la regla muestra la pista solo con todas las condiciones', () => {
  assert.equal(shouldShowIdleHint(quietDeck()), true);
});

test('la regla no muestra la pista sin cualquiera de las condiciones', () => {
  const cases = [
    ['sin invitación de la sesión', { isInviting: false }],
    ['en otra pantalla', { activeScreen: 'spreads' }],
    ['con la baraja ocupada', { isDeckBusy: true }],
    ['con un arrastre en curso', { isDragging: true }],
    ['con la lectura empezada', { hasFreshReading: false }],
    ['con el gesto ya aprendido', { hintLearned: true }],
  ];
  for (const [name, patch] of cases) {
    assert.equal(shouldShowIdleHint({ ...quietDeck(), ...patch }), false, name);
  }
});

test('la regla no enciende la pista con valores ausentes', () => {
  assert.equal(shouldShowIdleHint({}), false);
});

test('la cuenta arma la pista a los 6 s exactos', () => {
  const { clock, session } = setupSession();
  assert.equal(session.isInviting.value, false);
  clock.advance(IDLE_HINT_DELAY_MS - 1);
  assert.equal(session.isInviting.value, false);
  clock.advance(1);
  assert.equal(session.isInviting.value, true);
});

test('la actividad apaga la pista y rearrma la cuenta', () => {
  const { clock, session } = setupSession();
  clock.advance(IDLE_HINT_DELAY_MS);
  assert.equal(session.isInviting.value, true);
  session.notifyActivity();
  assert.equal(session.isInviting.value, false);
  clock.advance(IDLE_HINT_DELAY_MS - 1);
  assert.equal(session.isInviting.value, false);
  clock.advance(1);
  assert.equal(session.isInviting.value, true);
});

test('aprender apaga la pista y no vuelve en la sesión', () => {
  const { clock, timers, session } = setupSession();
  clock.advance(IDLE_HINT_DELAY_MS);
  session.markLearned();
  assert.equal(session.hintLearned.value, true);
  assert.equal(session.isInviting.value, false);
  assert.equal(timers.has('idle-hint'), false);
  clock.advance(IDLE_HINT_DELAY_MS * 10);
  assert.equal(session.isInviting.value, false);
  // La actividad posterior tampoco rearma una cuenta sin propósito
  session.notifyActivity();
  assert.equal(timers.has('idle-hint'), false);
});

test('reset deja la sesión como al arrancar y vuelve a armar', () => {
  const { clock, timers, session } = setupSession();
  clock.advance(IDLE_HINT_DELAY_MS);
  session.markLearned();
  session.reset();
  assert.equal(session.hintLearned.value, false);
  assert.equal(session.isInviting.value, false);
  assert.equal(timers.has('idle-hint'), true);
  clock.advance(IDLE_HINT_DELAY_MS);
  assert.equal(session.isInviting.value, true);
});

test('reset también cancela una cuenta pendiente', () => {
  const { clock, timers, session } = setupSession();
  clock.advance(1000);
  session.reset();
  assert.equal(timers.has('idle-hint'), true);
  assert.equal(session.isInviting.value, false);
  clock.advance(IDLE_HINT_DELAY_MS);
  assert.equal(session.isInviting.value, true);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { nextTick } from 'vue';
import { createTimers } from '../public/js/core/timers.js';
import { createFakeClock } from './helpers/fake-clock.js';
import { createDeckAnimation } from '../public/js/ui/deck-animation.js';

globalThis.Vue = Vue;

const setup = () => {
  const clock = createFakeClock();
  const timers = createTimers({
    schedule: clock.schedule,
    cancel: clock.cancel,
    repeat: clock.repeat,
    cancelRepeat: clock.cancelRepeat,
  });
  const deck = Vue.ref([
    { name: 'A', faceUp: false },
    { name: 'B', faceUp: false },
    { name: 'C', faceUp: false },
  ]);
  const topCard = Vue.computed(() => deck.value[0]);
  const nextCard = Vue.computed(() => deck.value[1]);
  const direction = Vue.ref(null);
  const pointerX = Vue.ref(0);
  const pointerY = Vue.ref(0);
  const isDragging = Vue.ref(false);
  const isShuffling = Vue.computed(() => false);
  const cardWidth = Vue.ref(200);
  const cardHeight = Vue.ref(325);
  const lastPlacedCard = Vue.ref(null);
  const cardRef = Vue.ref(null);
  let turns = 0;
  const session = createDeckAnimation({
    deck,
    topCard,
    nextCard,
    lastPlacedCard,
    isDragging,
    isShuffling,
    pointerX,
    pointerY,
    direction,
    cardWidth,
    cardHeight,
    gestureCommand: () => null,
    turnDeckOver: () => { turns += 1; deck.value.reverse(); deck.value.forEach((card) => { card.faceUp = !card.faceUp; }); },
    timers,
    cardRef,
    viewportWidth: () => 800,
  });
  return {
    clock, timers, deck, direction, pointerX, pointerY, isDragging, lastPlacedCard, session,
    turns: () => turns,
  };
};

test('la salida mueve la cima y se cierra al vencer el respaldo', async () => {
  const { clock, session } = setup();
  session.startExit({ x: -500, y: 0 });
  assert.equal(session.isExiting.value, true);
  assert.equal(session.slideX.value, -500);
  assert.equal(session.noTransition.value, false);
  clock.advance(650);
  assert.equal(session.isExiting.value, false);
  assert.equal(session.slideX.value, 0);
  assert.equal(session.noTransition.value, true);
  await nextTick();
  assert.equal(session.noTransition.value, false);
});

test('la entrada desde la izquierda se recorta y se limpia al terminar', async () => {
  const { clock, session } = setup();
  session.startIncoming({ x: -300, y: 0 }, { fromLeft: true });
  assert.equal(session.isIncoming.value, true);
  assert.equal(session.incomingClipped.value, true);
  assert.equal(session.slideX.value, -300);
  await nextTick();
  clock.advance(20);
  assert.equal(session.incomingOffset.value.x, 0);
  clock.advance(700);
  assert.equal(session.isIncoming.value, false);
  assert.equal(session.incomingClipped.value, false);
});

test('el giro intercambia la baraja en el canto y termina solo', () => {
  const { clock, session, turns, deck } = setup();
  const before = deck.value.map((card) => card.name).join('');
  session.turn();
  assert.equal(session.isTurningDeck.value, true);
  assert.equal(session.stackTransform.value, 'rotateY(90deg)');
  clock.advance(199);
  assert.equal(turns(), 0);
  clock.advance(1);
  assert.equal(turns(), 1);
  assert.equal(deck.value.map((card) => card.name).join(''), [...before].reverse().join(''));
  clock.advance(400);
  assert.equal(session.isTurningDeck.value, false);
  assert.equal(session.turnAngle.value, 0);
});

test('las vistas previas dependen del gesto y de la baraja', () => {
  const { session, direction, isDragging, pointerX, lastPlacedCard } = setup();
  direction.value = { kind: 'cardinal', side: 'right' };
  isDragging.value = true;
  pointerX.value = 50;
  assert.equal(session.previewingIncoming.value, true);
  assert.equal(session.incomingPreviewX.value, Math.min(0, 50 - 200 - 8));
  direction.value = { kind: 'cardinal', side: 'bottom' };
  lastPlacedCard.value = { name: 'X', faceUp: true };
  assert.equal(session.previewingReturn.value, true);
  assert.equal(session.underCard.value.name, 'B');
});

test('reset apaga todo, cancela los temporizadores y recoloca sin transición', async () => {
  const { clock, timers, session } = setup();
  session.startExit({ x: -500, y: 0 });
  session.startIncoming({ x: -300, y: 0 }, { fromLeft: true });
  session.turn();
  assert.ok(timers.size() > 0);
  session.reset();
  assert.equal(timers.size(), 0);
  assert.equal(session.isExiting.value, false);
  assert.equal(session.isIncoming.value, false);
  assert.equal(session.isTurningDeck.value, false);
  assert.equal(session.incomingClipped.value, false);
  assert.equal(session.stackNoTransition.value, false);
  assert.equal(session.noTransition.value, true);
  assert.equal(session.turnAngle.value, 0);
  await nextTick();
  assert.equal(session.noTransition.value, false);
  clock.advance(1000);
  assert.equal(session.isExiting.value, false);
});

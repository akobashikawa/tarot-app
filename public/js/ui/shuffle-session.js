// Sesión de barajado (SPEC 39/47): carga de 2 s, tick de 1 s, salida visual y
// barajado protegido (solo cartas boca abajo). Posee su estado, sus
// temporizadores y su `reset()`.
//
// Depende de la reactividad de Vue del global; el azar entra inyectado para
// que las pruebas sean deterministas. La permutación y la regla de
// orientación viven en core/deck-order.js, compartidas con el barajado
// inicial de SPEC 58.

import { resolveHiddenOrientation, shuffleCards } from '../core/deck-order.js';

export const SHUFFLE_CHARGE_MS = 2000;
export const SHUFFLE_TURN_MS = 1000;
export const SHUFFLE_LEAVE_MS = 300;

export const createShuffleSession = ({
  deck,
  reversedCards,
  timers,
  isDragging,
  onChargeComplete = () => {},
  random = Math.random,
}) => {
  const { ref, computed } = globalThis.Vue;

  const phase = ref('idle'); // 'idle' | 'charging' | 'shuffling'
  const epoch = ref(0);
  const isShuffleLeaving = ref(false);
  const isShuffling = computed(() => phase.value === 'shuffling');
  let keyboardHeld = false;

  // Resuelve la orientación de las cartas ocultas; las que ya están boca
  // arriba conservan su orientación visible (SPEC 29). La regla vive en
  // core/deck-order.js y la comparte el barajado inicial (SPEC 58).
  const applyOrientation = (cards) => {
    resolveHiddenOrientation(cards, { reversedCards: reversedCards.value, random });
  };

  // Fisher-Yates puro sobre una lista de cartas (SPEC 39/58).
  const shuffle = (cards) => {
    shuffleCards(cards, random);
  };

  // Permuta solo las cartas boca abajo entre sus propias posiciones. Las
  // boca arriba conservan posición y orientación. Devuelve si hubo cambio
  // real de orden (el pulso se enciende una vez por cambio).
  const shuffleUnprotected = (cards) => {
    const indices = [];
    for (let i = 0; i < cards.length; i++) if (!cards[i].faceUp) indices.push(i);
    if (indices.length < 2) return false;
    const before = indices.map((i) => cards[i]);
    const subset = before.slice();
    shuffle(subset);
    const changed = subset.some((card, k) => card !== before[k]);
    indices.forEach((idx, k) => { cards[idx] = subset[k]; });
    return changed;
  };

  // Un tick del barajado real: orienta las ocultas y permuta ese subconjunto.
  const tick = () => {
    applyOrientation(deck.value);
    if (shuffleUnprotected(deck.value)) epoch.value += 1;
  };

  const clearLeave = () => {
    timers.stop('shuffle-leave');
    isShuffleLeaving.value = false;
  };
  const leave = () => {
    timers.stop('shuffle-leave');
    isShuffleLeaving.value = true;
    timers.after('shuffle-leave', SHUFFLE_LEAVE_MS, () => {
      isShuffleLeaving.value = false;
    });
  };

  // Cierre de la fase de barajado con la salida visual de 300 ms.
  const exit = () => {
    if (phase.value !== 'shuffling') return;
    phase.value = 'idle';
    leave();
  };

  // Carga: crece y se separa sin girar; a los 2 s permuta y arranca el tick.
  const begin = () => {
    timers.stop('shuffle-charge');
    clearLeave();
    timers.stop('shuffle-tick');
    phase.value = 'charging';
    timers.after('shuffle-charge', SHUFFLE_CHARGE_MS, () => {
      // Un toque largo deja de ser un toque (SPEC 39).
      onChargeComplete();
      tick();
      phase.value = 'shuffling';
      timers.every('shuffle-tick', SHUFFLE_TURN_MS, tick);
    });
  };

  // Detiene la carga y el tick. Sin `force`, un arrastre en curso conserva
  // `shuffling` hasta que su `end` lea la dirección (orden crítico SPEC 39).
  const stop = (force = false) => {
    timers.stop('shuffle-charge');
    timers.stop('shuffle-tick');
    if (!force && isDragging.value) return;
    if (phase.value === 'shuffling') exit();
    else phase.value = 'idle';
  };

  // Solo cancela los relojes; la fase la cierra quien corresponda.
  const halt = () => {
    timers.stop('shuffle-charge');
    timers.stop('shuffle-tick');
  };

  // Mover el puntero más de la tolerancia durante la carga cancela el gesto.
  const cancelCharge = () => {
    if (phase.value !== 'charging') return;
    timers.stop('shuffle-charge');
    phase.value = 'idle';
  };

  const startKeyboard = () => {
    if (deck.value.length === 0) return;
    keyboardHeld = true;
    begin();
  };
  const stopKeyboard = () => {
    keyboardHeld = false;
    stop();
  };
  const clearKeyboardHold = () => { keyboardHeld = false; };

  // Reinicio: cancela todo y vuelve a reposo sin animación de salida.
  const reset = () => {
    timers.stop('shuffle-charge');
    timers.stop('shuffle-tick');
    timers.stop('shuffle-leave');
    keyboardHeld = false;
    phase.value = 'idle';
    isShuffleLeaving.value = false;
  };

  return {
    phase,
    epoch,
    isShuffleLeaving,
    isShuffling,
    isKeyboardHeld: () => keyboardHeld,
    begin,
    stop,
    halt,
    exit,
    cancelCharge,
    startKeyboard,
    stopKeyboard,
    clearKeyboardHold,
    reset,
    tick,
    applyOrientation,
    shuffleUnprotected,
  };
};

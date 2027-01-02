// Sesión de la pista de inactividad (SPEC 57/47): posee la cuenta atrás
// de IDLE_HINT_DELAY_MS, el estado `inviting` y la marca de gesto
// aprendido. Cualquier entrada la apaga y rearma; el reset la deja como
// al arrancar.
//
// Depende de la reactividad de Vue del global; el reloj entra inyectado
// (createTimers) para que las pruebas usen un reloj falso.

import { IDLE_HINT_DELAY_MS } from '../core/idle-hint.js';

export const createIdleHintSession = ({ timers }) => {
  const { ref } = globalThis.Vue;

  const isInviting = ref(false);
  const hintLearned = ref(false);

  const arm = () => {
    // Con el gesto aprendido no hay nada que enseñar: la cuenta no corre.
    if (hintLearned.value) return;
    timers.after('idle-hint', IDLE_HINT_DELAY_MS, () => {
      isInviting.value = true;
    });
  };

  // Cualquier entrada (tecla, toque, arrastre, cambio de pantalla) apaga
  // la pista y vuelve a armar la cuenta.
  const notifyActivity = () => {
    isInviting.value = false;
    arm();
  };

  // La primera esquina completada arrastrando el puntero enseña el gesto:
  // la pista no vuelve por el resto de la sesión.
  const markLearned = () => {
    hintLearned.value = true;
    isInviting.value = false;
    timers.stop('idle-hint');
  };

  // Reinicio de la lectura (SPEC 47): sin pista y sin marca, cuenta nueva.
  const reset = () => {
    timers.stop('idle-hint');
    isInviting.value = false;
    hintLearned.value = false;
    arm();
  };

  arm();

  return { isInviting, hintLearned, notifyActivity, markLearned, reset };
};

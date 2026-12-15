// Sesión de overlays (SPEC 23/25/30/47): modo enfoque, pestillo de revelado y
// aviso de estado. Efímera y no persistente.
//
// `reset()` no toca el enfoque a propósito: reiniciar la partida no debe
// cambiar lo que el usuario está viendo.

export const createOverlaysSession = (deps) => {
  const { ref, computed } = globalThis.Vue;

  const overlaysHidden = ref(false);
  const overlayStatus = ref('');
  // Pestillo de revelado: solo pasa a true, nunca vuelve a false durante la
  // sesión; ocultar lo lleva `overlaysHidden`.
  const spreadStripRevealed = ref(false);

  // Alternancia global: si no hay nada visible (modo enfoque o franja sin
  // revelar en el mazo), muestra; si hay algo visible, oculta. En el mazo,
  // mostrar activa también el revelado de la franja.
  const overlaysAreHidden = computed(() =>
    overlaysHidden.value ||
    (deps.activeScreen.value === 'deck' && !spreadStripRevealed.value));

  const toggle = () => {
    if (overlaysAreHidden.value) {
      overlaysHidden.value = false;
      if (deps.activeScreen.value === 'deck') spreadStripRevealed.value = true;
      overlayStatus.value = 'Franjas visibles';
    } else {
      overlaysHidden.value = true;
      overlayStatus.value = 'Franjas ocultas';
    }
  };
  // `S` muestra (idempotente); `Esc` oculta (idempotente).
  const show = () => {
    if (overlaysAreHidden.value) toggle();
  };
  const hide = () => {
    if (!overlaysAreHidden.value) toggle();
  };

  // Colocar una carta en la tirada (SPEC 49): si la franja está permitida
  // por las preferencias, sale del modo enfoque y se revela; con la
  // preferencia apagada no toca ni el enfoque ni el pestillo.
  const revealOnPlacement = () => {
    if (!deps.showSpreadStrip.value) return;
    overlaysHidden.value = false;
    spreadStripRevealed.value = true;
  };

  const spreadStripVisible = computed(() =>
    deps.showSpreadStrip.value &&
    !overlaysHidden.value &&
    spreadStripRevealed.value);

  const reset = () => {};

  return {
    overlaysHidden,
    overlayStatus,
    spreadStripRevealed,
    overlaysAreHidden,
    spreadStripVisible,
    toggle,
    show,
    hide,
    revealOnPlacement,
    reset,
  };
};

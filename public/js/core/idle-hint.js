// Pista de inactividad del puntero (SPEC 57): la regla que decide cuándo
// se ve la pista que enseña a arrastrar el puntero a una esquina.
//
// Puro: sin Vue ni DOM, para que las pruebas decidan la regla sin
// navegador. El estado no vive aquí: la sesión (ui/idle-hint-session.js)
// posee la cuenta atrás y la marca de gesto aprendido, y la app le pasa
// sus condiciones reactivas. Así «cuándo» queda en un solo sitio.

export const IDLE_HINT_DELAY_MS = 6000;

// Decide si la pista debe verse. `isInviting` viene de la sesión (ya pasó
// el tiempo sin acción); el resto son condiciones de la app: solo en la
// pantalla de la baraja, sin animación bloqueante ni arrastre, con la
// lectura sin empezar y sin esquina completada con el puntero en la
// sesión. Los booleanos llegan tal cual de la app: solo `=== true/false`
// explícitos, sin coerción, para que un undefined nunca encienda la pista.
export const shouldShowIdleHint = ({
  isInviting,
  activeScreen,
  isDeckBusy,
  isDragging,
  hasFreshReading,
  hintLearned,
}) =>
  isInviting === true &&
  activeScreen === 'deck' &&
  isDeckBusy !== true &&
  isDragging !== true &&
  hasFreshReading === true &&
  hintLearned !== true;

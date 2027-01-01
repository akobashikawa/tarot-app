// Sesión de animación de la baraja (SPEC 26/47): salida de la cima, entrada de la
// carta del fondo o devuelta, y giro de página. Posee su estado, sus
// temporizadores y su `reset()`.
//
// Las dependencias entran como getters perezosos: la sesión se crea antes de
// que existan los refs de gesto (`direction`, `cardWidth`…), pero solo los lee
// al pintar o al ejecutar un gesto. Usa la reactividad de Vue del global,
// igual que el resto de `ui/`.

export const createDeckAnimation = (deps) => {
  const { ref, computed, nextTick } = globalThis.Vue;
  const { timers } = deps;

  const noTransition = ref(false);
  // Salida: la cima sigue su camino fuera de la pantalla (izquierda o arriba).
  const isExiting = ref(false);
  const exitOffset = ref({ x: 0, y: 0 });
  // Entrada: la carta del fondo (gesto derecha) o la devuelta (abajo).
  const isIncoming = ref(false);
  const incomingOffset = ref({ x: 0, y: 0 });
  const incomingFromLeft = ref(false);
  // Giro de página: rotateY hasta el canto, intercambio y vuelta.
  const isTurningDeck = ref(false);
  const turnAngle = ref(0);
  const stackNoTransition = ref(false);
  const outgoingCard = ref(null);
  const viewportHeight = ref(globalThis.window?.innerHeight ?? 0);
  let turnToken = 0;

  const INCOMING_GAP = 8; // px para que quede oculta también su sombra
  const RETURN_GAP = 40;

  const rightGesture = computed(() => {
    const gesture = deps.direction.value;
    return !!(gesture && gesture.kind === 'cardinal' && gesture.side === 'right');
  });
  const downGesture = computed(() => {
    const gesture = deps.direction.value;
    return !!(gesture && gesture.kind === 'cardinal' && gesture.side === 'bottom');
  });

  // Carta que asoma debajo de la cima visible: durante la salida es la nueva
  // cima; en reposo y durante el arrastre, la siguiente de la baraja.
  const underCard = computed(() => (isExiting.value ? deps.topCard.value : deps.nextCard.value));

  // 0 = dorso; 180 = cara. La saliente conserva la orientación con la que
  // inició la salida (SPEC 26).
  const flipAngle = computed(() => {
    if (isExiting.value) return outgoingCard.value?.faceUp ? 180 : 0;
    return deps.topCard.value?.faceUp ? 180 : 0;
  });

  const slideX = computed(() => {
    if (isIncoming.value) return incomingOffset.value.x;
    if (isExiting.value) return exitOffset.value.x;
    const gesture = deps.direction.value;
    return (gesture && gesture.kind === 'cardinal' && gesture.side === 'left')
      ? deps.pointerX.value : 0;
  });
  const slideY = computed(() => {
    if (isIncoming.value) return incomingOffset.value.y;
    if (isExiting.value) return exitOffset.value.y;
    const gesture = deps.direction.value;
    return (gesture && gesture.kind === 'cardinal' && gesture.side === 'top')
      ? deps.pointerY.value : 0;
  });

  // Vista previa de la carta del fondo al arrastrar a la derecha (SPEC 26).
  const previewingIncoming = computed(() =>
    deps.isDragging.value && rightGesture.value && deps.deck.value.length > 1);
  const incomingPreviewHiddenX = computed(() =>
    -((deps.cardWidth.value || deps.viewportWidth()) + INCOMING_GAP));
  const incomingPreviewX = computed(() => {
    if (!previewingIncoming.value) return incomingPreviewHiddenX.value;
    return Math.min(0, deps.pointerX.value - deps.cardWidth.value - INCOMING_GAP);
  });
  // Durante la entrada desde la izquierda la cima se recorta en la pila para
  // que el relevo con la vista previa no muestre la parte oculta.
  const incomingClipped = computed(() => isIncoming.value && incomingFromLeft.value);

  // Vista previa de la carta devuelta al arrastrar abajo (SPEC 26): baja
  // desde el borde superior mientras la baraja desciende para recibirla.
  const previewingReturn = computed(() =>
    deps.isDragging.value && downGesture.value && !!deps.lastPlacedCard.value);
  const stackTopY = computed(() =>
    Math.max(0, (viewportHeight.value - (deps.cardHeight.value || 0)) / 2));
  const incomingReturnHiddenY = computed(() =>
    -((deps.cardHeight.value || viewportHeight.value) + stackTopY.value + RETURN_GAP));
  const incomingReturnY = computed(() => {
    if (!previewingReturn.value) return incomingReturnHiddenY.value;
    return Math.min(0, deps.pointerY.value - deps.cardHeight.value - stackTopY.value - RETURN_GAP);
  });

  // La baraja entera se desplaza con la esquina de volteo o el gesto abajo.
  const stackTransform = computed(() => {
    if (isTurningDeck.value) return `rotateY(${turnAngle.value}deg)`;
    const gesture = deps.direction.value;
    if (gesture && deps.gestureCommand(gesture) === 'turnDeck') {
      return `translate(${deps.pointerX.value * 0.25}px, ${deps.pointerY.value * 0.25}px)`;
    }
    if (gesture && gesture.kind === 'cardinal' && gesture.side === 'bottom') {
      return `translate(0, ${deps.pointerY.value * 0.25}px)`;
    }
    return 'translate(0, 0)';
  });

  // Cierre de la salida y de la entrada. Además del transitionend, un
  // temporizador de respaldo evita que la app quede bloqueada si el
  // navegador no dispara la transición.
  const finishExit = () => {
    timers.stop('exit-fallback');
    if (!isExiting.value) return;
    noTransition.value = true;
    isExiting.value = false; // el deslizamiento vuelve a 0: recolocada al centro
    nextTick(() => {
      // Fuerza el recálculo con la transición desactivada y luego reactívala.
      if (deps.cardRef.value) void deps.cardRef.value.offsetHeight;
      noTransition.value = false;
    });
  };
  const startExit = (offset) => {
    timers.stop('exit-fallback');
    isExiting.value = true;
    exitOffset.value = offset;
    timers.after('exit-fallback', 650, finishExit);
  };
  const finishIncoming = () => {
    timers.stop('incoming-fallback');
    if (!isIncoming.value) return;
    isIncoming.value = false;
    incomingOffset.value = { x: 0, y: 0 };
    incomingFromLeft.value = false;
  };
  const startIncoming = (offset, { fromLeft = false } = {}) => {
    timers.stop('incoming-fallback');
    isIncoming.value = true;
    incomingFromLeft.value = fromLeft;
    noTransition.value = true;
    incomingOffset.value = offset;
    nextTick(() => {
      if (deps.cardRef.value) void deps.cardRef.value.offsetHeight;
      // Dejar pintar la posición fuera de pantalla antes de activar la
      // transición: si se cambia en el mismo frame, la carta aparece en el
      // centro sin animarse.
      timers.after('incoming-settle', 20, () => {
        noTransition.value = false;
        incomingOffset.value = { x: 0, y: 0 };
      });
    });
    timers.after('incoming-fallback', 700, finishIncoming);
  };

  // Giro de página (SPEC 26): gira hasta el canto, intercambia los datos en
  // ese punto y vuelve desde el canto opuesto.
  const turn = () => {
    if (isTurningDeck.value || isExiting.value || isIncoming.value || deps.isShuffling.value) return;
    const token = ++turnToken;
    isTurningDeck.value = true;
    stackNoTransition.value = false;
    turnAngle.value = 90;
    timers.after('turn-edge', 200, () => {
      if (token !== turnToken) return;
      // El intercambio (orden y caras) ocurre en el canto, de perfil: la cima
      // se recoloca sin transición para que no quede un segundo volteo.
      deps.turnDeckOver();
      stackNoTransition.value = true;
      turnAngle.value = -90;
      timers.after('turn-swap', 20, () => {
        if (token !== turnToken) return;
        stackNoTransition.value = false;
        turnAngle.value = 0;
        timers.after('turn-end', 200, () => {
          if (token !== turnToken) return;
          isTurningDeck.value = false;
          turnAngle.value = 0;
        });
      });
    });
  };

  // Cuando la cima termina de salir, se recoloca en el centro sin transición;
  // cuando termina de entrar la carta del fondo o la devuelta, se limpia.
  const onTransitionEnd = (event) => {
    if (event.propertyName !== 'transform') return;
    if (isIncoming.value) {
      finishIncoming();
      return;
    }
    if (!isExiting.value) return;
    finishExit();
  };

  // Reinicio de la partida: cancela respaldos, apaga las animaciones y
  // recoloca la cima sin transición.
  const reset = () => {
    for (const key of [
      'exit-fallback', 'incoming-fallback', 'incoming-settle',
      'turn-edge', 'turn-swap', 'turn-end',
    ]) {
      timers.stop(key);
    }
    noTransition.value = true;
    isExiting.value = false;
    isIncoming.value = false;
    incomingOffset.value = { x: 0, y: 0 };
    incomingFromLeft.value = false;
    turnToken++;
    isTurningDeck.value = false;
    turnAngle.value = 0;
    stackNoTransition.value = false;
    exitOffset.value = { x: 0, y: 0 };
    outgoingCard.value = null;
    nextTick(() => {
      if (deps.cardRef.value) void deps.cardRef.value.offsetHeight;
      noTransition.value = false;
    });
  };

  return {
    noTransition,
    isExiting,
    exitOffset,
    isIncoming,
    incomingOffset,
    isTurningDeck,
    turnAngle,
    stackNoTransition,
    outgoingCard,
    viewportHeight,
    flipAngle,
    slideX,
    slideY,
    underCard,
    previewingIncoming,
    incomingPreviewX,
    incomingClipped,
    previewingReturn,
    incomingReturnY,
    stackTransform,
    startExit,
    finishExit,
    startIncoming,
    finishIncoming,
    turn,
    onTransitionEnd,
    reset,
  };
};

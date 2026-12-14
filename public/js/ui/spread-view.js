// Sesión de la vista de tiradas (SPEC 06/07/47): zoom, pan, pellizco, rueda
// y ajuste inicial. Posee su estado, su lienzo y su `reset()`.
//
// Las dependencias que todavía no existen (slots, toques y tracker de giro)
// entran como getters perezosos; los handlers solo las leen al ejecutar un
// gesto. Usa la reactividad de Vue del global.

export const createSpreadView = (deps) => {
  const { ref, nextTick } = globalThis.Vue;

  const zoom = ref(1); // escala de la vista: mínima que encaja, hasta 3
  const pan = ref({ x: 0, y: 0 }); // px, respecto al centro
  const shouldFitView = ref(deps.spread.value.id !== 'three-cards');
  // Referencia al elemento DOM del lienzo (para medir los límites).
  const canvasRef = ref(null);

  // Límites del contenido sin escalar, en px respecto al centro de la vista,
  // medidos del DOM; null con la pantalla oculta.
  const getSpreadBounds = () => {
    const canvas = canvasRef.value;
    if (!canvas || !canvas.offsetWidth) return null;
    const canvasCenterX = canvas.offsetWidth / 2;
    const canvasCenterY = canvas.offsetHeight / 2;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const slot of canvas.querySelectorAll('.slot')) {
      const centerX = slot.offsetLeft - canvasCenterX;
      const centerY = slot.offsetTop - canvasCenterY;
      const label = slot.querySelector('.label');
      // Una posición girada acuesta su hueco y su carta sobre el centro.
      const isRotated = slot.classList.contains('crossed');
      const halfWidth = isRotated ? slot.offsetHeight / 2 : slot.offsetWidth / 2;
      const halfHeight = isRotated ? slot.offsetWidth / 2 : slot.offsetHeight / 2;
      const labelTop = centerY - slot.offsetHeight / 2 + label.offsetTop;
      const labelBottom = labelTop + label.offsetHeight;
      minX = Math.min(minX, centerX - halfWidth);
      maxX = Math.max(maxX, centerX + halfWidth);
      minY = Math.min(minY, centerY - halfHeight, labelTop);
      maxY = Math.max(maxY, centerY + halfHeight, labelBottom);
    }
    return { minX, maxX, minY, maxY };
  };

  // Fija el desplazamiento limitándolo a los límites del contenido: si cabe
  // en un eje, ese eje queda centrado.
  const setPan = (nextPan) => {
    const bounds = getSpreadBounds();
    if (!bounds) return; // pantalla oculta: sin límites
    const scale = zoom.value;
    const clampAxis = (min, max, size, value) => {
      if (scale * (max - min) <= size) return -scale * (min + max) / 2;
      const lowerBound = size / 2 - scale * max;
      const upperBound = -size / 2 - scale * min;
      return Math.min(upperBound, Math.max(lowerBound, value));
    };
    pan.value = {
      x: clampAxis(bounds.minX, bounds.maxX, deps.viewportWidth(), nextPan.x),
      y: clampAxis(bounds.minY, bounds.maxY, deps.viewportHeight(), nextPan.y),
    };
  };

  // Zoom mínimo: el que encaja la tirada completa; con la pantalla oculta se
  // conserva el zoom actual como suelo.
  const getMinZoom = () => {
    const bounds = getSpreadBounds();
    if (!bounds) return zoom.value;
    return Math.min(deps.viewportWidth() / (bounds.maxX - bounds.minX),
                    deps.viewportHeight() / (bounds.maxY - bounds.minY));
  };

  // Zoom al mínimo que encaja (sin pasar de 3×) y desplazamiento centrado.
  const fitViewToSpread = () => {
    if (!getSpreadBounds()) return false;
    zoom.value = Math.min(3, getMinZoom());
    setPan({ x: 0, y: 0 });
    return true;
  };

  // Programa el ajuste para después del pintado; un token descarta los
  // ajustes viejos cuando coinciden una entrada y un cambio de tirada.
  let fitViewToken = 0;
  const scheduleFitView = () => {
    const token = ++fitViewToken;
    nextTick(() => {
      if (token !== fitViewToken) return;
      if (deps.activeScreen.value !== 'spreads') return;
      if (shouldFitView.value && fitViewToSpread()) {
        shouldFitView.value = false;
      } else {
        setPan(pan.value);
      }
    });
  };

  // Escala anclada a un punto: el contenido bajo el ancla sigue bajo ella.
  const zoomTo = (nextZoom, anchor) => {
    const scale = Math.min(3, Math.max(getMinZoom(), nextZoom));
    const anchorOffset = {
      x: anchor.x - deps.viewportWidth() / 2,
      y: anchor.y - deps.viewportHeight() / 2,
    };
    const ratio = scale / zoom.value;
    const nextPan = {
      x: anchorOffset.x + ratio * (pan.value.x - anchorOffset.x),
      y: anchorOffset.y + ratio * (pan.value.y - anchorOffset.y),
    };
    zoom.value = scale;
    setPan(nextPan);
  };

  // Rueda: ~10 % por tick hacia el cursor, con preventDefault.
  const onWheel = (event) => {
    event.preventDefault();
    zoomTo(zoom.value * (event.deltaY < 0 ? 1.1 : 1 / 1.1),
            { x: event.clientX, y: event.clientY });
  };

  // Punteros activos y pellizco en curso (internos, no reactivos).
  const viewPointers = new Map();
  let pinch = null; // { distance, zoom } al empezar el pellizco

  const onPointerDown = (event) => {
    if (event.target.closest('.back-button, .copy-button, .spreads-actions')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    viewPointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      slot: deps.findSlotAt(event.clientX, event.clientY),
      isCanceled: false,
    });
    deps.rotationTracker.begin(event.pointerId, event.clientX, event.clientY);
    if (viewPointers.size === 2) {
      const [firstPointer, secondPointer] = [...viewPointers.values()];
      pinch = {
        distance: Math.hypot(firstPointer.x - secondPointer.x, firstPointer.y - secondPointer.y),
        zoom: zoom.value,
      };
      // Un segundo puntero invalida el toque de todos.
      for (const pointer of viewPointers.values()) pointer.isCanceled = true;
      deps.clearPendingTap();
    } else if (viewPointers.size > 2) {
      pinch = null; // un tercer puntero cancela el pellizco
    }
  };

  const onPointerMove = (event) => {
    if (!viewPointers.has(event.pointerId)) return;
    const previousPointer = viewPointers.get(event.pointerId);
    const dx = event.clientX - previousPointer.x;
    const dy = event.clientY - previousPointer.y;
    previousPointer.x = event.clientX;
    previousPointer.y = event.clientY;
    // Giro vs pellizco: mientras el tracker está armado, zoom y pan esperan.
    deps.rotationTracker.move(event.pointerId, event.clientX, event.clientY);
    if (deps.rotationTracker.isActive()) return;
    // Superar la tolerancia (~10 px) convierte el gesto en arrastre.
    if (!previousPointer.isCanceled &&
        Math.hypot(event.clientX - previousPointer.startX, event.clientY - previousPointer.startY) > 10) {
      previousPointer.isCanceled = true;
      deps.clearPendingTap();
    }
    if (pinch && viewPointers.size === 2) {
      const [firstPointer, secondPointer] = [...viewPointers.values()];
      const distance = Math.hypot(firstPointer.x - secondPointer.x, firstPointer.y - secondPointer.y);
      const midpoint = {
        x: (firstPointer.x + secondPointer.x) / 2,
        y: (firstPointer.y + secondPointer.y) / 2,
      };
      zoomTo(pinch.zoom * (distance / pinch.distance), midpoint);
      return;
    }
    if (viewPointers.size === 1) {
      setPan({ x: pan.value.x + dx, y: pan.value.y + dy });
    }
  };

  const onPointerUp = (event) => {
    deps.rotationTracker.end(event.pointerId);
    const pointerInfo = viewPointers.get(event.pointerId);
    viewPointers.delete(event.pointerId);
    if (viewPointers.size < 2) pinch = null;
    // Toque válido: sobre un hueco, sin arrastre ni pellizco.
    if (event.type === 'pointerup' && pointerInfo && !pointerInfo.isCanceled &&
        viewPointers.size === 0) {
      if (pointerInfo.slot) deps.registerTap(pointerInfo.slot);
      else deps.toggleOverlays();
    }
  };

  // El pellizco gana el gesto de giro: retoma desde la distancia actual.
  const rebasePinch = () => {
    const [first, second] = [...viewPointers.values()];
    if (!first || !second) return;
    pinch = {
      distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
      zoom: zoom.value,
    };
  };

  // Reinicio de la lectura: descarta punteros y pellizco y deja pendiente el
  // ajuste para la próxima entrada a la pantalla.
  const reset = () => {
    fitViewToken++;
    viewPointers.clear();
    pinch = null;
    shouldFitView.value = true;
  };

  return {
    zoom,
    pan,
    canvasRef,
    getSpreadBounds,
    setPan,
    getMinZoom,
    fitViewToSpread,
    scheduleFitView,
    zoomTo,
    onWheel,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    rebasePinch,
    reset,
  };
};

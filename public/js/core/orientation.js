// Orientación y gesto de rotación (SPEC 26/29/40): funciones puras y la FSM
// de dos punteros. Sin Vue y sin DOM.

// Orientación de una carta (SPEC 26/29): dorso, al derecho o invertida.
// `reversed` es independiente de `faceUp` y solo se ve con la cara. Son
// funciones puras: las usan el estado de Vue y la copia Markdown.
export const isReversed = (card) => card?.reversed === true;
export const orientationOf = (card) =>
  !card?.faceUp ? 'back' : isReversed(card) ? 'reversed' : 'upright';

// Orientación manual (SPEC 40): la carta sigue teniendo dos posiciones
// (0°/180°) y `reversed` es la única fuente de verdad. `toggleReversed`
// devuelve si hubo cambio para que el pulso no se dispare en un no-op.
export const orientationAngleOf = (card) => isReversed(card) ? 180 : 0;
export const toggleReversed = (card) => {
  if (!card) return false;
  card.reversed = !card.reversed;
  return true;
};

// Gesto de rotación de dos dedos (SPEC 40): geometría y FSM puras, sin
// Vue. Reconoce giro o pellizco por intención y avisa por callbacks; la
// vista previa y el pulso viven en el componente.
export const ROTATE_LOCK_DEG = 12;       // deadzone: por debajo manda el pellizco
export const ROTATE_COMMIT_DEG = 60;     // giro mínimo para invertir al soltar
export const ROTATE_SNAP_MS = 160;       // asentado tras el commit
export const ROTATE_RETURN_MS = 300;     // vuelta si no se alcanza el commit
export const ROTATE_TAP_TOLERANCE = 10;  // misma tolerancia que el resto de toques
export const ROTATE_SCALE_INTENT = 0.08; // 8 % de pellizco ya es intención de zoom

export const createRotationTracker = ({
  hitTest,        // (x, y) -> objetivo bajo el puntero, o null
  isTargetFaceUp, // (objetivo) -> el gesto solo manipula caras visibles
  canStart,       // () -> el primer dedo todavía puede empezar un giro
  onLock,         // (objetivo) -> el gesto se bloqueó como giro
  onPreview,      // (delta) -> ángulo acumulado, sin la base de la carta
  onYield,        // () -> el pellizco gana y el giro se rinde
  onFinish,       // ({ committed, delta, target }) -> fin del gesto
}) => {
  const pointers = new Map(); // pointerId -> { x, y, startX, startY }
  let state = 'idle'; // idle | armed | candidate | locked | yielded
  let target = null;
  let startDistance = 0;
  let lastAngle = 0;
  let delta = 0;

  const angleBetween = () => {
    const [first, second] = [...pointers.values()];
    return Math.atan2(second.y - first.y, second.x - first.x) * 180 / Math.PI;
  };
  const distanceBetween = () => {
    const [first, second] = [...pointers.values()];
    return Math.hypot(second.x - first.x, second.y - first.y);
  };
  // Desenrolla el ángulo a (-180, 180] para que cruzar el eje no sume 360°
  const normalizeDeg = (deg) => ((deg + 540) % 360) - 180;

  const reset = () => {
    pointers.clear();
    state = 'idle';
    target = null;
    delta = 0;
  };

  // Cierra un gesto bloqueado; sin bloqueo solo limpia y no avisa.
  const finish = (committed) => {
    if (state !== 'locked') {
      reset();
      return;
    }
    const finished = { committed, delta, target };
    reset();
    onFinish(finished);
  };

  return {
    begin(id, x, y) {
      // Un tercer puntero cancela el gesto sin commit.
      if (pointers.size >= 2) {
        finish(false);
        return;
      }
      pointers.set(id, { x, y, startX: x, startY: y });
      if (pointers.size === 1) {
        if (!canStart()) return;
        const hit = hitTest(x, y);
        if (!hit || !isTargetFaceUp(hit)) return;
        target = hit;
        state = 'armed';
        return;
      }
      if (state !== 'armed') return;
      // El primer dedo ya se movió: el gesto es un arrastre, no un giro.
      const [first] = [...pointers.values()];
      if (Math.hypot(first.x - first.startX, first.y - first.startY) > ROTATE_TAP_TOLERANCE) {
        state = 'idle';
        target = null;
        return;
      }
      // El segundo dedo debe caer sobre el mismo objetivo.
      if (hitTest(x, y) !== target) {
        state = 'idle';
        target = null;
        return;
      }
      startDistance = Math.max(1, distanceBetween());
      lastAngle = angleBetween();
      delta = 0;
      state = 'candidate';
    },

    move(id, x, y) {
      const pointer = pointers.get(id);
      if (!pointer) return;
      pointer.x = x;
      pointer.y = y;
      if ((state !== 'candidate' && state !== 'locked') || pointers.size !== 2) return;

      const angle = angleBetween();
      delta += normalizeDeg(angle - lastAngle);
      lastAngle = angle;

      if (state === 'candidate') {
        const angleScore = Math.abs(delta) / ROTATE_LOCK_DEG;
        const scaleScore = Math.abs(distanceBetween() / startDistance - 1) / ROTATE_SCALE_INTENT;
        if (Math.max(angleScore, scaleScore) < 1) return;
        if (scaleScore >= angleScore) {
          // Gana el pellizco: el giro no se reintenta hasta levantar los dedos.
          state = 'yielded';
          if (onYield) onYield();
          return;
        }
        state = 'locked';
        onLock(target);
      }
      onPreview(delta);
    },

    end(id) {
      pointers.delete(id);
      if (state === 'locked' && pointers.size < 2) {
        finish(Math.abs(delta) >= ROTATE_COMMIT_DEG);
        return;
      }
      if (state !== 'locked') {
        state = 'idle';
        target = null;
      }
    },

    reset,
    pointerCount: () => pointers.size,
    isActive: () => state === 'candidate' || state === 'locked',
  };
};

// Una posición con rotación no vertical (SPEC 08) se marca como
// cruzada: su carta, cuando la tenga, se dibuja girada y los límites
// del contenido reservan su ancho; el hueco y la etiqueta no se giran
export const isCrossedPosition = (position) => position.rotation % 180 !== 0;

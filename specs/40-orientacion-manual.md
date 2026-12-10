# SPEC 40 — Orientación manual de la carta

> **Estado:** Implementado
> **Depende de:** SPEC 06, 07, 14, 17, 26, 27, 29, 31, 32, 35, 38, 39
> **Fecha:** 2026-12-09
> **Objetivo:** Permitir invertir manualmente una carta (0°/180°) con la tecla `R`
> y con un gesto de rotación de dos dedos, con vista previa durante el gesto y un
> pulso luminoso de confirmación, sin añadir estado, persistencia ni contratos
> nuevos.

> **Nota:** hoy `reversed` solo lo escribe el barajado (SPEC 29). Esta spec
> añade el segundo escritor (la persona) reutilizando el mismo campo. Sustituye
> cualquier idea de ángulo libre: la carta sigue teniendo dos orientaciones.

## Por qué existe este spec

El modelo ya distingue `faceUp` (dorso/cara) de `reversed` (derecha/invertida), y
todo lo que depende de la orientación —copia Markdown, variante inicial de la
descripción, mini-carta de la franja, posiciones cruzadas— lee `reversed`. Pero
la única forma de invertir una carta es barajar, y eso decide al azar y solo
sobre las cartas boca abajo.

En una lectura real, invertir una carta es un acto deliberado: se gira la carta
que se tiene delante. La tecla `R` cubre el escritorio y el gesto de dos dedos
cubre el móvil, donde no hay teclado. El pulso de borde no es decoración: es el
único feedback cuando la carta objetivo está boca abajo y la rotación no se ve.

## Alcance

**In:**

- Un único escritor de orientación: `toggleReversed(card)` sobre el campo
  `reversed` existente; sin ángulo nuevo, sin campo nuevo, sin persistencia.
- Tecla `R` en el mazo (cima) y en la tirada (posición seleccionada), declarada
  en `KEYMAPS`, con etiqueta en `COMMAND_LABELS` y tono `deck` en
  `COMMAND_TONES`.
- Gesto de rotación de dos dedos con vista previa continua y commit discreto:
  - mazo: ambos dedos dentro del rect de `cardRef`;
  - tiradas: ambos dedos dentro de la carta de la posición **seleccionada** y
    **boca arriba**.
- Arbitraje por intención frente al pellizco de zoom de SPEC 06: un gesto se
  bloquea como giro o como zoom y no cambia de modo hasta levantar los dedos.
- Objetivo boca abajo: `R` invierte (y pulsa); el gesto no captura.
- Pulso luminoso de borde por cada inversión efectiva, hermano del pulso del
  barajado (SPEC 39): en la pila y en la carta colocada.
- Constantes compartidas y estado de gesto efímero, limpiado por
  `restartGame`, `blur` y cambio de pantalla.
- Actualizar `README.md`, `AGENTS.md` y los comentarios de las secciones
  tocadas.

**Fuera de alcance:**

- Rotación libre o ángulos intermedios (tercera orientación).
- Persistir la orientación o el estado de juego.
- Invertir cartas que no sean la cima o la posición seleccionada.
- Cambiar el barajado, el doble toque, el arrastre, el pellizco o el zoom.
- Botones nuevos en la UI; el comando solo se expone por teclado y gesto.
- Administrador, contratos JSON, `tarot:settings:v1`, `specs/.spec-config.yml`.
- Tests automatizados (el repo no tiene toolchain; matriz manual abajo).

## Modelo de datos

```js
// La orientación sigue siendo un booleano (SPEC 29): no hay ángulo persistido.
const orientationAngleOf = (card) => isReversed(card) ? 180 : 0;

// Único escritor; devuelve true solo si hubo cambio (controla el pulso).
const toggleReversed = (card) => {
  if (!card) return false;
  card.reversed = !card.reversed;
  return true;
};

// Comandos (mismo bus que el resto, SPEC 31/34)
const commands = {
  // ...
  invertTopCard: {
    run: () => toggleCardOrientation(topCard.value, { scope: 'deck' }),
    guarded: true, queueable: false,
  },
  invertSelectedCard: {
    run: () => toggleCardOrientation(selectedPosition.value?.card, {
      scope: 'position',
      position: selectedPosition.value,
    }),
    guarded: false, queueable: false,
  },
};

const toggleCardOrientation = (card, target) => {
  if (!toggleReversed(card)) return false; // sin carta o sin cambio: sin pulso
  pulseOrientation(target);
  return true;
};
```

Teclado y tono:

```js
const KEYMAPS = {
  deck: {
    // ...
    KeyR: 'invertTopCard',
  },
  spreads: {
    // ...
    KeyR: 'invertSelectedCard',
  },
};

const COMMAND_LABELS = {
  // ...
  invertTopCard: 'Invertir la cima',
  invertSelectedCard: 'Invertir la carta seleccionada',
};

const COMMAND_TONES = {
  // ...
  invertTopCard: 'deck',
  invertSelectedCard: 'deck',
};
```

Gesto: un tracker puro compartido por las dos pantallas, sin Vue dentro.

```js
const ROTATE_LOCK_DEG = 12;      // deadzone: por debajo manda el pellizco/arrastre
const ROTATE_COMMIT_DEG = 60;    // giro mínimo para invertir al soltar
const ROTATE_SNAP_MS = 160;      // asentado tras el commit
const ROTATE_RETURN_MS = 300;    // vuelta si no se alcanza el commit
const ROTATE_TAP_TOLERANCE = 10; // misma tolerancia que el resto de toques
const ORIENTATION_PULSE_MS = 180; // igual que `.shuffle-pulse`

createRotationTracker({
  hitTest(x, y),      // objetivo bajo el segundo dedo, o null
  isTargetFaceUp(),   // el gesto solo manipula caras visibles
  onPreview(angle),   // null = retirar la vista previa
  onCommit(),         // dispatch('invertTopCard' | 'invertSelectedCard')
  onCancel(),
});
// -> { begin(id, x, y), move(id, x, y), end(id), cancel(), reset(), pointerCount() }
```

Vista previa y pulso:

```js
// null = reposo (manda la clase .is-reversed); número = preview del gesto
const orientationPreview = ref(null); // { scope, position, angle }
let orientationPreviewTimer = null;

const orientationPulse = ref(null); // { token, scope, position } | null
let orientationToken = 0;
const pulseOrientation = ({ scope, position = null }) => {
  orientationPulse.value = { token: ++orientationToken, scope, position };
};
```

## Comportamiento

### Teclado

| Pantalla | Tecla | Objetivo | Guarda |
| --- | --- | --- | --- |
| mazo | `R` | `deck[0]` (cima, boca arriba o abajo) | `guarded: true`, `queueable: false` |
| tirada | `R` | `selectedPosition.card` (cara o dorso) | `guarded: false`, `queueable: false` |
| administrador | `R` | nada | — |

- Sin selección o con la posición vacía, `R` en la tirada no hace nada y no
  pulsa.
- `Ctrl`/`Cmd` + `R` no se intercepta: `onKeyDown` sale por modificadores antes
  de resolver `KEYMAPS` (recarga del navegador intacta).
- No se encola: un gesto o una tecla ya terminaron; invertir «más tarde» sería
  un cambio de estado a destiempo (misma decisión que `flipTopCard`).
- La ayuda de «Ajustes» se regenera desde `KEYMAPS`: `R` aparece sola en las dos
  pantallas.

### Gesto de dos dedos

Objetivo:

- mazo: ambos punteros dentro del `getBoundingClientRect()` de `cardRef` (el
  puntero superpuesto también cuenta: está dentro del rect);
- tiradas: ambos punteros dentro de `.slot.selected .placed-card` y
  `selectedPosition.card.faceUp === true`. Si no se cumple, el gesto no se
  forma y el pellizco/arrastre siguen como hoy.

FSM y eventos:

| Evento | Desde | Efecto |
| --- | --- | --- |
| `pointerdown` 1.º | `idle` | `armed` si el objetivo es válido y visible |
| `pointerdown` 2.º | `armed` | `candidate` si cae en el mismo objetivo; si no, `idle` |
| `move` | `candidate` | `angleScore = abs(Δangle) / 12°`, `scaleScore = abs(scale − 1) / 0.08`; gana el mayor cuando ≥ 1 |
| `move` | `locked` | `preview = base + Δangle` (desenrollado) |
| `up` / `cancel` | `locked` | `abs(Δangle) ≥ 60°` → commit; si no, retorno |
| `up` / `cancel` | `armed` / `candidate` | `idle`, sin efecto |
| 3.er puntero | cualquiera | `idle`, sin commit |
| `blur` / cambio de pantalla / `restartGame` | cualquiera | `idle`, sin commit |

Reglas:

- Ángulo desenrollado: `atan2` normalizado a (−180, 180] y acumulado, para que
  cruzar el eje no produzca un salto de 360°.
- Una vez bloqueado como giro, el gesto no vuelve al zoom; si gana el zoom, el
  tracker se declara derrotado y no lo reintenta hasta levantar los dedos.
- Un solo toggle por gesto: girar 400° no invierte cuatro veces.
- Commit: el preview se asienta en el ángulo final (base + 180) durante
  `ROTATE_SNAP_MS` y después se retira; la clase `.is-reversed` pinta el mismo
  ángulo, así que no hay parpadeo. Cancelación: `ROTATE_RETURN_MS` hasta base.
- Con `prefers-reduced-motion` no hay asentado ni retorno animado: commit y
  cancelación son instantáneos.

### Integración con los gestos existentes

- **Mazo / Interact.js:** con la rotación activa, los `listeners.start/move/end`
  del `draggable` ignoran el evento, `isDragging` queda en `false` y
  `pointerX/pointerY` vuelven a 0. El segundo `pointerdown` no reinicia la
  carga del barajado (SPEC 39) y la cancela, igual que un movimiento > 10 px.
- **Tiradas / pellizco:** el tracker se alimenta de los mismos
  `pointerdown/move/up` de `viewPointers`; cuando gana el zoom, el pellizco
  existente sigue sin cambios. Un segundo puntero ya invalida el toque doble
  (SPEC 07), así que no hay interacción con `registerTap`.
- **Arrastre en curso:** si el primer dedo ya superó la tolerancia de 10 px, la
  rotación no arranca; el gesto es un arrastre y se respeta.
- **`isDeckBusy`:** los comandos del mazo se descartan durante salida, entrada,
  giro o barajado, sin encolar.
- **Barajado posterior:** `applyDeckOrientation` sigue escribiendo `reversed`
  solo en cartas boca abajo. Una cima invertida a mano y boca arriba sobrevive
  al barajado; boca abajo, se re-resuelve. Es el comportamiento físico
  esperado y no se cambia.
- **Reset:** `restartGame` limpia `orientationPreview`, su temporizador, el
  tracker y `orientationPulse`. `hasGameStateToLose` ya detecta `reversed` en
  el mazo y las cartas colocadas.

### Presentación

- El preview se aplica **solo en la cara** (`transform: rotateY(180deg)
  rotate(Xdeg)`), nunca en el contenedor: `.card` y `.rotated-card` llevan
  `preserve-3d` y rotarlos giraría también el dorso. El binding inline existe
  solo mientras hay preview; en reposo manda la regla CSS de SPEC 29.
- La rotación de posición (`position.rotation`, 90° en cruzadas) sigue en
  `.rotated-card`: el toggle suma 180° relativos a la posición.
- Pulso: `.orientation-pulse` con la misma geometría y animación de 180 ms que
  `.shuffle-pulse` (SPEC 39), `pointer-events: none`, `aria-hidden`, clave
  `orientationPulse.token` para reiniciar la animación sin timers.
  - mazo: dentro de `.stack`;
  - tiradas: dentro de `.rotated-card` de la posición afectada (el `::before`
    del slot no sirve para las cruzadas: su caja vertical es invisible).
- Tokens `--orientation-pulse-edge` / `--orientation-pulse-glow` en `:root`,
  con los valores de `--shuffle-pulse-edge` / `--shuffle-pulse-glow`: un solo
  color, dos nombres semánticos.
- `prefers-reduced-motion` desactiva el pulso, como ya hace con el del barajado;
  el cambio de estado sigue siendo visible en la carta, la descripción y la
  franja de debug.
- Sin cambios de `z-index`: el pulso vive dentro del contexto de la carta; no
  necesita capa propia.

## Plan de implementación

1. **Comando, tecla y pulso en el mazo.**
   `toggleReversed`, `toggleCardOrientation`, `orientationPulse`, los dos ids,
   `KeyR` en `KEYMAPS`, etiquetas y tono. Prueba manual: `R` invierte la cima
   (con cara y con dorso), pulsa una vez por cambio, no hace nada durante
   animaciones, `Ctrl`/`Cmd` + `R` recarga, y la ayuda lista `R`.
2. **Tracker en el mazo.**
   Factory puro, `ORIENTATION_*`, preview sobre `.card .face`, commit/retorno,
   guardas de Interact, cancelación del barajado y limpieza en
   `restartGame`/`blur`. Prueba manual: dos dedos giran con preview, 60° invierte,
   menos vuelve, 3 dedos cancelan, un arrastre previo gana, el barajado no se
   dispara.
3. **Tracker en tiradas y pulso del hueco.**
   Objetivo = posición seleccionada boca arriba, arbitraje por intención con el
   pellizco, preview sobre `.placed-card .face`, pulso dentro de
   `.rotated-card`, `KeyR` con `selectedPosition`. Prueba manual: el zoom del
   tapete sigue funcionando, el giro solo captura la seleccionada, el pulso se
   dibuja bien en posiciones cruzadas.
4. **Pulido y documentación.**
   `prefers-reduced-motion`, limpieza de temporizadores, comentarios,
   `README.md`, `AGENTS.md`, matriz manual completa. Prueba manual: sin timers
   vivos tras reset/cambio de pantalla; Markdown, descripción y franja reflejan
   la orientación sin código extra.

## Criterios de aceptación

- [x] `R` invierte la cima en el mazo y la carta de la posición seleccionada en
      la tirada; con posición vacía o sin selección no hace nada.
- [x] `R` funciona con la carta boca arriba y boca abajo; en el segundo caso el
      pulso es el feedback visible.
- [x] `R` aparece en la ayuda de «Ajustes» en las dos pantallas y en la franja
      de debug como último comando.
- [x] `Ctrl`/`Cmd` + `R` no se intercepta y recarga el navegador.
- [x] Dos dedos sobre la cima boca arriba muestran preview a partir de 12° y
      invierten a partir de 60°; por debajo, la carta vuelve.
- [x] Lo mismo sobre la carta seleccionada boca arriba; el pellizco normal
      sobre el tapete sigue haciendo zoom.
- [x] El gesto no arranca con carta boca abajo, con `isDeckBusy`, con arrastre
      ya iniciado ni con más de dos punteros.
- [x] El segundo dedo cancela la carga del barajado y no la reinicia.
- [x] Cada inversión efectiva produce exactamente un pulso de borde; un `R`
      sin cambio no pulsa.
- [x] El pulso se dibuja sobre el contorno real de una posición cruzada.
- [x] La copia Markdown marca `· Invertida` y `[Al derecho: …]`, y la
      descripción arranca en `description-inverted`, sin código nuevo.
- [x] `restartGame`, `blur` y el cambio de pantalla no dejan preview, pulso ni
      temporizadores vivos.
- [x] Con `prefers-reduced-motion` no hay asentado, retorno ni pulso animado.
- [x] `localStorage`, los contratos JSON y los mazos/tiradas no cambian.

## Pruebas manuales

| Caso | Resultado esperado |
| --- | --- |
| `R` con cima boca arriba / abajo | Invierte y pulsa una vez |
| `R` dos veces | Vuelve al estado inicial |
| `R` durante salida, entrada, giro o barajado | Nada (sin encolar) |
| Dos dedos en la cima, giro 30° | Preview y retorno |
| Dos dedos en la cima, giro 90° | Commit, asentado y pulso |
| Dos dedos en el tapete de tiradas | Zoom normal |
| Dos dedos en la carta seleccionada, gesto dominante de zoom | Zoom normal |
| Dos dedos en una carta no seleccionada | No captura |
| Dos dedos sobre carta boca abajo | No captura |
| 3.er dedo a mitad de giro | Cancela sin invertir |
| Posición cruzada invertida | Carta girada 180° relativa a la posición; pulso sobre el contorno acotado |
| Barajar tras invertir una cima boca arriba | Conserva la inversión |
| Reset con carta invertida | Confirma y limpia todo |
| `prefers-reduced-motion` | Cambios instantáneos, sin pulso |

## Decisiones

- **Sí:** invertir, no girar libre (decisión del usuario): `reversed` es la
  orientación y no se añade un tercer estado.
- **Sí:** snap 0/180 con preview continuo (decisión del usuario); el gesto es
  manipulación directa, no un slider.
- **Sí:** en tiradas, bloqueo por intención y solo sobre la posición
  seleccionada boca arriba (decisión del usuario); así el pellizco de zoom
  sigue disponible y no hay ambigüedad con huecos solapados.
- **Sí:** `R` funciona también boca abajo; el gesto no (decisión del usuario):
  la tecla es un comando, el gesto necesita ver el objeto.
- **Sí:** pulso de borde por inversión, igual que el del barajado (decisión del
  usuario): cubre el caso boca abajo y confirma el commit.
- **Sí:** un toggle por gesto: predecible y fácil de explicar.
- **Sí:** `queueable: false` en los dos comandos: invertir después de una
  animación sería un cambio fuera de contexto.
- **Sí:** preview sobre la cara, no sobre el contenedor 3D: el dorso no debe
  girar y la composición con `faceUp` se mantiene.
- **Sí:** la selección de la tirada es el objetivo del comando y del gesto: un
  solo modelo mental, y el anillo de SPEC 32/38 ya señala el objetivo.
- **No:** giro libre, persistencia, botones nuevos, rotación de cartas no
  seleccionadas, `gesturable` de Interact.js (se mezcla con el `draggable` del
  mismo elemento y perdemos el arbitraje).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Confundir giro con pellizco | Deadzone de 12°, puntuaciones normalizadas, bloqueo único por gesto y reintento solo al levantar los dedos |
| Interact inicia un arrastre con el primer dedo | Guardas en `start/move/end`, `isDragging = false` y offsets a 0 al bloquear el giro |
| Dos `down` reinician la carga del barajado | `pointerCount() > 1` impide `beginShuffleGesture`; el segundo dedo cancela la carga |
| Doble giro por CSS + inline | El preview inline solo existe durante el gesto y se retira en el ángulo final; la clase pinta el mismo valor |
| Pulso invisible o torcido en cruzadas | El pulso vive dentro de `.rotated-card`, no en la caja vertical del slot |
| Temporizadores huérfanos | `restartGame`, `blur` y cambio de pantalla limpian preview, pulso y tracker |
| `R` sin efecto aparente boca abajo | El pulso y la franja de debug confirman el cambio |
| Movimiento reducido sin feedback | La carta, la descripción y la franja siguen reflejando el estado; el pulso se desactiva como en SPEC 39 |
| Regresión en el zoom de tiradas | El criterio exige que el pellizco sobre el tapete y sobre cartas no seleccionadas siga siendo zoom puro |

## Lo que **no** está en este spec

- Rotación libre, ángulos intermedios o una tercera orientación.
- Persistencia de la orientación o del estado de juego.
- Invertir cartas distintas de la cima o de la posición seleccionada.
- Cambiar el barajado, el doble toque, el arrastre, el pellizco o el zoom.
- Botones nuevos de orientación en la UI.
- Administrador, mazos, tiradas, contratos JSON y `specs/.spec-config.yml`.
- Tests automatizados: la verificación es la matriz manual de arriba.

Cada uno de esos puntos, si llega, va en su propio spec.

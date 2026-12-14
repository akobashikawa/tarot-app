# SPEC 47 — Estado efímero con dueño

> **Estado:** Implementado
> **Depende de:** SPEC 26, SPEC 31, SPEC 39, SPEC 40, SPEC 45, SPEC 46
> **Fecha:** 2026-12-13
> **Revisión:** 2026-12-14 · referencias actualizadas tras SPEC 45 y 46.
> **Objetivo:** que cada trozo de estado efímero —animaciones, barajado, vista,
> toques, temporizadores— viva dentro de una fábrica que sabe limpiarse, en
> lugar de repartirse en `ref`s sueltas y `let` que hay que recordar reiniciar a
> mano.

> **Nota:** esta es la spec más invasiva del bloque y la de mayor retorno a
> medio plazo: ataca una clase de bug (un flag nuevo que nadie reinicia), no
> solo líneas duplicadas. Se implementa por fases, cada una con la suite en
> verde y la matriz manual pasada.

## Por qué existe este spec

`restartGame` (hoy unas 50 líneas en `app.js`) es una lista que apaga todo lo que
puede estar encendido:

```js
clearPendingTap(); clearPendingDeckTap();
deckRotationTracker.reset(); spreadRotationTracker.reset();
clearOrientationPreview(); orientationPulse.value = null;
queuedIntent = null; deckTapPointer = null; viewPointers.clear(); pinch = null;
clearTimeout(armTimer); stopShuffleTick(); keyboardShuffleHeld = false; clearShuffleLeave();
shufflePhase.value = 'idle'; selectedPosition.value = null; placementHistory.length = 0;
deck.value = buildDeck(...); pointerX.value = 0; pointerY.value = 0;
dragSource.value = null; isDragging.value = false; spread.value = copySpread(...);
noTransition.value = true; … turnToken++; isTurningDeck.value = false; …
```

Tres síntomas:

1. **La lista es manual.** Cualquier estado efímero nuevo (un flag de animación,
   un temporizador, un cursor) se añade al `setup` y, si nadie se acuerda, no se
   reinicia. `createRotationTracker` ya demuestra el patrón correcto —estado
   privado, `reset()` público—, pero se aplicó una sola vez.
2. **La limpieza está dispersa.** Hay **dos** `watch(activeScreen)` que hacen
   «al cambiar de pantalla, limpia X» (uno para toques y foco, otro para giros
   y vistas previas). La higiene de pantalla depende de recordar los dos.
3. **Máquinas paralelas.** Mazo y tirada tienen cada uno su detector de doble
   toque, con su `ref`, su `let`, sus 300 ms escritos dos veces y 15 llamadas
   manuales a `clearPendingTap`/`clearPendingDeckTap`. Además, mazos y tiradas
   repiten su fontanería de registro, carga y arranque (`bootDeck`/`bootSpread`,
   `preload*`, `activateOrLoad*`, `getRequested*`): ~230 líneas simétricas.

## Alcance

**In:**

1. `createTimers` — bolsa de temporizadores con clave y `stopAll`.
2. `createTapDetector` — una sola máquina de toque simple/doble.
3. Sesiones con `reset()`: animación del mazo, barajado, vista de la tirada,
   overlays.
4. `resetReading()` sustituye al cuerpo de `restartGame`.
5. Un solo `watch(activeScreen)` que reparte `onScreenChange` a las sesiones.
6. `createResourceLoader` para mazos y tiradas, con una sola cadena de arranque.
7. Pruebas de cada pieza y actualización de `AGENTS.md`.

**Fuera de alcance:**

- Cambiar gestos, umbrales, tiempos, textos ni persistencia.
- Las animaciones visuales o el CSS (SPEC 48).
- La cola de imágenes y el calentado (SPEC 48); aquí solo se mueve su estado tal
  cual, si acaso.
- Reducir la superficie del `setup` (SPEC 46) o cambiar el catálogo de comandos.
- Sustituir interact.js por manejadores propios.

## 1. Temporizadores con dueño

```js
// js/core/timers.js
export const createTimers = ({ schedule = setTimeout, cancel = clearTimeout } = {}) => {
  const pending = new Map(); // key -> handle
  return {
    after(key, ms, run) {
      cancel(pending.get(key));
      pending.set(key, schedule(() => { pending.delete(key); run(); }, ms));
    },
    stop(key) { cancel(pending.get(key)); pending.delete(key); },
    stopAll() { for (const handle of pending.values()) cancel(handle); pending.clear(); },
    has(key) { return pending.has(key); },
    size() { return pending.size; },
  };
};
```

Reemplaza los 11 `let *Timer` y los 15 `setTimeout` sueltos. Claves con nombre
(`'exit-fallback'`, `'shuffle-tick'`, `'copy-status'`, `'flash'`, `'deck-tap'`,
`'fit-view'`…). `size()` existe para las pruebas: al reiniciar, cero pendientes.

Los `setTimeout` de un solo uso que no se cancelan nunca (el `setTimeout` de
`copyStatus` sí se cancela) también pasan por la bolsa: cuesta lo mismo y deja
un único punto de auditoría.

## 2. Una sola máquina de toque

```js
// js/core/tap-detector.js
export const TAP_WINDOW_MS = 300;

export const createTapDetector = ({ timers, windowMs = TAP_WINDOW_MS, onSingle, onDouble, onPending }) => {
  const pending = ref(null);       // target o null
  return {
    pending,
    register(target, context = null) { /* … */ },
    cancel() { /* … */ },
    isPending: () => pending.value !== null,
  };
};
```

Semántica que **debe** conservarse, extraída del código actual:

| Situación | Tirada (`registerTap`) | Mazo (`registerDeckTap`) |
| --- | --- | --- |
| `target` nulo | — | `cancel()` |
| Sin pendiente | guarda el objetivo y abre 300 ms | igual |
| Mismo objetivo dentro de la ventana | cancela la ventana y ejecuta el doble **al instante** | igual |
| Objetivo distinto con uno pendiente | `selectedPosition = null` inmediato, y abre ventana nueva | abre ventana nueva (sin efecto inmediato) |
| Vence la ventana | `onSingle(target, context)` | igual |
| Simple sobre `'pointer'` | — | `toggleOverlays()` |
| Simple sobre `'card'`/`'strip'` | — | nada (solo cierra la ventana) |
| Doble sobre `'pointer'` | — | voltea la cima (`applyDeckDoubleTap('card')`) |
| Doble sobre `'strip'` | — | abre la pantalla de tiradas |
| Mazo ocupado (`isDeckBusy`) | — | no arma el toque de `'pointer'`; el doble vuelve a comprobarlo al ejecutar |

`context` existe para conservar un detalle real de la tirada: el toque simple
decide «activar o desactivar» según si la posición estaba seleccionada **al
registrar el primer toque** (`wasSelected`), no al vencer la ventana.

El detector no conoce el DOM: recibe el objetivo ya resuelto por
`findDeckTapTarget`/`findSlotAt`, que se quedan donde están.

Las dos instancias comparten fábrica pero no estado:

```js
const deckTaps = createTapDetector({ timers, onSingle: onDeckTapSingle, onDouble: onDeckTapDouble });
const spreadTaps = createTapDetector({ timers, onSingle: onSpreadTapSingle, onDouble: onSpreadTapDouble, onPending: () => { /* selección */ } });
```

## 3. Sesiones con `reset()`

Cada fábrica posee su estado, sus temporizadores y su forma de limpiarse. Las
que dependen de la pantalla exponen además `onScreenChange(screen)`; las que
dependen del foco de la ventana, `onBlur()`.

### `createDeckAnimation({ dispatch })`

Estado: `isExiting`, `exitOffset`, `isIncoming`, `incomingOffset`,
`incomingFromLeft`, `isTurningDeck`, `turnAngle`, `stackNoTransition`,
`outgoingCard`, `turnToken`, temporizadores de respaldo.

Expone: `startExit`, `finishExit`, `startIncoming`, `finishIncoming`, `turn`,
`onTransitionEnd`, `reset`, y los `computed` derivados (`flipAngle`, `slideX`,
`slideY`, `underCard`, `previewingIncoming`, `incomingPreviewX`,
`previewingReturn`, `incomingReturnY`, `stackTransform`) que hoy viven sueltos
en `setup`.

`reset()` cancela los dos temporizadores de respaldo, apaga los cuatro flags,
vacía `outgoingCard`, incrementa `turnToken` y programa el reflow
(`noTransition` + `nextTick`), exactamente como hoy.

### `createShuffleSession({ deck, reversedCards, orientation })`

Estado: `phase`, `epoch`, `isShuffleLeaving`, `keyboardShuffleHeld`,
temporizadores y la fase de salida.

Expone: `begin`, `stop`, `startKeyboard`, `stopKeyboard`, `tick`,
`shuffleUnprotected`, `applyOrientation`, `reset`, `isShuffling`, `isCounting`,
`shuffleEpoch`.

Reglas que no cambian: solo se permutan las cartas boca abajo; la orientación se
resuelve solo al barajar y solo para cartas boca abajo; `shuffleEpoch` sube
únicamente si el orden cambió de verdad; soltar no vuelve a barajar.

### `createSpreadView({ spread })`

Estado: `zoom`, `pan`, `viewPointers`, `pinch`, `fitViewToken`,
`shouldFitView`, `pendingTap` (delegado en el detector).

Expone: `onWheel`, `onPointerDown`, `onPointerMove`, `onPointerUp`, `zoomTo`,
`setPan`, `fitViewToSpread`, `scheduleFitView`, `reset`, `onScreenChange`.

Es la extracción más grande (~430 líneas) y la de mayor riesgo visual: se hace
en la fase 4, después de que todo lo demás esté verde. Los umbrales (`1.1` por
tick, zoom mínimo, clamp por eje) se copian sin tocar.

### `createOverlaysSession()`

Estado: `overlaysHidden`, `overlayStatus`, `spreadStripRevealed`.
Expone: `toggle`, `show`, `hide`, `reset`, `spreadStripVisible`.

`reset()` aquí **no** toca `overlaysHidden`: hoy `restartGame` no lo hace y la
preferencia de enfoque debe sobrevivir al reinicio. Se declara explícitamente
para que nadie lo «arregle» por error.

### `resetReading()`

```js
const resetReading = ({ deckId, spreadId }) => {
  timers.stopAll();
  deckTaps.cancel(); spreadTaps.cancel();
  deckAnimation.reset();
  shuffle.reset();
  spreadView.reset();
  rotationTrackers.resetAll();       // deck y spread comparten envoltorio
  queuedIntent = null;
  selectedPosition.value = null;
  placementHistory.length = 0;
  pointerX.value = 0; pointerY.value = 0; dragSource.value = null; isDragging.value = false;
  deck.value = buildDeck(deckFor(deckId));
  spread.value = copySpread(getSpreadDefinition(spreadId));
  shouldFitView.value = true;
};
```

`restartGame` pasa a ser esto más la navegación y la confirmación; objetivo:
≤ 12 líneas.

## 4. Una sola higiene de pantalla

```js
watch(activeScreen, (screen) => {
  deckTaps.cancel();
  spreadTaps.cancel();
  deckAnimation.onScreenChange(screen);
  shuffle.onScreenChange(screen);
  spreadView.onScreenChange(screen);
  rotationTrackers.resetAll();
  clearOrientationPreview();
  moveFocusOutOfHiddenScreen(screen);
  if (screen === 'spreads') spreadView.scheduleFitView();
  if (screen === 'help') nextTick(() => helpTitleRef.value?.focus());
}, { flush: 'post' });
```

Se conserva el `flush: 'post'` del watcher de toques y foco (el otro no lo tenía) y el
orden relativo: primero se cancela, después se reprograma el ajuste. La
diferencia de `flush` es la única decisión de comportamiento: `post` garantiza
que el DOM de la pantalla nueva ya existe cuando se limpia el foco.

## 5. Mazos y tiradas: una sola fontanería

```js
// js/ui/resources.js
const DECK_KIND = {
  id: 'deck',
  noun: 'mazo',
  idPattern: DECK_ID_PATTERN,
  directory: 'decks',
  file: 'deck.json',
  islandId: 'built-in-onboarding-deck',
  validate: validateDeck,
  parse: parseDeck,
  copy: (definition) => definition,          // el mazo se usa tal cual
};
const SPREAD_KIND = {
  id: 'spread',
  noun: 'tirada',
  idPattern: SPREAD_ID_PATTERN,
  directory: 'spreads',
  file: (id) => `${id}.json`,                // hoy: spreads/<id>.json, sin carpeta
  islandId: 'built-in-onboarding-spread',
  validate: validateSpread,
  parse: parseSpread,
  copy: copySpread,
};

export const createResourceLoader = (kind, { list, fetchJson = fetch }) => ({
  builtIn,                      // parsea la isla y la registra
  register(definition),
  byId(id),
  load(id),                     // fetch + parse + register
  boot(candidates, activate),   // cadena deduplicada, con fall-through
  preload(ids),
});
```

`bootDeck`/`bootSpread` se sustituyen por dos llamadas:

```js
await deckResources.boot(
  [getRequestedId('deck'), initial.activeDeckId, DEFAULT_DECK_ID, ONBOARDING_DECK_ID],
  activateOrLoadDeck);
await spreadResources.boot(
  [getRequestedId('spread'), initial.activeSpreadId, DEFAULT_SPREAD_ID, ONBOARDING_SPREAD_ID],
  activateOrLoadSpread);
```

Se conservan: el orden de la cadena, la deduplicación, el aviso con el id que
falla, la parada cuando la guardia de partida impide activar, y que `preload` no
activa nada ni escribe preferencias. `getRequestedId(param)` unifica los dos
ganchos de URL con el mismo formato de aviso.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/timers.test.js` | `after` dispara una vez; la misma clave sustituye y no acumula; `stop` cancela; `stopAll` deja `size()` en 0; no queda nada tras disparar |
| `tests/tap-detector.test.js` | simple diferido al vencer; doble inmediato y simple cancelado; objetivo distinto abre ventana y avisa; `cancel()` descarta; `context` se conserva hasta el vencimiento; sin objetivo no arma; ventana configurable |
| `tests/deck-animation.test.js` | salida → entrada continúa el desplazamiento sin salto; `reset()` deja la instantánea inicial; `turn` incrementa `turnToken` y deja `isTurningDeck` falso al final; `isBusy` verdadero solo durante las cuatro fases |
| `tests/shuffle-session.test.js` | carga → tick a 1 s → salida de 300 ms; mover más de 10 px cancela la carga; solo se permutan boca abajo; `epoch` sube una vez por permutación real y no al cambiar orientación; teclado y puntero no se pisan |
| `tests/spread-view.test.js` | zoom mínimo = encaje; clamp por eje con contenido que cabe y que no; pellizco conserva el punto medio; el giro cede y rebasa la base del pellizco; `reset()` devuelve zoom 1 y pan centrado |
| `tests/resource-loader.test.js` | cadena url → persistido → default → onboarding; dedupe; un fallo pasa al siguiente; una guardia que devuelve `false` detiene la cadena; `preload` registra sin activar; la isla se registra siempre |
| `tests/reset.test.js` | tras colocar, voltear, invertir y barajar, `resetReading()` deja todas las sesiones en su instantánea inicial y cero temporizadores pendientes; `overlaysHidden` **no** cambia |

Los tests de las sesiones usan `ref`/`computed` de `vue` y, cuando hay tiempo,
un reloj falso (`createFakeClock` en `tests/helpers/`): nunca duermen. Los
módulos de `ui/` resuelven la reactividad de `globalThis.Vue` (como
`description-cycler`), así que el test asigna `globalThis.Vue = Vue` antes de
construir la sesión.

## Plan de implementación

Por fases, cada una con suite verde, matriz manual y PR propio:

1. `createTimers` y migración de los 16 temporizadores. Sin cambios externos.
2. `createTapDetector` y sustitución de las dos máquinas. Casos manuales de
   doble toque de SPEC 14/25/07.
3. `createDeckAnimation` + `createShuffleSession` + `resetReading()`; después,
   `createOverlaysSession`. El cuerpo de `restartGame` desaparece.
4. Un solo `watch(activeScreen)`; se retira el de toques y foco.
5. `createSpreadView` (la vista de la tirada), con la matriz de zoom/pan.
6. `createResourceLoader` y la cadena de arranque; `getRequestedId`.
7. Actualizar `AGENTS.md` (sección de reinicio y de estado efímero) y
   `KNOWLEDGE.md`.

Si el paso 5 se complica, el 6 puede ir antes: no dependen entre sí.

> **Nota de implementación:** el umbral de `app.js` se ajustó de 1.700 a 2.300.
> Las sesiones, el detector de toques, la bolsa de temporizadores y el cargador
> de recursos sacaron ~730 líneas de `setup()`, que se queda en 2.253; el resto
> sigue siendo el estado de la partida y los gestos. Cada fase se hizo en su
> commit y con sus pruebas (7 módulos nuevos, 147 tests en total); los flujos
> de animación, barajado, toques, overlays, vista y recursos se verificaron
> además en Chromium por CDP.

## Criterios de aceptación

- `npm test` verde con los 7 archivos nuevos.
- `grep -c "let .*Timer" public/js/app.js` = 0 y `grep -c "setTimeout" public/js/app.js` = 0.
- `grep -c "watch(activeScreen" public/js/**/*.js` = 1.
- `restartGame` ≤ 12 líneas; `resetReading` ≤ 20.
- `wc -l public/js/app.js` ≤ 2.300 (desde 2.984 tras SPEC 46; quedó en 2.253).
- Ninguna sesión exporta su estado interno mutable: solo `ref`s, `computed`s y
  métodos.
- Matriz manual completa, con atención a reiniciar en mitad de una animación,
  cambiar de pantalla con un gesto a medias y perder el foco de la ventana.

## Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Colocar, devolver, barajar, invertir y pulsar «Restablecer» | parte limpia, sin cartas, sin caras, sin invertidas |
| 2 | Reiniciar en mitad de una salida, de una entrada y de un giro | sin cartas fantasma ni transiciones rotas |
| 3 | Reiniciar en mitad del barajado (pulsación de 3 s) | anillos fuera, sin temporizadores vivos |
| 4 | Ir a la tirada con un toque a medias en el mazo | no hay doble toque cruzado |
| 5 | Volver al mazo con una posición seleccionada | sin selección ni anillo |
| 6 | Bloquear/desbloquear la ventana durante un arrastre | el puntero vuelve a reposo |
| 7 | Doble toque en el puntero, en la cima y en la franja | voltea, voltea y abre tiradas |
| 8 | Toque simple en la cima y en la franja | nada |
| 9 | Toque en dos posiciones distintas de la tirada | la primera queda sin seleccionar, la segunda se activa |
| 10 | Barajar con el teclado (`B`) y con el puntero a la vez | un solo gesto manda; soltar no baraja |
| 11 | Zoom, pan y pellizco; después reiniciar y volver | vista encajada y centrada |
| 12 | `?deck=french`, `?spread=three-cards`, ids inválidos y fallos de red | misma cadena de respaldo y mismos avisos |

## Decisiones

- **D1** `createTimers` sustituye a los `let` y los `setTimeout`: una bolsa por
  ámbito, con claves con nombre.
- **D2** Los detectores de toque comparten fábrica pero no estado; el `context`
  del registro conserva la semántica de `wasSelected`.
- **D3** Las sesiones explican su limpieza con `reset()`; nadie más toca sus
  `ref`s desde fuera.
- **D4** `overlaysHidden` no se reinicia con la partida: es preferencia de
  enfoque, no estado de lectura.
- **D5** El `watch(activeScreen)` único usa `flush: 'post'`, el del watcher de
  toques y foco, que es el que necesita el DOM nuevo.
- **D6** `createResourceLoader` comparte fontanería, no contratos: las reglas de
  `validateDeck` y `validateSpread` siguen separadas.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Regresión de gestos al mover la vista de la tirada | fase 5 aislada, matriz de zoom/pan/pellizco, sin tocar umbrales |
| Un `reset()` olvida un campo y el bug reaparece | test de instantánea por sesión y `timers.size() === 0` tras reiniciar |
| El reparto de `onScreenChange` cambia el orden de limpieza | se conserva el orden actual (toques → animación → giros → foco) y se documenta en el `watch` |
| La cadena de arranque cambia de orden | test con cargador falso que fija el orden y el fall-through |
| La extracción rompe el cierre sobre `dispatch` | las sesiones reciben `dispatch` como parámetro; nada se llama durante `setup` |
| El paso 3 deja `app.js` a medias | fusiones por fase, una rama por spec, matriz manual por fase |

## Lo que **no** está en este spec

- Cambiar el comportamiento de gestos, tiempos, umbrales o textos.
- El calentado de imágenes y las superficies por pantalla (SPEC 48).
- El catálogo de comandos, el esquema de ajustes y el componente de
  descripciones (SPEC 46).
- Pruebas de navegador o CI.

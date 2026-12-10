# SPEC 34 — Fuente única del mapa de zonas y reasignación de esquinas

> **Estado:** Implementado
> **Depende de:** SPEC 06, SPEC 14, SPEC 15, SPEC 24, SPEC 26, SPEC 31, SPEC 32, SPEC 33
> **Fecha:** 2026-12-07
> **Objetivo:** Dejar una sola tabla zona→comando y reasignar las esquinas para que el administrador viva donde está su botón (arriba derecha), el reset en la esquina menos accesible (abajo izquierda) y el volteo del mazo en la más accesible (abajo derecha), con el teclado y el feedback coherentes.

Este spec sustituye el mapa de esquinas descrito en SPEC 06, 15, 24, 26 y 31.
Esas specs no se reescriben: quedan como historia y esta las supersede.

> **Nota (SPEC 42):** la esquina superior derecha ya no abre el administrador:
> abre la ayuda. El administrador queda en los botones («⚙ Configuración» en
> la ayuda y «⚙ Admin» en la tirada). El resto del mapa no cambia.

## Por qué existe este spec

La misma relación zona→acción está declarada tres veces: `KEY_FEEDBACK`
(comando→zona), `KEYMAPS.deck` (tecla→comando) y la cadena `if/else if` del
`pointerup` (zona→función), que además llama a las funciones de dominio
saltándose `dispatch`. Los comentarios que la describen ya divergen: dan por
«sin acción» dos esquinas que actúan desde SPEC 15/26. Y el preview de arrastre
está atado literalmente a `bottom-left` en `stackTransform`, con su propio
comentario en el CSS.

En producto, la asignación actual tiene dos problemas:

1. El administrador se abre desde la esquina inferior derecha, mientras su
   botón vive arriba a la derecha en la pantalla de tiradas: gesto y botón no
   comparten esquina.
2. El reset (destructivo) ocupa la superior derecha y el volteo (frecuente y
   reversible) la inferior izquierda, cuando la inferior derecha es la más
   accesible con el pulgar y la superior derecha la menos.

Además, el destello del teclado se pinta sobre la pantalla de tiradas
(`--z-feedback: 36` > `--z-screen: 30`), donde no hay ningún gesto de esquina
que reflejar.

## Alcance

**In:**

- `ZONE_COMMANDS`: única fuente de verdad zona→comando, para las cuatro
  esquinas y los cuatro lados.
- `KEY_GRID`: tecla física→zona; `DECK_KEYMAP` y `KEY_FEEDBACK` derivados de
  `ZONE_COMMANDS` + `KEY_GRID`.
- `gestureCommand(gesture)`: adaptador gesto→comando; `stackTransform` pregunta
  por el comando (`turnDeck`) y no por la esquina literal.
- El `pointerup` despacha por la tabla, sin cadena de `if/else if`, con el
  destello de zona desactivado (`dispatch(id, payload, { flash: false })`).
- Nuevo mapa: superior izquierda tiradas (sin cambio), superior derecha admin,
  inferior derecha volteo, inferior izquierda reset.
- Teclado del mazo: `E` admin, `C` voltear, `Z` reset (`Q`, `W`, `A`, `S`, `D`,
  `X`, `B`, `Enter`, `Espacio` y flechas sin cambio).
- Teclado de la tirada: `E` admin; se retira `C` (no hay nada que voltear en esa
  pantalla); `Ctrl`/`Cmd` + `C` sigue copiando.
- Destello de cuadrantes y semicírculos acotado a la pantalla del mazo
  (`activeScreen === 'deck'`).
- Con `E` en la tirada, destello breve de `.admin-button` (clase `flash`,
  `FLASH_MS`) visible durante el fundido de 200 ms, sin retrasar la navegación.
- Constante `FLASH_MS = 180` compartida por `flashZone` y el destello del botón.
- Actualizar comentarios (`.stack`, `stackTransform`, `KEY_FEEDBACK`, `KEYMAPS`,
  `pointerup`), `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`; corregir
  las referencias adelantadas de SPEC 32/33 (el barajado sostenido pasa a
  SPEC 36).

**Fuera de alcance:**

- Colores del feedback (SPEC 35).
- Cambiar umbrales, forma o capas de cuadrantes y semicírculos (SPEC 24) y el
  modo enfoque.
- Cambiar el gesto de volteo, el barajado, el doble toque o el arrastre
  (SPEC 05, 14, 26).
- Añadir un botón visible de reset o de admin en la pantalla del mazo.
- Persistir nada, cambiar `tarot:settings:v1`, los contratos JSON o
  `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

## Modelo de datos

```js
// Única fuente de verdad: zona -> comando (esquinas y lados)
const ZONE_COMMANDS = {
  'top-left':     'openSpreadsScreen',
  'top-right':    'openAdminScreen',
  'bottom-right': 'turnDeck',
  'bottom-left':  'resetDeckAndSpread',
  top:            'placeTopCard',
  left:           'advanceDeck',
  right:          'bringBottomToTop',
  bottom:         'recallLastPlacedCard',
};

// Tecla = posición física (la rejilla QWERTY es la rejilla de zonas)
const KEY_GRID = {
  KeyQ: { kind: 'corner', zone: 'top-left' },
  KeyW: { kind: 'side',   zone: 'top' },
  KeyE: { kind: 'corner', zone: 'top-right' },
  KeyA: { kind: 'side',   zone: 'left' },
  KeyD: { kind: 'side',   zone: 'right' },
  KeyZ: { kind: 'corner', zone: 'bottom-left' },
  KeyX: { kind: 'side',   zone: 'bottom' },
  KeyC: { kind: 'corner', zone: 'bottom-right' },
};

// Derivados (dejan de ser declaraciones independientes)
const DECK_KEYMAP = Object.fromEntries(
  Object.entries(KEY_GRID).map(([code, z]) => [code, ZONE_COMMANDS[z.zone]]));
const KEY_FEEDBACK = Object.fromEntries(
  Object.entries(KEY_GRID).map(([code, z]) => [ZONE_COMMANDS[z.zone], z]));

// Gesto -> comando, sin `if/else if`
const gestureZone = (g) => !g ? null : g.kind === 'corner' ? g.corner : g.side;
const gestureCommand = (g) => {
  const zone = gestureZone(g);
  return zone ? ZONE_COMMANDS[zone] ?? null : null;
};
```

`KEYMAPS` conserva lo que no es zona:

```js
const KEYMAPS = {
  deck: {
    ...DECK_KEYMAP,
    KeyS: 'showOverlays',
    KeyB: 'shuffleDeck',
    Enter: 'flipTopCard',
    NumpadEnter: 'flipTopCard',
    Space: 'flipTopCard',
    ArrowUp: 'placeTopCard',
    ArrowLeft: 'advanceDeck',
    ArrowRight: 'bringBottomToTop',
    ArrowDown: 'recallLastPlacedCard',
  },
  spreads: {
    KeyS: 'showOverlays',
    KeyQ: 'openDeckScreen',
    KeyE: 'openAdminScreen',
    KeyN: 'moveSelectionNext',
    KeyP: 'moveSelectionPrevious',
    ArrowRight: 'moveSelectionNext',
    ArrowUp: 'moveSelectionNext',
    ArrowLeft: 'moveSelectionPrevious',
    ArrowDown: 'moveSelectionPrevious',
    Enter: 'confirmSelection',
    NumpadEnter: 'confirmSelection',
    Space: 'confirmSelection',
  },
  admin: {},
};
```

`stackTransform` y el preview de arrastre:

```js
// El preview pertenece al comando de la zona, no a una coordenada
if (gesture?.kind === 'corner' && gestureCommand(gesture) === 'turnDeck') {
  return `translate(${pointerX.value * 0.25}px, ${pointerY.value * 0.25}px)`;
}
```

Feedback del teclado:

```js
const FLASH_MS = 180;
const COMMAND_BUTTONS = { openAdminScreen: 'admin-button' };

const buttonFlash = ref(null);
let buttonTimer = null;
const flashButton = (id) => {
  buttonFlash.value = id;
  clearTimeout(buttonTimer);
  buttonTimer = setTimeout(() => { buttonFlash.value = null; }, FLASH_MS);
};

const flashFeedback = (id) => {
  if (activeScreen.value === 'deck') flashZone(KEY_FEEDBACK[id]);
  else if (activeScreen.value === 'spreads' && COMMAND_BUTTONS[id]) flashButton(id);
};
```

```html
<button class="admin-button" :class="{ flash: buttonFlash === 'openAdminScreen' }"
        @click="openAdmin('spreads')">⚙ Admin</button>
```

El destello del botón no retrasa nada: la pantalla de tiradas se funde en
200 ms y el botón iluminado se ve durante el cruce, porque el administrador
entra con `opacity` 0→1.

## Comportamiento

### Zonas del mazo

| Zona | Gesto | Tecla | Comando |
| --- | --- | --- | --- |
| superior izquierda | arrastre ↖ | `Q` | ir a la tirada |
| superior derecha | arrastre ↗ | `E` | abrir el administrador |
| inferior derecha | arrastre ↘ | `C` | voltear el mazo |
| inferior izquierda | arrastre ↙ | `Z` | restablecer mazo y tirada |
| arriba | arrastre ↑ | `W` / `↑` | colocar la cima |
| izquierda | arrastre ← | `A` / `←` | pasar la cima al fondo |
| derecha | arrastre → | `D` / `→` | traer la carta del fondo |
| abajo | arrastre ↓ | `X` / `↓` | devolver la última colocada |

- El cuadrante o semicírculo se enciende pasado el umbral, como hoy.
- El preview de arrastre del mazo sigue al puntero **solo** en la esquina del
  volteo.
- Arrastrar hacia inferior izquierda no mueve el mazo: solo enciende el
  cuadrante.

### Teclado

- `E` abre el administrador desde el mazo y desde la tirada; vuelve con
  `← Mazo` o `← Tiradas` según el origen, como hoy.
- `C` voltea el mazo solo desde el mazo. En la tirada no hay `C`;
  `Ctrl`/`Cmd` + `C` sigue copiando la lectura si no hay texto seleccionado ni
  foco en un campo.
- `Z` restablece mazo y tirada con la confirmación actual
  (`hasGameStateToLose`) y sin tocar preferencias.
- Los comandos guardados conservan `guarded`/`queueable`: al soltar, el mazo
  nunca está ocupado (hay retorno temprano para salida, entrada y giro), así que
  despachar por el gesto no cambia nada.

### Feedback

- En el mazo, una tecla de zona enciende su cuadrante o semicírculo ~180 ms.
- En la tirada, los cuadrantes y semicírculos no se encienden nunca.
- En la tirada, `E` enciende el botón «⚙ Admin» ~180 ms antes de que el
  administrador termine de entrar.
- La franja de debug (oculta por defecto) refleja también los comandos
  disparados por gesto, porque `dispatch` es el único punto de entrada.

## Plan de implementación

1. **Fase A — fuente única, sin cambio visible.**
   - Añadir `ZONE_COMMANDS`, `KEY_GRID` y los derivados; reemplazar
     `KEY_FEEDBACK` y la parte de zona de `KEYMAPS.deck`.
   - `stackTransform` por comando (con el mapa actual sigue siendo
     `bottom-left`).
   - El `pointerup` despacha por la tabla con `{ flash: false }` y desaparece la
     cadena de condiciones.
   - Actualizar comentarios.
   - Prueba manual: admin abajo-derecha, reset arriba-derecha, volteo
     abajo-izquierda, tiradas arriba-izquierda, por gesto y por tecla; la ayuda
     de «Ajustes» es idéntica a antes; la franja de debug ahora muestra también
     los gestos.
2. **Fase B — el intercambio y el feedback por pantalla.**
   - Reasignar las tres entradas y las teclas `E`/`C`/`Z`; retirar `C` de la
     tirada.
   - Acotar `flashZone` a la pantalla del mazo; añadir `buttonFlash` y
     `FLASH_MS`.
   - Prueba manual: las cuatro esquinas hacen lo nuevo; `E` en el mazo enciende
     arriba-derecha y en la tirada el botón; `C` en la tirada no hace nada;
     `Ctrl`/`Cmd` + `C` copia; arrastrar abajo-izquierda no mueve el mazo y
     abajo-derecha sí; reset confirma y conserva preferencias.
3. **Fase C — documentación.**
   - `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md`, referencias de
     SPEC 32/33.
   - Prueba manual: el README y la ayuda describen el mapa nuevo; SPEC 34/35
     aparecen en `AGENTS.md`.

## Criterios de aceptación

**Fase A (comportamiento idéntico):**

- [x] Las cuatro esquinas y los cuatro lados hacen lo mismo que antes del
      refactor, por gesto y por tecla.
- [x] La ayuda de «Ajustes» no cambia entre antes y después de la fase A.
- [x] No queda ninguna copia de la relación zona→comando fuera de
      `ZONE_COMMANDS` (revisar `stackTransform`, el `pointerup` y
      `KEY_FEEDBACK`).
- [x] El arrastre inferior izquierdo sigue moviendo el mazo (comportamiento
      previo al swap).
- [x] HTTP y `file://` arrancan sin errores de JavaScript.

**Fase B (mapa nuevo):**

- [x] Superior derecha abre el administrador y vuelve a la pantalla de origen.
- [x] Inferior izquierda restablece mazo y tirada; confirma solo si hay algo que
      perder y no toca preferencias.
- [x] Inferior derecha voltea el mazo, con el preview de arrastre del stack.
- [x] Arrastrar hacia inferior izquierda enciende el cuadrante y no desplaza el
      mazo.
- [x] `E` abre el administrador en el mazo y en la tirada.
- [x] `C` voltea en el mazo y no hace nada en la tirada.
- [x] `Z` restablece en el mazo.
- [x] `Ctrl`/`Cmd` + `C` sigue copiando la lectura en la tirada.
- [x] En el mazo, las teclas de zona encienden su cuadrante o semicírculo.
- [x] En la tirada no se enciende ningún cuadrante ni semicírculo.
- [x] En la tirada, `E` enciende el botón «⚙ Admin» y el administrador entra
      sin retraso perceptible.
- [x] La ayuda de «Ajustes» lista `E` como admin en ambas pantallas y no lista
      `C` en la tirada.
- [x] La franja de debug muestra los comandos disparados por gesto.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y las referencias de
      SPEC 32/33 describen el mapa nuevo; SPEC 35 se añadirá a `AGENTS.md` al
      implementarse.
- [x] `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` no
      cambian.

## Decisiones

- **Sí:** una tabla `ZONE_COMMANDS` y derivados; tres declaraciones del mismo
  vínculo son tres oportunidades de divergir.
- **Sí:** los gestos pasan por `dispatch`; el punto único de entrada también
  aplica el guard y la cola, y no se duplica la lógica.
- **Sí:** los gestos no disparan el destello de tecla (`flash: false`); la
  esquina ya está encendida mientras arrastras.
- **Sí:** admin arriba derecha (coincide con su botón), reset abajo izquierda
  (la menos accesible), volteo abajo derecha (la más accesible y reversible).
- **Sí:** `E` admin en las dos pantallas; `C` solo en el mazo y sin `C` en la
  tirada: una tecla, un significado.
- **Sí:** los cuadrantes solo se encienden en el mazo; en la tirada el feedback
  de `E` es el botón, que es lo que existe allí.
- **Sí:** el destello del botón no retrasa la navegación; se ve durante el
  fundido.
- **Sí:** la franja de debug refleja también los gestos.
- **No:** botones nuevos de reset o admin en el mazo.
- **No:** colores (SPEC 35), persistencia, colas nuevas ni reasignación de otras
  teclas.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El intercambio rompe memoria muscular | La ayuda se regenera desde `KEYMAPS` y el README describe el mapa nuevo. |
| El reset pasa a una esquina que se descubre tarde | La ayuda se abre con `?`/`F1` y el README lo documenta; el gesto no es un toque accidental. |
| El preview de arrastre se queda en la esquina vieja | `stackTransform` pregunta por el comando; criterio de aceptación explícito en las fases A y B. |
| Despachar por gesto encola un comando | Al soltar el mazo está libre; el retorno temprano por animación y el guard se mantienen. |
| El destello del botón queda tapado por el fundido | El administrador entra con opacidad 0→1; el destello es decorativo y no bloquea nada. |
| Quitar `C` de la tirada rompe a quien lo usaba | `E` y el botón «⚙ Admin» siguen ahí; la ayuda lo refleja. |
| Un `dispatch` desde gesto marca `lastCommand` | Solo se ve con la franja de debug; es el comportamiento correcto de «último comando». |

## Lo que **no** está en este spec

- Los tonos y la leyenda de colores (SPEC 35).
- Los umbrales, la forma y las capas de las zonas (SPEC 24).
- El volteo, el barajado y el doble toque como gestos (SPEC 05, 14, 26).
- Botones nuevos de reset o admin en la pantalla del mazo.
- Persistencia, contratos JSON y `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

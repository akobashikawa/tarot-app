# SPEC 31 — Control por teclado

> **Estado:** Implementado
> **Depende de:** SPEC 06, SPEC 07, SPEC 14, SPEC 15, SPEC 16, SPEC 17, SPEC 22, SPEC 23, SPEC 24, SPEC 25, SPEC 26, SPEC 27, SPEC 29, SPEC 30
> **Fecha:** 2026-12-07
> **Objetivo:** Operar el mazo y la tirada con el teclado mediante una capa de comandos compartida con los gestos, con `S` como el tap de overlays y un cursor de posición en la tirada.

> **Nota (SPEC 31):** parte de SPEC 30, que retira `F` y deja un único comando
> de overlays accionado por el tap. Aquí `S` es el atajo de ese mismo comando,
> sin excepciones ni alias.

> **Nota (SPEC 32):** añade `Enter`/`Espacio` para voltear la cima, invierte
> `↑`/`↓` (`↑` siguiente, `↓` anterior), pinta un anillo ámbar en la posición
> seleccionada y cede `Enter`/`Espacio` a los botones enfocados.

> **Nota (SPEC 33):** `S` pasa a mostrar (idempotente) y `Esc` a ocultar; en la
> tirada `Esc` cierra primero las descripciones visibles y solo después vuelve
> al mazo. El tap del puntero y el fondo de la tirada siguen alternando.

> **Nota (SPEC 41):** `?` y `F1` ya no abren «Ajustes»: abren o cierran la
> pantalla de ayuda, que reutiliza la tabla generada desde `KEYMAPS` y añade la
> tabla de gestos derivada de `ZONE_COMMANDS`. «Ajustes» conserva un botón
> «Ver guía y atajos». `Esc` añade la ayuda como primera capa.

## Por qué existe este spec

Con SPEC 30 la app se maneja solo con puntero y sin atajos: `F` ya no existe y
los overlays se alternan tocando. Todo lo demás —navegar el mazo, colocar,
devolver, voltear, barajar, abrir la tirada o el administrador— sigue exigiendo
arrastrar o tocar.

Eso deja fuera a quien usa un teclado (escritorio, accesibilidad, preferencia
personal) y obliga a repetir con las manos gestos que ya están modelados como
una matriz de direcciones. El mapa de gestos ya existe en el código: cuatro
esquinas y cuatro lados resueltos en el `end` de interact. El teclado no
necesita inventar mecánicas: necesita **otra entrada para las mismas acciones**.

El código de partida tiene dos problemas que este spec resuelve de paso:

1. Los guards de animación (`isExiting`, `isIncoming`, `isTurningDeck`,
   `isShuffling`) están repetidos en varios sitios (`applyDeckDoubleTap`,
   `registerDeckTap`, el `start` del arrastre). Al añadir una segunda entrada,
   duplicarlos sería insostenible: se centralizan en los comandos.
2. El toggle de overlays ya es único (SPEC 30): el tap del puntero y el fondo
   de la tirada llaman a `toggleOverlays`. Por eso `S` no necesita ninguna
   excepción: es la tecla del tap. Hacerlo junto con la retirada de `F` habría
   obligado a arrastrar la historia del atajo dentro de la capa de teclado.

## Alcance

**In:**

- Añadir una capa de entrada de teclado con mapas declarativos por pantalla
  (`deck`, `spreads`) indexados por `event.code` (posición física de la tecla).
- Extraer las acciones del gesto a funciones de dominio reutilizables
  (`placeTopCard`, `advanceDeck`, `bringBottomToTop`, `recallLastPlacedCard`) y
  despacharlas por el mismo `dispatch` que el teclado.
- Añadir `shuffleDeck` como comando: resuelve la orientación de las cartas
  ocultas (`applyDeckOrientation`) y baraja (`shuffle`), con un ciclo visual
  breve, sin replicar `isCounting`/`isArmed`.
- Enganchar `S` al comando `toggleOverlays` que SPEC 30 deja como único: la
  tecla hace lo mismo que el tap de la pantalla, sin alias ni excepción.
- Selección de posición en la tirada reutilizando `selectedPosition`:
  números `1`–`9` y `0` (10), flechas, `N`/`P` y confirmación con `Enter` o
  `Espacio`.
- `Ctrl`/`Cmd` + `C` para copiar la lectura (SPEC 27) si no hay texto
  seleccionado.
- `Esc` para volver (tirada → mazo) y cerrar el administrador.
- Anillo de selección existente (`.slot.selected`) como cursor de teclado; la
  descripción superior (SPEC 17) ya sigue a `selectedPosition`.
- Reflejo visual del atajo en la capa de feedback (SPEC 24): la esquina o el
  lado correspondiente se ilumina ~180 ms.
- Último comando ejecutado en la franja de debug (SPEC 16).
- Ayuda de atajos generada desde `KEYMAPS`, en una sección de la pestaña
  «Ajustes», accesible con `?` o `F1`.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` con el mapa
  de teclado; la retirada de `F` y el toggle único los documenta SPEC 30.

**Fuera de alcance:**

- Persistir el mapa de teclas, el cursor o la ayuda abierta.
- Desactivar o personalizar los atajos desde «Ajustes» (queda como el paso
  natural si aparece un conflicto real).
- Números en la pantalla del mazo: los números son solo de la tirada.
- Atajos propios del administrador (pestañas, filas, cargar por id).
- Buffer de dos dígitos para tiradas de más de 10 posiciones: por encima de
  `0` se llega con `N`/`P` (o con `←`/`→`).
- Navegación real por foco (`Tab`, `tabindex`, roles, landmarks) en el mazo y
  la tirada.
- Atajos globales fuera de la app, teclas multimedia o combinaciones con `Alt`.
- Cambiar los gestos, el barajado, el doble toque, la copia, el reinicio, el
  zoom/pan o el contrato JSON de mazos y tiradas.
- Cambiar `tarot:settings:v1`, su versión o su contrato.
- Eventos, bus, store, colas FIFO o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Mapa declarativo por pantalla. Se indexa por event.code (posición física de
// la tecla, independiente del layout en lo posible): la mnemonica es el
// teclado QWERTY de las esquinas y los lados de la pantalla.
const KEYMAPS = {
  deck: {
    KeyQ: 'openSpreadsScreen',        // esquina superior izquierda
    KeyW: 'placeTopCard',             // lado superior
    KeyE: 'resetDeckAndSpread',       // esquina superior derecha
    KeyA: 'advanceDeck',              // lado izquierdo
    KeyS: 'toggleOverlays',           // el tap del puntero
    KeyD: 'bringBottomToTop',         // lado derecho
    KeyZ: 'turnDeck',                 // esquina inferior izquierda
    KeyX: 'recallLastPlacedCard',     // lado inferior
    KeyC: 'openAdminScreen',          // esquina inferior derecha
    KeyB: 'shuffleDeck',              // barajar
    ArrowUp: 'placeTopCard',
    ArrowLeft: 'advanceDeck',
    ArrowRight: 'bringBottomToTop',
    ArrowDown: 'recallLastPlacedCard',
  },
  spreads: {
    KeyS: 'toggleOverlays',           // el fondo vacío de la tirada
    KeyQ: 'openDeckScreen',
    KeyC: 'openAdminScreen',
    KeyN: 'moveSelectionNext',
    KeyP: 'moveSelectionPrevious',
    ArrowRight: 'moveSelectionNext',
    ArrowDown: 'moveSelectionNext',
    ArrowLeft: 'moveSelectionPrevious',
    ArrowUp: 'moveSelectionPrevious',
    Enter: 'confirmSelection',
    NumpadEnter: 'confirmSelection',
    Space: 'confirmSelection',
  },
  admin: {},                          // v1: solo Esc, resuelto aparte
};

// Numeros: seleccionan posicion 1..10 (0 = decima). Numpad incluido.
const DIGIT_INDEX = { Digit1: 0, /* ... */ Digit9: 8, Digit0: 9,
                      Numpad1: 0, /* ... */ Numpad9: 8, Numpad0: 9 };

// Comandos: mismo punto de entrada para teclado, gesto y botones.
// `guard` decide si se ejecuta, se encola o se descarta.
const commands = {
  // Mazo (extraidos del `end` del arrastre, SPEC 26)
  placeTopCard:          { run: placeTopCard,          guarded: true,  queueable: true  },
  advanceDeck:           { run: advanceDeckAnimated,   guarded: true,  queueable: true  },
  bringBottomToTop:      { run: bringBottomAnimated,   guarded: true,  queueable: true  },
  recallLastPlacedCard:  { run: recallLastPlaced,      guarded: true,  queueable: true  },
  turnDeck:              { run: turnDeck,              guarded: false, queueable: false },
  shuffleDeck:           { run: shuffleDeckAnimated,   guarded: true,  queueable: true  },
  resetDeckAndSpread:    { run: resetGame,             guarded: true,  queueable: false },
  openSpreadsScreen:     { run: () => { activeScreen.value = 'spreads'; }, guarded: true, queueable: false },
  openDeckScreen:        { run: () => { activeScreen.value = 'deck'; },    guarded: false, queueable: false },
  openAdminScreen:       { run: () => openAdmin(),     guarded: true,  queueable: false },
  toggleOverlays:        { run: toggleOverlays,        guarded: false, queueable: false },
  // Tirada
  selectPosition:        { run: selectPosition,        guarded: false, queueable: false },
  moveSelectionNext:     { run: () => moveSelection(1),  guarded: false, queueable: false },
  moveSelectionPrevious: { run: () => moveSelection(-1), guarded: false, queueable: false },
  confirmSelection:      { run: confirmSelection,      guarded: false, queueable: false },
  copyReading:           { run: copyReadingMarkdown,   guarded: false, queueable: false },
};

// Estado derivado que hoy esta repetido en tres sitios
const isDeckBusy = computed(() =>
  isExiting.value || isIncoming.value || isTurningDeck.value || isShuffling.value);

// Ranura unica de intencion: si llega un comando encolable con el mazo
// animando, se guarda el ultimo y se ejecuta al quedar libre. Nunca una FIFO.
let queuedIntent = null; // { id, payload } | null
watch(isDeckBusy, (busy) => {
  if (busy || !queuedIntent) return;
  const intent = queuedIntent;
  queuedIntent = null;
  dispatch(intent.id, intent.payload);
});

// Cursor de la tirada: reutiliza selectedPosition (anillo .slot.selected con
// z-index 5 y descripcion superior). Nada de un cursor paralelo.
const selectPosition = (position) => {
  clearPendingTap();            // cancela la ventana del toque de ~300 ms
  selectedPosition.value = position;
};
```

## Comandos y ejecución

- **Un solo `dispatch(commandId, payload)`** para teclado, gesto y cualquier
  botón futuro. El gesto sigue resolviendo `side`/`corner` en `direction`; lo
  único que cambia es que al soltar llama al comando en vez de repetir el
  bloque de acciones.
- **Regla de limpieza:** todo comando de teclado cancela los toques pendientes
  de su pantalla antes de ejecutarse (`clearPendingDeckTap` en el mazo,
  `clearPendingTap` en la tirada). Si no, un tap a medias dispara 300 ms
  después y deshace lo que acaba de hacer la tecla.
- **Guard por comando**, no global: `guarded: true` exige `!isDeckBusy`;
  `guarded: false` se ejecuta siempre (overlays, selección, copia). Así la
  tirada conserva el comportamiento actual, donde el doble toque funciona
  mientras el mazo anima detrás.
- **Cola:** si el comando es `queueable` y `isDeckBusy`, se guarda en la ranura
  única (el último gana) y se ejecuta sola al quedar libre. Los destructivos
  (`resetDeckAndSpread`, `openAdminScreen`, `openSpreadsScreen`) y los de
  selección se descartan: repetir una tecla no debe encadenar diez acciones.
- **`restartGame` vacía la ranura** (`queuedIntent = null`) además de lo que ya
  limpia.
- **`shuffleDeckAnimated`** no toca `isCounting`/`isArmed`: activa
  `isShuffling`, rota la cima cada 100 ms durante ~500 ms (reutilizando
  `shuffleInterval` para que `restartGame` lo cancele), y al terminar aplica
  `applyDeckOrientation(deck.value)` y `shuffle(deck.value)` — exactamente lo
  que hace el `end` en modo barajado.

## Mapa de teclas

| Pantalla | Tecla | Comando |
| --- | --- | --- |
| Mazo | `Q` | `openSpreadsScreen` |
| Mazo | `W` / `↑` | `placeTopCard` (posición activa = primer hueco) |
| Mazo | `E` | `resetDeckAndSpread` (con `window.confirm` si hay estado) |
| Mazo | `A` / `←` | `advanceDeck` (cima al fondo) |
| Mazo | `S` | `toggleOverlays` |
| Mazo | `D` / `→` | `bringBottomToTop` (entra desde la izquierda) |
| Mazo | `Z` | `turnDeck` (giro de página) |
| Mazo | `X` / `↓` | `recallLastPlacedCard` (LIFO) |
| Mazo | `C` | `openAdminScreen` |
| Mazo | `B` | `shuffleDeck` |
| Tirada | `1`–`9`, `0` | `selectPosition` 1–10 |
| Tirada | `N`, `→`, `↓` | `moveSelectionNext` |
| Tirada | `P`, `←`, `↑` | `moveSelectionPrevious` |
| Tirada | `Enter`, `Espacio` | `confirmSelection` |
| Tirada | `S` | `toggleOverlays` |
| Tirada | `Q` | `openDeckScreen` |
| Tirada | `C` | `openAdminScreen` |
| Tirada | `Ctrl`/`Cmd` + `C` | `copyReading` |
| Global | `?`, `F1` | ayuda de atajos (Ajustes) |
| Global | `Esc` | cerrar ayuda → cerrar admin → tirada a mazo |

Reglas del despachador, en este orden: `event.defaultPrevented`,
`event.repeat`, `event.isComposing` y foco en `input`/`textarea`/`select`/
editable se ignoran; después las combinaciones con `Ctrl`/`Cmd` (solo `C` en
la tirada, con texto seleccionado excluido); después cualquier otro
`ctrlKey`/`metaKey`/`altKey` se ignora; `Shift` no se ignora (lo necesita `?`).
Solo se llama a `preventDefault` cuando la tecla se resolvió a un comando, para
no comerse el scroll del navegador fuera de la app.

## Comportamiento por pantalla

### Mazo

- Cada tecla equivale al gesto de la misma posición: las esquinas `Q`, `E`,
  `Z`, `C` y los lados `W`, `A`, `D`, `X`; las flechas repiten `W`/`A`/`D`/`X`.
- `S` hace lo mismo que el tap del puntero: alterna los overlays. Al arrancar
  (franja oculta, SPEC 25) el primer `S` la muestra; el segundo la oculta.
- `B` baraja con el ciclo visual y resuelve la orientación como el gesto.
- `W`, `X` y las flechas respetan las animaciones existentes: si hay una en
  curso, el comando se encola en la ranura única y se ejecuta al terminar.
- `Q` y `C` cambian de pantalla y el `watch(activeScreen)` ya cancela el doble
  toque a medias y ajusta la vista.

### Tirada

- Los números **solo seleccionan**: `3` pone el cursor en la posición 3 sin
  tocar la carta. Permite leer la descripción superior antes de comprometer
  nada. Un número fuera de rango (tirada de tres cartas y `7`) no hace nada.
- El cursor arranca en la posición activa (primer hueco) si no había ninguna
  seleccionada; después avanza o retrocede en orden de lectura con vuelta.
  No hay navegación espacial: CORAZON y CRUZ comparten `location` `(0,0)`.
- `Enter`/`Espacio` ejecutan el mismo efecto que el doble toque
  (`applyDoubleTap`): coloca la cima si el hueco está vacío, voltea la carta si
  está ocupada, y deja la posición al frente. Después el cursor **se queda**
  en esa posición: `Enter` otra vez vuelve a voltear.
- La descripción superior sigue al cursor sin código nuevo: ya lee
  `selectedPosition` y es `aria-live`, así que el lector anuncia el cambio.
- Con los overlays ocultos, el cursor sigue visible (anillo `.slot.selected`),
  pero no aparece la descripción. No se auto-revela: el modo enfoque manda.
- `Ctrl`/`Cmd` + `C` copia si hay cartas colocadas y no hay texto
  seleccionado. El resto de combinaciones se ignora.

### Administrador

- Sin atajos propios en v1. `Esc` lo cierra con `closeAdmin()`, igual que el
  botón de volver, conservando `adminReturnScreen`.

### Global

- `?` y `F1` abren la ayuda de atajos; si el foco está en un campo, no.
- `Esc`: cierra la ayuda si está abierta; si no, cierra el administrador; si
  no, vuelve del mazo a la tirada; en el mazo sin nada abierto, no hace nada.

## Interfaz y estados derivados

- **Cursor:** `.spreads-screen .slot.selected` (ya existe, `z-index: 5`) y la
  descripción superior. Sin CSS nuevo.
- **Reflejo del atajo:** al disparar un comando de dirección, se ilumina la
  esquina o el lado correspondiente de `.gesture-feedback-layer` durante
  ~180 ms (estado efímero `flashCorner`/`flashSide`, solo visual y
  `aria-hidden`). No añade capa ni `--z-*`.
- **Ayuda:** una sección en la pestaña «Ajustes» construida desde `KEYMAPS`
  (tabla generada, sin duplicar texto). No se añade un overlay nuevo ni un
  token `--z-*`.
- **Debug (SPEC 16):** `debugLine` añade el último comando ejecutado.

## Accesibilidad

- Las teclas no actúan con el foco en `input`, `textarea`, `select` ni
  editables.
- `aria-keyshortcuts` en la raíz de las pantallas de mazo y tirada con los
  atajos principales; la ayuda de «Ajustes» queda como referencia completa.
- El cursor anuncia la posición por la descripción superior (`role="status"`,
  `aria-live="polite"`), y `S` anuncia por `overlayStatus`.
- No se añaden elementos enfocables nuevos: la app sigue sin navegación por
  `Tab`; este spec mejora la operación, no la completa.
- En móvil sin teclado no cambia nada: el táctil sigue siendo el camino
  principal.

## Plan de implementación

1. **Extraer las acciones del gesto.** Sacar `placeTopCard`, `advanceDeck`,
   `bringBottomToTop` y `recallLastPlacedCard` del `end` del arrastre (incluidas
   `outgoingCard`, `placementHistory` y `startExit`/`startIncoming`) y dejar
   ahí solo la resolución de `side`/`corner` y la llamada al comando. Prueba
   manual: los cuatro gestos y sus animaciones siguen idénticos; colocar por
   arriba sigue empujando el historial y `X` sigue devolviendo en LIFO.
2. **Capa de entrada.** Añadir `KEYMAPS`, la resolución de teclas, `dispatch`,
   `isDeckBusy` y la ranura de intención; crear `onKeyDown` (SPEC 30 retiró el
   anterior) y registrarlo en `onMounted`; ignorar `repeat`, `isComposing`,
   modificadores y campos. Prueba manual: cada tecla hace lo mismo que su
   gesto; `Ctrl+W`, `Alt+S` y escribir en «Cargar por id» no disparan nada;
   mantener `D` pulsa una vez.
3. **`S` sobre el toggle único.** Enganchar `S` en ambas pantallas al
   `toggleOverlays` de SPEC 30, sin tocar el tap ni `spreadStripRevealed`.
   Prueba manual: al arrancar, `S` muestra franja y descripción; el tap del
   puntero deja el mismo estado; ocultar y recuperar con `S`.
4. **Cursor de tirada.** Añadir `selectPosition`, `moveSelection`,
   `confirmSelection` y los dígitos; limpiar `pendingTap` al seleccionar.
   Prueba manual: `1`–`0` seleccionan y no colocan; `N`/`P` y las flechas
   recorren con vuelta desde la posición activa; `Enter` coloca y vuelve a
   pulsar voltea; la descripción superior cambia y el anillo pinta encima de la
   cruz; con el mazo vacío no pasa nada; el toque a medias no pisa la selección.
5. **Barajar y copiar.** Implementar `shuffleDeckAnimated` con el ciclo de
   100 ms y la resolución final; añadir `Ctrl`/`Cmd`+`C` con la comprobación de
   selección de texto y `hasPlacedCards`. Prueba manual: `B` baraja y respeta
   «Barajar puede invertir»; `Ctrl+C` copia y muestra «✓ Copiado»; con texto
   seleccionado copia el texto; sin cartas no hace nada.
6. **Feedback y ayuda.** Iluminación efímera de esquina/lado, último comando en
   la franja de debug y la tabla de atajos generada en «Ajustes» con `?`/`F1`.
   Prueba manual: cada tecla de dirección enciende su zona; la ayuda coincide
   con lo que hacen las teclas; `Esc` la cierra.
7. **Documentación.** Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y
   `PLAN.md` con el mapa de teclado, el cursor, `B` y la ayuda; la retirada de
   `F` y el toggle único ya los deja documentados SPEC 30. Prueba manual: los
   documentos describen `S`, los números y `Enter` sin atribuir `F` a este spec.

## Criterios de aceptación

- [x] `Q`, `W`, `E`, `A`, `S`, `D`, `Z`, `X`, `C` y `B` en el mazo producen
      exactamente el efecto de su gesto o acción equivalente.
- [x] Las flechas en el mazo equivalen a `W`, `A`, `D` y `X`.
- [x] Mantener una tecla no repite la acción (`event.repeat` ignorado).
- [x] `Ctrl`, `Cmd` y `Alt` no disparan atajos; `Ctrl+W` no cierra nada desde
      la app y `Alt+S` no abre menús.
- [x] Escribir en los campos del administrador no dispara atajos, y `Esc`
      cierra el administrador.
- [x] `S` alterna los overlays en el mazo y en la tirada; al arrancar los
      muestra por primera vez.
- [x] El tap del puntero del mazo y `S` dejan el mismo estado (el toggle único
      de SPEC 30).
- [x] `B` baraja con ciclo visual, aplica `applyDeckOrientation` y `shuffle`,
      y respeta «Barajar puede invertir».
- [x] Los números `1`–`9` y `0` seleccionan posiciones 1–10 sin colocar ni
      voltear; un número fuera de rango no hace nada.
- [x] `N`, `P` y las flechas mueven el cursor en orden de lectura con vuelta,
      empezando en la posición activa si no había selección.
- [x] `Enter` y `Espacio` colocan en un hueco vacío y voltean en uno ocupado,
      con el mismo efecto que el doble toque, y dejan la posición al frente.
- [x] La descripción superior sigue al cursor y el anillo `.slot.selected` se
      ve por encima de la carta cruzada.
- [x] Con los overlays ocultos el cursor se ve, pero no aparece la
      descripción ni se revela sola.
- [x] `Ctrl`/`Cmd` + `C` copia con cartas colocadas, respeta el texto
      seleccionado y no copia sin cartas.
- [x] Un comando repetido con una animación en curso se ejecuta una sola vez,
      al quedar libre; los destructivos no se encolan.
- [x] `restartGame` deja la ranura de intención vacía y el cursor en `null`.
- [x] La ayuda de atajos se genera desde `KEYMAPS`, coincide con el
      comportamiento y se abre con `?` y `F1`.
- [x] La iluminación de esquina/lado aparece al usar el teclado y no añade
      capas nuevas.
- [x] `file://` y HTTP arrancan sin errores de JavaScript.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` describen el mapa,
      el cursor y la copia.
- [x] `tarot:settings:v1`, el contrato JSON y `specs/.spec-config.yml` no
      cambian.

## Decisiones

- **Sí:** `S` se engancha al comando único de SPEC 30, sin excepciones: es la
  tecla del tap de overlays, no un alias de `F`.
- **Sí:** mapa por `event.code` (posición física) para que la mnemónica de
  esquinas y lados no dependa del carácter. Se documenta la limitación en
  teclados no QWERTY.
- **Sí:** `B` para barajar. `Alt+S` queda fuera (menú del navegador y guard de
  modificadores) y `Espacio` se reserva para confirmar en la tirada.
- **Sí:** los números solo seleccionan y `Enter` confirma. Permite inspeccionar
  una posición sin comprometerla y deja una sola forma de actuar.
- **Sí:** el cursor reutiliza `selectedPosition`: anillo y descripción superior
  gratis, sin estado paralelo.
- **Sí:** orden de lectura con vuelta, no navegación espacial: `location` se
  repite en las posiciones cruzadas.
- **Sí:** tras confirmar, el cursor se queda, para poder voltear con `Enter`
  otra vez y leer la carta recién colocada.
- **Sí:** `1`–`9` y `0` cubren 10 posiciones; más allá se llega con `N`/`P`.
- **Sí:** ranura única de intención con coalescing, solo para comandos
  encolables. Una FIFO encadenaría animaciones y se sentiría atascada.
- **Sí:** la ayuda vive en «Ajustes», generada desde `KEYMAPS`; no se añade
  overlay ni token de capa.
- **Sí:** `Esc` cierra ayuda, administrador y vuelve de la tirada.
- **No:** persistir atajos, cursor o ayuda. Sin cambios en
  `tarot:settings:v1`.
- **No:** números en el mazo, atajos en el administrador ni buffer de dos
  dígitos.
- **No:** navegación por `Tab`, reasignación de teclas o atajos globales.
- **No:** eventos, bus, store, colas FIFO o tests automatizados.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El teclado duplica la lógica del gesto y divergen | Extraer las acciones a comandos y llamarlas desde ambos caminos; una sola tabla de guards. |
| Teclados no QWERTY cambian la mnemónica | `event.code` mantiene la posición física; documentar que las etiquetas son QWERTY. |
| Extensiones tipo Vimium capturan las letras | No interceptar cuando el evento ya viene `defaultPrevented`; la opción de desactivar atajos queda como paso siguiente. |
| `Ctrl+C` pisa el copiar nativo | Copiar solo si no hay texto seleccionado; aceptar `metaKey`; el botón sigue como alternativa. |
| Mantener una tecla encadena acciones | Ignorar `repeat` y usar la ranura única para los comandos encolables. |
| La ranura se siente lenta al escribir rápido | Solo el último intento cuenta y solo para mover/colocar; los destructivos se descartan. |
| El tap a medias pisa la selección | Todo comando limpia `pendingTap`/`pendingDeckTap` de su pantalla antes de ejecutarse. |
| SPEC 31 asume el toggle único de SPEC 30 | La rama de SPEC 30 entra primero; si no, el tap y `S` no convergen. |
| El barajado por teclado deja estados a medias | `shuffleDeckAnimated` usa `isShuffling` y `shuffleInterval`, que `restartGame` ya cancela. |
| `Espacio` y las flechas hacen scroll | `preventDefault` solo cuando la tecla se resolvió a un comando. |
| El cursor con overlays ocultos no comunica | El anillo sigue visible; se documenta que el modo enfoque oculta las lecturas. |
| Los atajos de una letra chocan con lectores de pantalla en modo formulario | Se documentan; la ayuda vive en «Ajustes» y el táctil no cambia. |

## Lo que **no** está en este spec

- El mapa de gestos, el barajado, el doble toque, la copia o el reinicio
  (SPEC 05, 14, 26, 27, 29).
- El modelo físico del mazo y las cartas invertidas.
- La franja de tirada y las zonas de descripción (SPEC 17, 23, 25); su toggle
  único es de SPEC 30.
- La persistencia, su versión y su contrato.
- Un modo de accesibilidad completo con foco, roles y navegación por `Tab`.
- Desactivar o reasignar atajos desde «Ajustes».
- Atajos en el administrador y números en el mazo.
- Eventos, bus, store, colas FIFO o tests automatizados.
- Cambios en `specs/.spec-config.yml`.
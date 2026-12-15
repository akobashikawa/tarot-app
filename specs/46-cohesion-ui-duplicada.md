# SPEC 46 — Cohesión de la UI duplicada

> **Estado:** Implementado
> **Depende de:** SPEC 22, SPEC 28, SPEC 29, SPEC 31, SPEC 34, SPEC 35, SPEC 41, SPEC 45
> **Fecha:** 2026-12-13
> **Objetivo:** eliminar la duplicación horizontal de la UI —carta/posición,
> teclado/comando, preferencia/ajuste— para que cada regla se escriba una vez y
> no pueda desincronizarse en silencio.

> **Nota:** esta spec no cambia ni un gesto, ni un atajo, ni un texto visible.
> Los cinco bloques que toca están duplicados «por simetría» y hoy solo se
> mantienen sincronizados a mano. Cada uno se sustituye por una sola definición
> de la que se derivan las dos caras.

## Por qué existe este spec

| Duplicado | Dónde | Coste |
| --- | --- | --- |
| Ciclo de descripción de carta y de posición | `app.js` ~4591–4698 + 5 `watch` | ~110 líneas idénticas; la carta reinicia a la variante de su orientación y la posición a `0` **porque sí** |
| Paneles de descripción | plantilla ~2582–2646 | ~64 líneas idénticas salvo el título, el texto y el asunto del `aria-label` |
| Mapas de comando | `ZONE_COMMANDS` 5508, `KEY_GRID` 5522, `COMMAND_TONES` 5550, `COMMAND_BUTTONS` 5571, `KEYMAPS` 5865, `COMMAND_LABELS` 5923, `commands` 6014 | 7 tablas para 19 comandos; añadir uno exige 5 ediciones y el fallback es silencioso (`COMMAND_LABELS[id] ?? id`) |
| Ajustes | `readSettings` 3491 (7 `typeof`), 5 setters, 5 bloques de checkbox | añadir una preferencia exige 4 ediciones; olvidar una es un bug silencioso |
| «¿Hay cartas?» | `placedCardCount` 3888, `hasPlacedCards` 4836, primera cláusula de `hasGameStateToLose` 4816 | tres respuestas a la misma pregunta |
| Superficie del `setup` | `return` 6455–6560 | 133 claves para una plantilla que usa 120; 13 sobran |

El patrón de la casa ya está bien resuelto en otros sitios: la ayuda se genera
desde `KEYMAPS` y `ZONE_COMMANDS` (SPEC 34/41), la copia Markdown comparte
`preferredDescriptionKey` con la pantalla (SPEC 29) y `dispatch` es el único
punto de entrada (SPEC 31). Esta spec extiende esa misma disciplina a lo que
quedó fuera.

## Alcance

**In:**

1. `createDescriptionCycler` + componente `<description-panel>`.
2. `COMMAND_CATALOG` como única fuente de metadatos de comando.
3. `createSettingsStore` con esquema declarativo y `v-for` de toggles.
4. Un solo predicado de cartas colocadas.
5. Reducir la superficie del `setup` a lo que la plantilla usa.
6. Pruebas de las tres primeras piezas y actualización de `AGENTS.md`.

**Fuera de alcance:**

- Cambiar textos, etiquetas, `aria-label`, orden de las variantes o ventanas de
  doble toque.
- Encapsular el estado efímero, los temporizadores o los detectores de toque:
  SPEC 47.
- Unificar `watch(activeScreen)`, pantallas, tokens o el modo de calentado de
  imágenes: SPEC 47 y 48.
- Mover `setup()` a varios archivos.

## 1. Ciclo de descripción

Hoy, para cada panel:

```js
const variants = computed(() => buildDescriptionVariants(entity.value, DEFS));
const index = ref(0);
const variant = computed(() => variants.value[index.value] ?? null);
const text = computed(() => variant.value?.text ?? '');
const label = computed(() => variant.value?.label ?? '');
const count = computed(() => variants.value.length);
const canCycle = computed(() => count.value > 1);
const previousLabel = computed(() => getAdjacent(..., -1)?.label ?? '');
const nextLabel = computed(() => getAdjacent(..., 1)?.label ?? '');
const previous = () => { if (count.value > 1) index.value = (index.value - 1 + count.value) % count.value; };
const next = () => { if (count.value > 1) index.value = (index.value + 1) % count.value; };
```

Sustitución:

```js
// js/ui/description-cycler.js
export const createDescriptionCycler = ({ source, definitions, resetIndex }) => {
  const variants = computed(() => buildDescriptionVariants(source.value, definitions));
  const index = ref(0);
  const variant = computed(() => variants.value[index.value] ?? null);
  const count = computed(() => variants.value.length);
  const canCycle = computed(() => count.value > 1);

  const reset = () => { index.value = resetIndex(variants.value, source.value); };
  // Una sola dependencia compuesta evita cuatro watchers y el re-disparo por
  // identidad de array: la clave es un string estable.
  watch(() => `${source.value?.name ?? ''}|${orientationOf(source.value)}|${count.value}`, reset);
  // Red de seguridad si el número de variantes baja sin cambiar la fuente.
  watch(count, (n) => { if (index.value >= n) index.value = 0; });

  return {
    index, variants, variant, count, canCycle,
    text: computed(() => variant.value?.text ?? ''),
    label: computed(() => variant.value?.label ?? ''),
    previousLabel: computed(() => getAdjacentDescriptionVariant(variants.value, index.value, -1)?.label ?? ''),
    nextLabel: computed(() => getAdjacentDescriptionVariant(variants.value, index.value, 1)?.label ?? ''),
    previous: () => { if (count.value > 1) index.value = (index.value - 1 + count.value) % count.value; },
    next: () => { if (count.value > 1) index.value = (index.value + 1) % count.value; },
  };
};
```

Las dos instancias conservan su política de reinicio, que es la única
diferencia real:

| Panel | `source` | `definitions` | `resetIndex` |
| --- | --- | --- | --- |
| Carta | `cardDescriptionCard` | `CARD_DESCRIPTION_VARIANTS` | `(variants, card) => preferredDescriptionIndex(variants, orientationOf(card))` |
| Posición | `positionDescription` | `POSITION_DESCRIPTION_VARIANTS` | `() => 0` |

La posición reinicia a la primera variante porque una posición no tiene
orientación; se declara explícitamente para que no parezca un olvido.

### Componente `<description-panel>`

Isla nueva en `index.html`, hermana de `card-art-template`:

```html
<script type="text/x-template" id="description-panel-template">
  <aside class="description-panel" :class="[variantClass, { 'above-debug': aboveDebug }]"
         role="status" aria-live="polite">
    <div class="description-head">
      <div v-if="canCycle" class="description-nav description-nav-prev">
        <button type="button" class="description-arrow"
                :aria-label="`Descripción anterior de ${subject}: ${previousLabel}`"
                @click="$emit('previous')">‹</button>
        <span class="description-variant-label">{{ previousLabel }}</span>
      </div>
      <div class="description-title">{{ title }}</div>
      <div v-if="canCycle" class="description-nav description-nav-next">
        <span class="description-variant-label">{{ nextLabel }}</span>
        <button type="button" class="description-arrow"
                :aria-label="`Descripción siguiente de ${subject}: ${nextLabel}`"
                @click="$emit('next')">›</button>
      </div>
    </div>
    <div class="description-current-label">{{ currentLabel }}</div>
    <p class="description-text">{{ text }}</p>
  </aside>
</script>
```

Props: `subject` (`'la carta'` / `'la posición'`), `variantClass`
(`'card-description'` / `'position-description'`), `title`, `text`,
`currentLabel`, `previousLabel`, `nextLabel`, `canCycle`, `aboveDebug`.
Emite `previous` y `next`.

Detalles que **no** pueden cambiar: las dos clases siguen siendo
`.card-description` y `.position-description` (el CSS y los selectores de
`above-debug` dependen de ellas); el `role="status"`, el `aria-live`, el orden
`‹ / etiqueta / título / etiqueta / ›`, los glifos `‹` y `›` y el texto exacto
del `aria-label`. `above-debug` solo aplica a la carta en el mazo con la barra
de debug visible.

## 2. Catálogo de comandos

Una sola tabla de metadatos en `js/core/command-catalog.js`, sin funciones:

```js
export const COMMAND_TONES = ['spreads', 'deck', 'danger', 'help'];

export const COMMAND_CATALOG = {
  openSpreadsScreen:    { label: 'Ir a la tirada',      tone: 'spreads', zone: 'top-left',     keys: { deck: ['KeyQ'], spreads: [] } },
  placeTopCard:         { label: 'Colocar la cima en la posición activa', tone: 'spreads', zone: 'top', keys: { deck: ['ArrowUp'], spreads: [] } },
  advanceDeck:          { label: 'Pasar la cima al fondo', tone: 'deck', zone: 'left',        keys: { deck: ['ArrowLeft'], spreads: [] } },
  bringBottomToTop:     { label: 'Traer la carta del fondo', tone: 'deck', zone: 'right',     keys: { deck: ['ArrowRight'], spreads: [] } },
  recallLastPlacedCard: { label: 'Devolver la última carta colocada', tone: 'spreads', zone: 'bottom', keys: { deck: ['ArrowDown'], spreads: [] } },
  turnDeck:             { label: 'Voltear el mazo',     tone: 'deck',    zone: 'bottom-right', keys: { deck: ['KeyC'], spreads: [] } },
  resetDeckAndSpread:   { label: 'Restablecer mazo y tirada', tone: 'danger', zone: 'bottom-left', keys: { deck: ['KeyZ'], spreads: [] } },
  toggleHelp:           { label: 'Abrir o cerrar la ayuda', tone: 'help', zone: 'top-right', button: 'help-button',
                          keys: { deck: ['KeyE'], spreads: ['KeyE'] } },
  // … el resto: flipTopCard, invertTopCard, invertSelectedCard, shuffleDeck,
  // openDeckScreen, showOverlays, copyReading, selectPosition,
  // moveSelectionNext, moveSelectionPrevious, confirmSelection
};
```

Derivados (nadie los vuelve a declarar):

| Derivado | Se obtiene de |
| --- | --- |
| `ZONE_COMMANDS` | los `zone` del catálogo (zona → id) |
| `DECK_KEYMAP` | `keys.deck` de cada comando |
| `KEYMAPS.spreads` | `keys.spreads` de cada comando |
| `COMMAND_LABELS` | `label` |
| `COMMAND_TONES` (consulta) | `tone` |
| `COMMAND_BUTTONS` | `button` |
| Filas de la ayuda | `label` + `tone` (SPEC 41/42, sin cambios) |

Lo que **no** entra en el catálogo:

- `KEY_GRID` (tecla → zona): es el diagrama físico QWERTY, no un comando, y la
  ayuda lo pinta tal cual.
- Los atajos globales `?`/`F1`, `Esc`, `Ctrl/Cmd+C` y los dígitos: no pasan por
  `KEYMAPS` y siguen en `GLOBAL_KEY_ROWS` / `HELP_EXTRA_ROWS`.
- `run`, `guarded` y `queueable`: son funciones y estado de ejecución; se
  vinculan en `app.js` con `handlers`, como hoy.

`commands` pasa a construirse recorriendo el catálogo:

```js
const commands = Object.fromEntries(Object.entries(COMMAND_CATALOG).map(([id, meta]) => [
  id,
  { run: handlers[id], guarded: !!meta.guarded, queueable: !!meta.queueable },
]));
```

`guarded`/`queueable` se declaran también en el catálogo para que la prueba
pueda verificar la política; `run` no.

## 3. Ajustes con esquema

```js
// js/core/settings-store.js
export const SETTINGS_STORAGE_KEY = 'tarot:settings:v1';
export const SETTINGS_VERSION = 1;

export const SETTINGS_FIELDS = [
  { key: 'activeDeckId',         kind: 'id',      pattern: DECK_ID_PATTERN,   fallback: DEFAULT_DECK_ID },
  { key: 'activeSpreadId',       kind: 'id',      pattern: SPREAD_ID_PATTERN, fallback: DEFAULT_SPREAD_ID },
  { key: 'showDebugBar',         kind: 'boolean', fallback: false },
  { key: 'showSpreadStrip',      kind: 'boolean', fallback: true },
  { key: 'showCardDescription',  kind: 'boolean', fallback: true },
  { key: 'showPositionDescription', kind: 'boolean', fallback: true },
  { key: 'reversedCards',        kind: 'boolean', fallback: false },
];

export const createSettingsStore = ({ storage, warn = console.warn }) => {
  let stored = read();                    // defaults + campos válidos
  return {
    get: (key) => stored[key],
    patch: (values) => { /* merge de campos conocidos + setItem */ },
    clear: () => { /* removeItem + defaults */ },
    isAvailable: () => available,
  };
};
```

- `read()` conserva el comportamiento tolerante actual: `localStorage`
  bloqueado, JSON corrupto, `version` distinta, id inválido y tipo incorrecto
  se ignoran con el mismo aviso por consola.
- `patch` sigue escribiendo **solo** los campos que cambia, sobre la copia
  leída, y añade `version: 1`.
- `available` sigue siendo un `ref` en `app.js` que se actualiza con el
  resultado de cada operación; el store no conoce Vue.

En la plantilla, los cinco toggles se declaran como datos:

```js
const SETTINGS_TOGGLES = [
  { key: 'showDebugBar', label: 'Franja de debug' },
  { key: 'showSpreadStrip', label: 'Franja de tirada' },
  { key: 'showCardDescription', label: 'Descripción de la carta' },
  { key: 'showPositionDescription', label: 'Descripción de la posición' },
];
const setSetting = (key, value) => { /* ref + patch */ };
```

El bloque «Cartas» (`reversedCards` con su párrafo de ayuda) se queda escrito a
mano: es un toggle con texto explicativo, no una fila de visibilidad.

## 4. Un solo predicado

```js
const placedCardCount = computed(() => spread.value.positions.filter((p) => p.card).length);
const hasPlacedCards = computed(() => placedCardCount.value > 0);
const hasGameStateToLose = () =>
  hasPlacedCards.value ||
  placementHistory.length > 0 ||
  deck.value.some((card) => card.faceUp || isReversed(card)) ||
  deck.value.some((card, index) => card.deckIndex !== index);
```

`placedCardCount` sigue exportado porque la plantilla lo usa para deshabilitar
«Copiar». Los tres consumidores actuales (`copyButtonHint`, `useSelectedDeck`,
`useSelectedSpread`, `resetGame`) leen el mismo valor.

## 5. Superficie del `setup`

Se retiran del `return` las 13 claves que la plantilla no lee, verificadas por
grep sobre el `#app`:

`coordinateX`, `coordinateY`, `nextCard`, `isCounting`, `changeSpread`,
`spreadStatus`, `direction`, `litSide`, `litCorner`, `activeSide`,
`activeCorner`, `buttonFlash`, `positionDescription`.

De ellas, `isCounting` queda además **eliminada**: hoy no la usa nadie.
`spreadStatus` y `positionDescription` se quedan como valores internos (los usan
`debugLine` y `description-rich`, respectivamente). El resto son ayudantes de
`zoneClass`, `flipAngle` o el cambio de tirada.

Criterio para el futuro: el `return` del `setup` es el contrato con la
plantilla; si una clave no aparece en el `#app`, no se devuelve.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/description-cycler.test.js` | una variante → `canCycle` falso y `previous`/`next` no-op; tres variantes → ciclo circular en ambos sentidos; carta invertida arranca en «Invertida»; carta sin ese campo arranca en la primera; la posición arranca siempre en `0`; cambiar de entidad reinicia; `label`/`previousLabel`/`nextLabel` siguen el orden de `SPEC 22` |
| `tests/command-catalog.test.js` | los 19 comandos tienen `label`; `tone` es `null` o uno de `COMMAND_TONES`; `ZONE_COMMANDS` es biyectiva con los `zone`; ninguna tecla se repite dentro de una pantalla; toda tecla mapeada existe en el catálogo; `resetDeckAndSpread` es `danger` y no `queueable`; toda fila de ayuda generada tiene acción distinta del id |
| `tests/settings-store.test.js` | defaults con storage vacío; JSON corrupto → defaults con aviso; `version` distinta → defaults; id inválido → fallback; booleano con tipo incorrecto → fallback; campo desconocido se descarta; `patch` conserva el resto; `clear` borra la clave; storage que lanza → `isAvailable()` falso y la app sigue |

Los tests de Vue (`description-cycler`) importan `ref`, `computed`, `watch` y
`nextTick` de `vue` (devDependency de SPEC 45) y no necesitan DOM.

## Plan de implementación

1. `COMMAND_CATALOG` + derivados + `tests/command-catalog.test.js`. La ayuda y
   los flashes deben verse idénticos: se verifica con la matriz.
2. `createSettingsStore` + esquema + `tests/settings-store.test.js`; después el
   `v-for` de la plantilla.
3. `createDescriptionCycler` + `tests/description-cycler.test.js`; después el
   componente `description-panel` y sus dos usos.
4. Predicados y superficie del `setup`.
5. Actualizar `AGENTS.md` (mapa de archivos, «una regla, una definición») y
   `KNOWLEDGE.md` si describe los mapas de comandos.

> **Nota de implementación:** la lista de tonos válidos que nació junto al
> catálogo se llama `TONE_NAMES` para no conservar el nombre del mapa
> `COMMAND_TONES` que este spec retira. Los commits se agruparon por paso
> (catálogo, ajustes, descripciones, predicados y superficie, documentación) y
> la verificación incluyó la tabla de ayuda y los dos paneles en Chromium.

## Criterios de aceptación

- `npm test` verde con los 3 archivos nuevos (quedaron 94 tests en total).
- No queda ningún identificador `COMMAND_LABELS`, `COMMAND_TONES` (como mapa),
  `COMMAND_BUTTONS` ni `previousCardDescription`/`nextPositionDescription`.
- `wc -l public/js/app.js` baja al menos 150 líneas respecto a SPEC 45
  (quedó en 2.984: −216).
- `grep -c "const .*Description" public/js/app.js` se reduce a las dos llamadas
  al cycler más los `computed` de contexto.
- Matriz manual de comandos y descripciones idéntica, incluidos `aria-label` y
  el orden de las etiquetas laterales.
- La tabla de ayuda generada es idéntica, fila por fila, a la de hoy.

## Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Las 8 esquinas/lados del mazo con ratón y con teclado (`Q W E A S D Z X C`) | mismo comando, mismo tono, mismo destello |
| 2 | Tabla de ayuda: teclas del mazo y de la tirada | mismas filas y mismos puntos de tono |
| 3 | Todas las teclas de la tirada (`1–0`, `N`/`P`, flechas, `Enter`, `S`, `Q`, `C`) | mismas acciones |
| 4 | `Ctrl/Cmd+C` en la tirada con y sin selección de texto | copia la lectura o copia nativo |
| 5 | Carta con 3 variantes: flechas y etiqueta actual | ciclo circular y etiqueta correcta |
| 6 | Carta invertida con y sin `description-inverted` | arranca en «Invertida» o en la primera |
| 7 | Posición con y sin `description-alt` | arranca en «Lectura principal» |
| 8 | Cambiar de carta, de orientación y de posición | el índice vuelve a la variante correcta |
| 9 | Los 5 ajustes: alternar, recargar | persisten y no se pisan entre sí |
| 10 | Ajustes con `localStorage` bloqueado | aviso en «Almacenamiento» y la app sigue |
| 11 | Deshabilitado de «Copiar» con 0 y con 1 carta | igual que antes |
| 12 | «Restaurar valores por defecto» | igual que antes |

## Decisiones

- **D1** El catálogo declara metadatos (etiqueta, tono, zona, teclas, botón,
  guardas); las funciones siguen en `app.js`. Evita ciclos y permite probar la
  política sin Vue.
- **D2** El componente de descripción recibe `subject` como texto (`la carta` /
  `la posición`) en lugar de montar el `aria-label` con concatenaciones
  distintas: el texto final debe ser idéntico al actual.
- **D3** La carta y la posición conservan su política de reinicio distinta, pero
  ahora declarada en un parámetro con nombre.
- **D4** No se toca el `watch(activeScreen)` duplicado: pertenece a SPEC 47,
  que es donde vive el ciclo de vida del estado efímero.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El `aria-label` cambia una palabra y rompe la accesibilidad | el test de plantilla no puede cubrirlo: matriz manual caso 5 y revisión del texto en el diff |
| El `v-for` de toggles pierde el `id`/`for` o el foco | los toggles actuales no usan `id`; se revisa foco con teclado en el caso 9 |
| El catálogo omite una tecla y desaparece un atajo | `tests/command-catalog.test.js` compara contra la lista de 19 comandos y la matriz del caso 1/3 |
| El `watch` compuesto del cycler reinicia de más | la clave usa `name`, orientación y número de variantes; el test cubre cambio de carta, de orientación y de longitud |
| `vue` como devDependency deriva de la versión del navegador | mismo test de versión de SPEC 45 |

## Lo que **no** está en este spec

- Encapsular el estado efímero, los temporizadores ni los detectores de toque.
- Unificar pantallas, tokens, `z-index` ni el calentado de imágenes.
- Cambiar la persistencia, los contratos, los textos visibles o los gestos.

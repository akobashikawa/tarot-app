# SPEC 50 — Selección, carta ampliada y corte

> **Estado:** Implementado
> **Depende de:** SPEC 14, SPEC 17, SPEC 25, SPEC 30, SPEC 31, SPEC 33, SPEC 35, SPEC 41, SPEC 42, SPEC 43, SPEC 44, SPEC 46, SPEC 47, SPEC 49
> **Fecha:** 2026-12-15
> **Objetivo:** Completar la interacción de la cuadrícula con selección, volteo, carta ampliada y corte en la carta seleccionada, y hacer que el toque sobre la carta del mazo alterne los mismos overlays que el puntero.

## Por qué existe este spec

SPEC 49 dejó la cuadrícula como una vista de consulta y volteo mediante doble toque, sin selección táctil ni vista ampliada. En el mazo, además, el toque sobre la carta no hacía nada y solo el puntero alternaba los overlays.

Este spec convierte la cuadrícula en una interacción completa —seleccionar, voltear, ampliar, recorrer y cortar— y alinea el toque de la carta del mazo con el tap del puntero. La carta ampliada y el corte son vistas/acciones sobre el mismo `deck.value`; no cambian el contrato de cartas ni crean estado persistente.

## Alcance

**In:**

- Toque en el grid:
  - una carta no seleccionada se selecciona al instante;
  - un toque sobre la carta ya seleccionada la voltea tras la ventana de doble toque;
  - un doble toque sobre la carta seleccionada y boca arriba abre su carta ampliada;
  - en cualquier otro caso, el doble toque equivale a un toque simple (selecciona o voltea una sola vez).
- Carta ampliada:
  - ocupa la pantalla con la cara o el dorso reales, respetando `faceUp`, `reversed` e `imageFit`;
  - usa el arte final (`CardArt` sin `thumbnailOnly`, con la miniatura como marcador mientras carga);
  - arranca con la descripción oculta;
  - un toque alterna la descripción; un doble toque vuelve al grid;
  - `Esc` vuelve al grid; `Q` vuelve directamente al mazo;
  - `←`/`↑`/`PageUp` muestran la carta anterior y `→`/`↓`/`PageDown` la siguiente, con vuelta circular y mostrando el dorso si la carta está boca abajo;
  - `Enter`/`Espacio`/`S` alternan la descripción;
  - la selección y la página del grid siguen a la carta ampliada; al cerrar la ampliada se conservan.
- Corte del mazo:
  - botón «Cortar» en la cabecera del grid y de la ampliada;
  - tecla `K` en grid y en ampliada;
  - la carta seleccionada pasa a la cima y las anteriores pasan al fondo en el mismo orden;
  - conserva `faceUp`, `reversed` y el `deckIndex` original de cada carta;
  - no toca la tirada ni `placementHistory`;
  - deshabilitado/inoperante sin selección, con mazo de una carta o si la seleccionada ya es la cima;
  - tras cortar, la misma carta queda seleccionada en el índice 0, página 0 y scroll arriba; si estaba ampliada, sigue ampliada.
- Mazo:
  - un toque sobre la carta alterna el mismo conjunto de overlays que el tap del puntero (franja de tirada y descripción), respetando `showSpreadStrip` y `showCardDescription`;
  - el doble toque sobre la cara sigue volteando la cima.
- Visibilidad como estado de vista:
  - la descripción y la franja de tirada se controlan con el estado efímero de overlays existente (`overlaysHidden`/`spreadStripRevealed`), no con propiedades de carta;
  - abrir la ampliada oculta los overlays (la descripción arranca oculta);
  - alternar en la ampliada usa ese mismo estado y, al volver al mazo, se conserva;
  - las preferencias siguen filtrando la visibilidad.
- Comandos y ayuda:
  - nuevos comandos y teclas para la ampliada y el corte;
  - `KEYMAPS` distingue `deckGrid` de `deckGridExpanded`;
  - la ayuda derivada muestra la tabla de la carta ampliada y actualiza `Esc`/`Q`/`K`;
  - botón «Cortar» con el mismo estado habilitado/deshabilitado que la tecla `K`.
- Pruebas puras de corte, resolución de toque, recorrido circular y sesión; pruebas de catálogo, tap detector, overlays y estilos; verificación de navegador.
- Actualizar `README.md`, `public/guia.html`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Cambiar el contrato de mazo, los assets o el pipeline de imágenes.
- Persistir la selección, la página, la carta ampliada o el estado de overlays.
- Añadir animaciones nuevas de apertura, cierre o corte (más allá del volteo existente).
- Reordenar arrastrando, colocar desde el grid o editar la tirada.
- Carta ampliada de cartas ya colocadas en la tirada.
- Cambiar el doble toque de la franja de tirada o el gesto de la pila.
- Copiar o guardar la lectura desde la ampliada.
- Gestos de zoom, pellizco o rotación dentro de la ampliada.

## Modelo de datos

`deck.value` sigue siendo la única fuente de orden y orientación. La sesión del grid añade estado efímero:

```js
// public/js/ui/deck-grid-session.js
const gridSession = {
  page,                 // ref
  pageSize,             // ref, 4 | 9
  selectedDeckIndex,    // ref, índice en deck.value o null
  isExpanded,           // ref, false por defecto
  expandedDeckIndex,    // computed: isExpanded ? selectedDeckIndex : null
  reset(),              // página 0, sin selección y sin ampliada
  expandSelectedCard(), // true si la seleccionada está boca arriba
  collapseExpanded(),   // vuelve al grid conservando página y selección
  moveExpanded(offset), // anterior/siguiente con vuelta circular
};
```

Funciones puras en `public/js/core/deck-grid.js`:

```js
export const cutDeckAt = (cards, index) => [
  ...cards.slice(index),
  ...cards.slice(0, index),
];

// selected/faceUp describen el estado al iniciar el toque;
// doubleTap indica que llegó el segundo toque dentro de la ventana.
export const resolveGridTap = ({ selected, faceUp, doubleTap }) => {
  if (!selected) return 'select';
  if (doubleTap && faceUp) return 'expand';
  return 'flip';
};

export const wrapDeckIndex = (index, offset, length) =>
  ((index + offset) % length + length) % length;
```

Reglas del estado de toque en el grid:

1. Un toque sobre una carta no seleccionada selecciona **de inmediato**; el segundo toque dentro de la ventana no añade otra acción.
2. Un toque sobre una carta seleccionada programa `flip` al vencer la ventana de 300 ms.
3. Un doble toque sobre una carta que ya estaba seleccionada y boca arriba cancela el `flip` y abre la ampliada.
4. Un doble toque sobre una carta seleccionada boca abajo ejecuta un único `flip`.
5. `resolveGridTap` es la única decisión de acción; la ventana y el registro de toques siguen en `createTapDetector`.

La carta ampliada sigue a `selectedDeckIndex`. `moveExpanded(offset)` actualiza la selección y la página con `selectByDeckIndex`/`wrapDeckIndex`; al llegar al extremo da la vuelta. Si la carta ampliada queda boca abajo, la vista muestra su dorso y no hay descripción visible.

El corte se ejecuta en el handler de `cutDeckAtSelected`:

```js
const index = gridSelectedDeckIndex.value;
if (index === null || index <= 0 || deck.value.length <= 1) return;
deck.value = cutDeckAt(deck.value, index);
gridSelectCard(0); // selección 0, página 0; si está ampliada, sigue ampliada
```

`deckIndex` no se renumera; el reset existente detecta el orden alterado y pide confirmación.

### Comandos y atajos nuevos

```js
openDeckScreen: {
  keys: { spreads: ['KeyQ'], deckGrid: ['KeyQ'], deckGridExpanded: ['KeyQ'] },
},
cutDeckAtSelected: {
  label: 'Cortar el mazo en la carta seleccionada',
  tone: 'deck',
  keys: { deckGrid: ['KeyK'], deckGridExpanded: ['KeyK'] },
},
expandPreviousCard: {
  label: 'Ampliar la carta anterior',
  keys: { deckGridExpanded: ['ArrowLeft', 'ArrowUp', 'PageUp'] },
},
expandNextCard: {
  label: 'Ampliar la carta siguiente',
  keys: { deckGridExpanded: ['ArrowRight', 'ArrowDown', 'PageDown'] },
},
toggleExpandedOverlays: {
  label: 'Mostrar u ocultar la descripción de la carta ampliada',
  keys: { deckGridExpanded: ['Enter', 'NumpadEnter', 'Space', 'KeyS'] },
},
```

`createCommandTables` añade `keymapDeckGridExpanded`; `KEYMAPS.deckGridExpanded` se selecciona en `onKeyDown` cuando `activeScreen === 'deckGrid' && gridExpandedDeckIndex !== null`. El botón «Cortar» llama a `dispatch('cutDeckAtSelected')` y comparte el estado habilitado con `K`:

```js
const canCutGrid = computed(() =>
  gridSelectedDeckIndex.value !== null &&
  gridSelectedDeckIndex.value > 0 &&
  deck.value.length > 1);
```

### Overlays y descripción

- No se añade estado por carta. La visibilidad de la descripción y de la franja sigue en `createOverlaysSession`.
- Al abrir la ampliada se llama a `hideOverlays()`; la descripción arranca oculta.
- El toque en la ampliada y `Enter`/`Espacio`/`S` llaman a `toggleOverlays()`.
- Al mostrar overlays desde el grid/ampliada también se activa `spreadStripRevealed`, para que el estado de vista sea coherente al volver al mazo.
- `cardDescriptionCard` devuelve la carta ampliada cuando `activeScreen === 'deckGrid'` y `expandedDeckIndex !== null`; si está boca abajo o `showCardDescription` está apagado, devuelve `null`.
- El panel reutiliza `<description-panel>` y `createDescriptionCycler`; las flechas de variante no cuentan como toque de la carta.
- En el mazo, `deckTaps` alterna overlays con un toque simple sobre `'pointer'` o `'card'`; el doble toque sobre `'card'` sigue volteando la cima.

## Plan de implementación

1. `core/deck-grid.js`: añadir `cutDeckAt`, `resolveGridTap` y `wrapDeckIndex`, con pruebas puras de corte (cima, última, medio, inválido, sin mutar el array), resolución de toques en todos los estados y recorrido circular (incluido mazo de una carta).
2. `ui/deck-grid-session.js`: añadir `isExpanded`, `expandedDeckIndex`, `expandSelectedCard`, `collapseExpanded`, `moveExpanded` y limpieza en `reset()`/clamp; ampliar `tests/deck-grid-session.test.js`.
3. `core/tap-detector.js`: pasar el `context` del primer toque a `onDouble`; añadir prueba que fije la compatibilidad con los callbacks existentes.
4. Catálogo y tablas: añadir los cuatro comandos nuevos, `KeyK` en ambos mapas del grid, `deckGridExpanded` en `KEYMAPS`/`createCommandTables` y pruebas de catálogo/duplicados.
5. `app.js` interacción del grid: aplicar selección inmediata, resolver toque simple/doble con `resolveGridTap`, abrir/cerrar ampliada, navegar con vuelta, `Esc` por capas y `Q` directo al mazo; exponer `gridExpandedCard`/`canCutGrid`.
6. Corte: handler `cutDeckAtSelected`, botón «Cortar» en la cabecera (visible en grid y ampliada, deshabilitado según `canCutGrid`) y actualización de selección/página/scroll tras cortar.
7. Plantilla/estilos de la ampliada: capa opaca dentro de `.deck-grid-screen`, carta centrada con arte final y `reversed`, controles de cabecera por encima, `touch-action: manipulation`; panel de descripción reutilizado; `grid.css` ajustado.
8. Overlays y mazo: `hideOverlays()` al abrir la ampliada, toggle compartido con revelado del pestillo desde `deckGrid`, fuente de descripción para la ampliada y tap simple sobre `'card'` en el mazo.
9. Ayuda derivada (`keymapDeckGridExpanded`, tabla «Carta ampliada», `Esc`/glosario), `tests/styles.test.js` si cambia una capa, documentación y verificación de navegador.

## Criterios de aceptación

- [x] En el grid, un toque en una carta no seleccionada la selecciona de inmediato.
- [x] Un toque en una carta seleccionada la voltea una sola vez tras la ventana de doble toque.
- [x] Un doble toque en una carta seleccionada boca arriba abre la ampliada; en carta no seleccionada o boca abajo equivale a un toque simple.
- [x] La ampliada respeta `faceUp`, `reversed` e `imageFit`, y carga el arte final con la miniatura como marcador.
- [x] La ampliada arranca con la descripción oculta.
- [x] Un toque en la ampliada alterna la descripción; un doble toque vuelve al grid.
- [x] En la ampliada, `Esc` vuelve al grid y `Q` vuelve directamente al mazo.
- [x] En la ampliada, `←`/`↑`/`PageUp` y `→`/`↓`/`PageDown` recorren cartas con vuelta circular; las boca abajo muestran su dorso y no tienen descripción.
- [x] `Enter`/`Espacio`/`S` alternan la descripción en la ampliada.
- [x] La selección y la página del grid siguen a la carta ampliada y se conservan al cerrar.
- [x] La visibilidad de descripción/franja es estado de vista compartido: abrir la ampliada la oculta y las preferencias siguen filtrando.
- [x] El botón «Cortar» y `K` están disponibles en grid y ampliada; se deshabilitan sin selección, con una carta o con la cima seleccionada.
- [x] Cortar deja a la carta seleccionada en la cima, las anteriores al fondo en el mismo orden, conserva `faceUp`/`reversed`/`deckIndex` y no toca la tirada.
- [x] Después de cortar, la misma carta queda seleccionada en índice 0, página 0 y scroll arriba; si estaba ampliada, sigue ampliada.
- [x] En el mazo, un toque simple sobre la carta alterna los mismos overlays que el puntero, respetando las preferencias; el doble toque sigue volteando la cima.
- [x] `npm test` pasa con las pruebas nuevas y actualizadas.
- [x] No se crean claves nuevas en `localStorage` ni cambia `tarot:settings:v1`.
- [x] La ayuda muestra la tabla de la carta ampliada y las teclas nuevas; la guía y la documentación reflejan los cambios.
- [x] La verificación de navegador cubre toques, ampliada, navegación circular, corte y tap de carta del mazo.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/deck-grid.test.js` | `cutDeckAt` en índice 0, medio, último e inválido; no muta la entrada; conserva referencias; `resolveGridTap` en los cinco casos; `wrapDeckIndex` circular y longitud 1. |
| `tests/deck-grid-session.test.js` | Expandir solo con seleccionada boca arriba; cerrar conservando selección/página; `moveExpanded` circular actualizando página; clamp/cierre al menguar el mazo; `reset` limpia la ampliada. |
| `tests/tap-detector.test.js` | `onDouble` recibe el contexto del primer toque; los simples y dobles existentes no cambian. |
| `tests/command-catalog.test.js` | Catálogo con 28 comandos; `KeyK` en `deckGrid` y `deckGridExpanded`; `keymapDeckGridExpanded` y sus teclas; `openDeckScreen` con `KeyQ` en las tres pantallas; sin duplicados. |
| `tests/overlays-session.test.js` | Mostrar desde `deckGrid` activa el pestillo; ocultar/mostrar compartido; `hideOverlays` al abrir la ampliada. |
| `tests/styles.test.js` | La ampliada no declara tokens nuevos y usa capas locales dentro de la pantalla; hojas en orden. |

### Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Tocar carta no seleccionada en grid; tocar otra | Selección inmediata; solo una seleccionada |
| 2 | Tocar carta seleccionada boca abajo | Se voltea una vez |
| 3 | Tocar carta seleccionada boca arriba | Se voltea una vez; no abre la ampliada |
| 4 | Doble toque en carta seleccionada boca arriba | Abre la ampliada; no la voltea |
| 5 | Doble toque en carta no seleccionada o boca abajo | Equivale a un toque simple |
| 6 | Abrir ampliada con descripción visible en el mazo | La descripción arranca oculta |
| 7 | Tocar la ampliada; doble toque en la ampliada | Alterna descripción; doble toque vuelve al grid |
| 8 | Navegar ampliada con flechas y PageUp/PageDown | Recorre circularmente, muestra dorso de boca abajo, conserva página/selección al cerrar |
| 9 | `Enter`/`Espacio`/`S` en la ampliada | Alterna descripción; flechas del panel siguen funcionando |
| 10 | `Esc` en ampliada y `Q` en ampliada | `Esc` vuelve al grid; `Q` vuelve al mazo |
| 11 | Pulsar K o «Cortar» con carta del medio seleccionada | Carta a la cima, anteriores al fondo; misma selección en página 0 |
| 12 | Cortar con carta ampliada | Sigue ampliada y en índice 0; el botón se deshabilita si ya es cima |
| 13 | Cortar sin selección, con una carta o con la cima | Botón deshabilitado; K no hace nada |
| 14 | Tocar la carta del mazo fuera del puntero | Alterna franja + descripción como el puntero |
| 15 | Con `showSpreadStrip` o `showCardDescription` apagados | El toque no muestra lo deshabilitado por preferencias |
| 16 | Recargar tras ampliar/cortar | Arranca en el mazo; sin persistencia nueva |

## Decisiones

- **D1 — Una sola fuente de orden: `deck.value`.** Corte, ampliada y grid operan sobre el mismo array; no hay copias ni estado por carta.
- **D2 — Selección inmediata; volteo/ampliación tras la ventana.** La selección no espera 300 ms; el volteo de una seleccionada sí, para distinguir el doble toque que abre la ampliada.
- **D3 — Doble toque fuera de «seleccionada boca arriba» es un toque simple.** Evita acciones ocultas y hace predecible el gesto.
- **D4 — La ampliada sigue a la selección.** Navegar cambia selección y página; al cerrar se conservan. No hay un índice ampliado independiente.
- **D5 — Recorrido circular en la ampliada.** Facilita revisar cartas desde cualquier extremo; el grid normal conserva su selección lineal sin vuelta.
- **D6 — Las cartas boca abajo se amplían mostrando su dorso.** No se fuerza `faceUp`; la descripción no aparece.
- **D7 — La visibilidad es estado de la vista del mazo.** Se reutilizan `overlaysHidden`/`spreadStripRevealed` y las preferencias; no hay flag de descripción por carta. Abrir la ampliada oculta overlays; toggle los comparte con el mazo.
- **D8 — El corte es una rotación pura.** No hay confirmación ni animación; conserva orientaciones y `deckIndex`; el reset existente ya detecta el orden alterado.
- **D9 — Corte disponible en grid y ampliada.** Botón «Cortar» y `K` comparten estado; deshabilitado si no hay selección o la cima ya es la seleccionada.
- **D10 — El toque en la carta del mazo es el mismo toggle que el puntero.** Un único estado de overlays para ambos objetivos; no cambia el doble toque que voltea.
- **D11 — Arte final solo en la ampliada.** El grid sigue con miniaturas; la ampliada pide el arte final con la miniatura como marcador.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El doble toque simple/ampliada compite con el volteo | `resolveGridTap` concentra la decisión y se prueba en los cinco estados; la ventana sigue siendo la de `createTapDetector` |
| La selección inmediata se pisa con el segundo toque | El contexto del primer toque viaja a `onDouble`; un doble sobre no seleccionada no añade acción |
| El scroll del grid se desincroniza al navegar o cortar dentro de la ampliada | `selectByDeckIndex` actualiza página y el `watch(gridPage)` sincroniza el scroller; se prueba en navegador |
| El toque en el panel de descripción se interpreta como toque de la carta | El panel vive en `.description-layer`; solo los objetivos `.grid-card`/`.grid-expanded-card` arman el toque |
| Las flechas del panel de descripción disparan navegación de cartas | Los botones enfocados conservan la activación nativa y el panel queda fuera del detector de cartas |
| Abrir la ampliada oculta también la franja y confunde | Es el mismo estado de vista del mazo; la decisión está documentada y se verifica al volver al mazo |
| El corte y el mapa de páginas quedan desfasados | La carta seleccionada se fija en 0 y la página en 0; el scroll se recoloca con `watch(gridPage)` |
| El corte de una carta boca abajo cambia su orientación | `cutDeckAt` solo reordena referencias; prueba explícita de `faceUp`/`reversed` |

## Lo que **no** está en este spec

- Persistir selección, página, ampliada u overlays.
- Animar la apertura/cierre de la ampliada o el corte.
- Cambiar el contrato de mazo, las imágenes o las miniaturas.
- Reordenar arrastrando, colocar o editar la tirada desde el grid o la ampliada.
- Ampliar cartas ya colocadas en la tirada.
- Zoom, pellizco o rotación en la ampliada.
- Copiar la lectura desde la ampliada.
- Cambiar el doble toque de la franja o los gestos de la pila.

Cada uno de esos puntos, si llega, va en su propia spec.

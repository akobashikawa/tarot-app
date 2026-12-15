# SPEC 49 — Mazo en cuadrícula y franja al colocar

> **Estado:** Implementado
> **Depende de:** SPEC 14, SPEC 17, SPEC 23, SPEC 25, SPEC 26, SPEC 31, SPEC 34, SPEC 35, SPEC 41, SPEC 42, SPEC 43, SPEC 44, SPEC 45, SPEC 46, SPEC 47, SPEC 48
> **Fecha:** 2026-12-14
> **Objetivo:** Dar al mazo una presentación en cuadrícula accesible desde la esquina inferior izquierda para localizar y voltear cartas, revelando además la franja al colocar una carta cuando las preferencias lo permitan.

## Por qué existe este spec

La pantalla del mazo solo ofrece la pila: para localizar una carta entre 78 hay que pasarlas de una en una. La cuadrícula resuelve esa tarea mostrando varias cartas a la vez, en su orden real y con su orientación real, sin convertirse en un segundo mazo.

El mapa de gestos actual tiene dos problemas de producto:

1. La esquina inferior izquierda (`Z`) ejecuta el reset, una acción destructiva y poco frecuente que ya está disponible con confirmación en la ayuda («⟲ Reiniciar», SPEC 42).
2. La esquina superior izquierda (`Q`) abre la tirada, que es una acción frecuente y debe conservar su acceso directo, también por teclado.

Por eso este spec no toca `Q` y da `Z` a la cuadrícula. Además, la franja de la tirada arranca oculta y colocar una carta sin verla deja al usuario a ciegas. La colocación pasa a revelar la franja cuando esa visibilidad no contradice las preferencias.

## Alcance

**In:**

- `openDeckGrid`: nuevo comando en la esquina inferior izquierda, con tono `deck`, tecla `Z` derivada de `KEY_GRID` y guardia de mazo ocupado.
- `resetDeckAndSpread` deja de ser un comando de zona y de teclado. `resetGame()` sigue existiendo como función interna para «⟲ Reiniciar» de la ayuda, con su confirmación actual.
- Pantalla `deckGrid` en `screenStack`, hermana de `spreads`, `admin` y `help`; se apila desde el mazo y vuelve con `Q`, `Esc` o el botón «← Mazo».
- Proyección del mismo `deck.value`: orden actual, `faceUp` y `reversed` reales. Las cartas ya colocadas en la tirada no aparecen.
- Doble toque o doble click sobre una carta: alterna solo su `faceUp`, sin tocar `reversed`, sin arrastrar, reordenar ni colocar desde el grid.
- Paginación pura en `public/js/core/deck-grid.js`: 4 cartas en pantallas estrechas y 9 en anchas, scroll vertical con `scroll-snap`.
- Sesión efímera `createDeckGridSession`: página, tamaño de página, selección y ventana de páginas montadas; `reset()` al abrir y al reiniciar la lectura.
- Solo se montan la página visible y sus adyacentes; las demás son secciones vacías que conservan la altura del scroll.
- Teclado del grid: flechas para la selección, `Enter`/`Espacio` para voltear la carta seleccionada y `PageUp`/`PageDown` para cambiar de página.
- `revealOnPlacement()` en `createOverlaysSession`, llamado desde `placeTopCard` solo si la carta se colocó de verdad.
- Nueva hoja `public/styles/grid.css`, enlazada en `index.html` en orden de cascada, con la capa `--z-screen` y la superficie `--surface-deck`.
- Pruebas de paginación, catálogo, sesión del grid, revelado de franja y contratos de CSS.
- Actualizar `README.md`, `public/guia.html`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` para reflejar el nuevo mapa de gestos y la presentación.

**Fuera de alcance:**

- Vista unificada con las cartas ya colocadas en la tirada.
- Reordenar el mazo, llevar una carta a la cima o colocarla desde el grid.
- Descripción de carta seleccionada, notas o lectura dentro del grid.
- Otras presentaciones alternativas (abanico, lista, mosaico libre) o un selector de presentaciones.
- Persistir la presentación, la página o la selección en `tarot:settings:v1`.
- Cambiar `Q`, la esquina superior izquierda, el doble toque de la franja o la confirmación del reset.
- Cambiar el contrato de mazo, las imágenes, las miniaturas o el arte.
- Añadir arrastre, zoom, pellizco, rotación de dos dedos o barajado dentro del grid.

## Modelo de datos

`deck.value` no cambia: sigue siendo el array ordenado de cartas de ejecución, con `faceUp`, `reversed` y `deckIndex`. El grid no guarda copias de cartas.

```js
// public/js/core/deck-grid.js
export const GRID_PAGE_SIZE_COMPACT = 4;
export const GRID_PAGE_SIZE_WIDE = 9;
export const GRID_WIDE_MIN_WIDTH = 601;

export const gridPageSizeForWidth = (width) =>
  width >= GRID_WIDE_MIN_WIDTH ? GRID_PAGE_SIZE_WIDE : GRID_PAGE_SIZE_COMPACT;

export const gridPageCount = (cardCount, pageSize) => /* páginas, mínimo 1 */;
export const clampGridPage = (page, cardCount, pageSize) => /* página válida */;
export const gridPageCards = (deck, page, pageSize) => /* [{ card, deckIndex }] */;
export const gridPageForIndex = (deckIndex, pageSize) => /* página que lo contiene */;
export const gridPageWindow = (page, pageCount) => /* páginas visibles y adyacentes */;
```

La sesión de UI posee solo estado efímero:

```js
// public/js/ui/deck-grid-session.js
const gridSession = {
  page,                // ref, 0-based
  pageSize,            // ref, 4 | 9
  selectedDeckIndex,   // ref, índice en deck.value o null
  pageCount,           // computed
  cards,               // computed: [{ card, deckIndex }] de la página actual
  mountedPages,        // computed: ventana de páginas a montar
  reset,               // vuelve a página 0, sin selección
  nextPage,            // avanza y ajusta la selección
  previousPage,        // retrocede y ajusta la selección
  goToPage,            // fija una página concreta
  selectByDeckIndex,   // selección directa desde el doble toque
  moveSelection,       // mueve la selección en orden de lectura
};
```

`reset()` deja `page = 0`, `selectedDeckIndex = null` y recoloca el scroll del contenedor al inicio. La página no se recuerda entre aperturas ni entre recargas. `resetReading()` llama al `reset()` de esta sesión.

El catálogo de comandos queda así para el grid:

```js
openDeckGrid: {
  label: 'Ver las cartas en cuadrícula',
  zone: 'bottom-left',
  tone: 'deck',
  guarded: true,
},
openDeckScreen: {
  label: 'Volver al mazo',
  keys: { spreads: ['KeyQ'], deckGrid: ['KeyQ'] },
},
moveGridSelectionNext: {
  label: 'Siguiente carta en la cuadrícula',
  keys: { deckGrid: ['ArrowRight', 'ArrowDown'] },
},
moveGridSelectionPrevious: {
  label: 'Carta anterior en la cuadrícula',
  keys: { deckGrid: ['ArrowLeft', 'ArrowUp'] },
},
gridNextPage: {
  label: 'Página siguiente de la cuadrícula',
  keys: { deckGrid: ['PageDown'] },
},
gridPreviousPage: {
  label: 'Página anterior de la cuadrícula',
  keys: { deckGrid: ['PageUp'] },
},
flipGridCard: {
  label: 'Voltear la carta seleccionada en la cuadrícula',
  tone: 'deck',
  keys: { deckGrid: ['Enter', 'NumpadEnter', 'Space'] },
},
```

`resetDeckAndSpread` desaparece del catálogo. `KEY_GRID` no cambia: `KeyZ` sigue apuntando a `bottom-left` y ahora resuelve `openDeckGrid`. `createCommandTables` añade `keymapDeckGrid` derivado de `keysFor('deckGrid')`.

### Semántica de visibilidad de la franja

`revealOnPlacement()` vive en `createOverlaysSession` y solo actúa si `showSpreadStrip` es `true`:

1. Si la preferencia está apagada, no cambia nada: ni `overlaysHidden` ni `spreadStripRevealed`.
2. Si está encendida, limpia `overlaysHidden` y activa `spreadStripRevealed`.
3. `spreadStripVisible` sigue siendo la única decisión de pintado: preferencia && no oculto && revelado.

`placeTopCard()` llama a `revealOnPlacement()` después de colocar la carta, no antes. Si no hay posición activa o el mazo está vacío, no revela. El gesto hacia arriba, `ArrowUp` y una intención encolada comparten el mismo camino porque todos ejecutan el mismo comando.

## Plan de implementación

1. Crear `public/js/core/deck-grid.js` con las funciones puras y `tests/deck-grid.test.js`. Casos: 4/9 por ancho, página 0 con mazo vacío, cálculo de páginas, clamp, cartas con su `deckIndex`, página de un índice, ventana de páginas y cambio de tamaño de página.
2. Crear `public/js/ui/deck-grid-session.js` y sus pruebas con Vue real (como `tests/overlays-session.test.js`). Verificar `reset`, paginación, selección, clamp al cambiar el largo del mazo y ventana de páginas montadas.
3. Ampliar `COMMAND_CATALOG` y `createCommandTables` con `openDeckGrid`, `openDeckScreen` en `deckGrid`, los comandos de selección, página y volteo, y retirar `resetDeckAndSpread`. Actualizar `tests/command-catalog.test.js`; el catálogo pasa de 19 a 24 entradas.
4. En `app.js`, añadir `deckGrid` a `screenStack`, `KEYMAPS` y la higiene de `watch(activeScreen)`; conectar `openDeckGrid`, `openDeckScreen`, `Esc`, foco y botón «← Mazo». Retirar el handler de reset del catálogo y conservar `resetGame()` para `resetFromHelp`.
5. Añadir la pantalla y la hoja `grid.css`: secciones de página con `scroll-snap`, 2×2 o 3×3 según ancho, indicador de página, botón de volver, capa `var(--z-screen)` y superficie `var(--surface-deck)`. Montar `CardArt` con `thumbnailOnly`/`CardBackArt` solo en `mountedPages`.
6. Conectar el scroll a la sesión: página derivada de `scrollTop`, snap vertical, `PageUp`/`PageDown`, resize con `gridPageSizeForWidth` y conservación del primer índice visible al cambiar de tamaño.
7. Añadir doble toque con `createTapDetector` y cancelación si el puntero se mueve más de 10 px para no romper el scroll; conectar `flipGridCard` a la carta real de `deck.value[deckIndex]`. Un toque simple no hace nada.
8. Añadir `revealOnPlacement()` a `createOverlaysSession`, llamarlo desde `placeTopCard` solo tras una colocación válida y cubrirlo con pruebas: preferencia encendida/apagada, franja ya visible y colocación fallida.
9. Actualizar la ayuda derivada (`keyboardHelp.deckGrid`, tabla de gestos, diagrama QWERTY con `Z` en tono `deck`, glosario), `tests/styles.test.js` (nueva hoja y capa) y la documentación (`README.md`, `guia.html`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md`).

## Criterios de aceptación

- [x] `Z` y el gesto hacia la esquina inferior izquierda abren la pantalla del grid; `Q` y la esquina superior izquierda siguen abriendo la tirada.
- [x] La esquina inferior izquierda ya no reinicia nada; «⟲ Reiniciar» de la ayuda conserva su confirmación y vuelve al mazo al completarse.
- [x] `resetDeckAndSpread` no existe en `COMMAND_CATALOG`, `DECK_KEYMAP` ni `KEY_FEEDBACK`; `resetGame()` sigue siendo la única implementación del reset.
- [x] El grid muestra solo las cartas que quedan en `deck.value`, en su orden actual, empezando por la cima.
- [x] Cada carta refleja su `faceUp` y su `reversed`: dorso, cara al derecho o cara invertida.
- [x] El doble toque o doble click voltea solo `faceUp` de esa carta y no modifica `reversed` ni el orden.
- [x] Al abrir el grid se ve la página 0; al cerrarlo y reabrirlo se vuelve a la página 0.
- [x] En ventanas de hasta 600 px se ven 4 cartas por página; desde 601 px se ven 9.
- [x] El scroll es vertical, con una página por sección y `scroll-snap`; solo se montan la página actual y las adyacentes.
- [x] `Q`, `Esc` y «← Mazo» vuelven al mazo desde el grid.
- [x] Las flechas mueven la selección, `Enter`/`Espacio` voltean la selección y `PageUp`/`PageDown` cambian de página.
- [x] Colocar una carta con el gesto hacia arriba o con `ArrowUp` revela la franja cuando `showSpreadStrip` está activo, aunque estuviera en modo enfoque.
- [x] Con `showSpreadStrip` apagado, colocar una carta no modifica `overlaysHidden` ni `spreadStripRevealed`.
- [x] `npm test` pasa con `tests/deck-grid.test.js`, `tests/deck-grid-session.test.js`, `tests/command-catalog.test.js`, `tests/overlays-session.test.js` y `tests/styles.test.js` actualizados.
- [x] No se escribe ninguna clave nueva en `localStorage` ni cambia `tarot:settings:v1`.
- [x] La ayuda muestra la nueva acción de la esquina inferior izquierda y `Z` con tono `deck`; la tirada conserva `Q` y el doble toque de la franja.
- [x] `README.md`, `guia.html`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` describen el nuevo gesto, el reset solo en ayuda y la presentación en cuadrícula.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/deck-grid.test.js` | Tamaño 4/9 por ancho; página mínima con mazo vacío; páginas exactas; clamp; `gridPageCards` conserva `deckIndex`; `gridPageForIndex`; ventana de páginas; cambio de tamaño sin salir de rango. |
| `tests/deck-grid-session.test.js` | `reset` vuelve a página 0 y sin selección; siguiente/anterior página; selección lineal con y sin selección previa; clamp cuando cambia el largo del mazo; ventana de montaje. |
| `tests/command-catalog.test.js` | 24 comandos; `bottom-left` = `openDeckGrid`; `KeyZ` = `openDeckGrid`; `resetDeckAndSpread` ausente; `keymapDeckGrid` con sus teclas y sin duplicados; `openSpreadsScreen` conserva `top-left`. |
| `tests/overlays-session.test.js` | `revealOnPlacement` revela con preferencia activa; no toca nada con preferencia apagada; no duplica estado si la franja ya estaba visible. |
| `tests/styles.test.js` | `grid.css` enlazada en orden; `.deck-grid-screen` usa `var(--z-screen)`; no se declaran `--z-*` ni `--surface-*` fuera de `tokens.css`. |

### Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Arrastrar el puntero a abajo izquierda desde el mazo | Se abre el grid; el feedback es dorado; no se reinicia nada |
| 2 | Pulsar `Q` en el mazo y en el grid | En el mazo abre la tirada; en el grid vuelve al mazo |
| 3 | Abrir y cerrar el grid con `Esc`, `Q` y «← Mazo» | Vuelve al mazo sin alterar orden ni orientaciones |
| 4 | Abrir la ayuda y pulsar «⟲ Reiniciar» con cartas colocadas | Confirma, reinicia y vuelve al mazo; cancelar mantiene la ayuda |
| 5 | Ventana de 360 px y de 900 px | 4 cartas en 2×2 y 9 en 3×3, sin desbordes |
| 6 | Desplazar una página y saltar con `PageDown`/`PageUp` | El snap cae en páginas completas y el indicador coincide |
| 7 | Voltear una carta con doble toque y otra con `Enter` | Cambia solo su cara; `reversed` y el orden no cambian |
| 8 | Intentar arrastrar una carta dentro del grid | No se mueve, no se reordena y el scroll sigue funcionando |
| 9 | Colocar con gesto arriba o `ArrowUp` con la franja oculta y la preferencia activa | La franja y la descripción de la cima aparecen |
| 10 | Repetir el caso 9 con «Franja de tirada» apagada en Ajustes | La franja no aparece y el modo enfoque no cambia |
| 11 | Abrir el grid con el mazo animando o barajando | No se abre; el comando se descarta |
| 12 | Recargar la página tras usar el grid | Arranca en el mazo, página 0, sin preferencias nuevas |

## Decisiones

- **D1 — El grid es una pantalla, no un modo de la pila.** La pila tiene `Interact`, puntero, barajado y gestos que no aplican al grid; una pantalla evita condicionales en todos esos caminos y reutiliza la pila de pantallas existente.
- **D2 — Una sola fuente: `deck.value`.** El grid es una proyección, no una copia. Abrir o cerrar no altera el mazo; voltear desde el grid se refleja en la pila y en el barajado protegido.
- **D3 — Solo las cartas que quedan en el mazo.** Las colocadas son copias en `spread.positions`; incluirlas exigiría un modelo unificado y otro alcance.
- **D4 — `Z` y abajo izquierda para el grid; reset solo en la ayuda.** El reset es destructivo y poco frecuente, ya tiene confirmación y vive en la ayuda; la esquina pasa a una acción de consulta no destructiva.
- **D5 — `Q` y arriba izquierda se conservan para la tirada.** Es una acción frecuente, tiene acceso por teclado y no se sacrifica por el grid.
- **D6 — Scroll-snap con 4/9 automático.** 4 cartas en pantallas de hasta 600 px y 9 desde 601 px; una página vertical por sección. Evita un selector extra y mantiene la cuadrícula legible.
- **D7 — Página y selección efímeras.** Cada apertura empieza en la página 0; `resetReading()` limpia la sesión. No se añade persistencia.
- **D8 — Solo página visible y adyacentes montadas.** Se respeta el presupuesto de la caché de arte y se usan miniaturas; las secciones vacías mantienen la altura del scroll.
- **D9 — La colocación revela la franja solo si la preferencia está activa.** Colocar es una señal de intención de ver la tirada, pero no debe contradecir «Franja de tirada» apagada en Ajustes.
- **D10 — Sin reordenar, colocar ni describir desde el grid.** La primera versión resuelve localizar y voltear; el resto merece otra spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El doble toque entra en conflicto con el scroll táctil | `touch-action: pan-y`; el toque se cancela si el puntero se mueve más de 10 px; solo se arma el doble toque sobre una carta |
| Al montar solo páginas adyacentes, una página lejana se ve vacía al saltar | Secciones de altura completa para todas las páginas; las páginas montadas se recalculan al cambiar `page`; prueba de salto con `PageDown` |
| Cambiar el ancho cambia 4↔9 y descoloca la página actual | `gridPageSizeForWidth` + `gridPageForIndex` conservan el primer índice visible; `clampGridPage` evita páginas fuera de rango |
| El reset deja de ser evidente al salir de la esquina | La ayuda mantiene «⟲ Reiniciar» con confirmación; la ayuda y la guía documentan el cambio; la esquina nueva tiene tono `deck`, no `danger` |
| La revelación de franja pisa el modo enfoque del usuario | Solo ocurre con `showSpreadStrip` activo; con la preferencia apagada no se toca `overlaysHidden` ni el pestillo |
| El grid se abre mientras el mazo anima y muestra datos a medio cambio | `openDeckGrid` es `guarded: true`; el comando se descarta si `isDeckBusy` |
| La pantalla del grid no cubre franja, puntero o descripciones | `.deck-grid-screen` es opaca, usa `var(--z-screen)` y `var(--surface-deck)`; `cardDescriptionCard` devuelve `null` en `deckGrid` |
| La ayuda o la guía quedan desactualizadas | La tabla de gestos y teclas se deriva del catálogo; se actualizan el diagrama QWERTY y los textos estáticos de `guia.html` |

## Lo que **no** está en este spec

- Vista unificada de cartas del mazo y cartas colocadas en la tirada.
- Reordenar, llevar a la cima, enviar al fondo o colocar desde el grid.
- Descripción, notas o lectura por carta dentro del grid.
- Otras presentaciones del mazo o un selector de presentaciones.
- Persistir la presentación, la página, la selección o el tamaño de página.
- Cambiar `Q`, la esquina superior izquierda, el doble toque de la franja o la confirmación del reset.
- Cambiar el contrato del mazo, las imágenes, las miniaturas o el arte.
- Añadir arrastre, zoom, pellizco, rotación o barajado dentro del grid.
- Pruebas de navegador, capturas de regresión o automatización de la interfaz.

Cada uno de esos puntos, si llega, va en su propia spec.

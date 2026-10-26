# SPEC 10 — Refactorizar los identificadores del código al inglés

> **Estado:** Implementado
> **Depende de:** SPEC 01–09
> **Fecha:** 2026-10-26
> **Objetivo:** Renombrar al inglés todos los identificadores del código —variables, funciones, propiedades, clases CSS, atributos y valores de enum internos— sin cambiar el comportamiento, los textos de la interfaz ni los datos visibles.

## Por qué existe este spec

El archivo mezcla convenciones: SPEC 09 introdujo `AVAILABLE_DECKS`, `backImage`, `cards`, `getCardImageUrl` y `deckBackImage`, mientras el resto sigue en español (`mazo`, `tirada`, `puntero`, `franjaCompacta`, clases como `.hueco` y `.franja-tirada`). La mezcla obliga a traducir mentalmente en cada cambio y hace que las specs nuevas elijan nombres por imitación. Este spec unifica todo el código en inglés y actualiza la convención del repo; no toca el producto.

## Alcance

**In:**

- Renombrar constantes, funciones y datos a nivel de módulo en `public/index.html`.
- Renombrar las propiedades del modelo (`nombre`, `ubicacion`, `posiciones`, `rotacion`, `carta`, `bocaArriba`) y los `id` de las tiradas.
- Renombrar el estado, los `computed`, los métodos y las claves del `return` de `setup()`; también la instancia de depuración (`vm` → `app`).
- Renombrar variables de plantilla, bindings, manejadores y atributos HTML (`data-indice` → `data-index`).
- Renombrar clases CSS, custom properties y la transición `fundido` → `fade`.
- Renombrar los valores de enum internos: pantallas, tipo de dirección, lados y esquinas.
- Renombrar la clave declarada de `localStorage`, aunque hoy no se use.
- Actualizar `AGENTS.md`: convención de nombres y resumen de arquitectura hasta SPEC 09.
- Auditar que no queden identificadores en español y que no haya referencias rotas.

**Fuera de alcance (para specs futuros):**

- Cualquier cambio de comportamiento, incluida la alineación con SPEC 08 (fallback `tres-cartas` y persistencia real), que el código actual no implementa.
- Traducir comentarios, textos de UI, nombres de cartas o nombres de posiciones.
- Renombrar assets: `rws`, `public/decks/rws.json`, `public/img/decks/rws/`, `major_00.png`, etc.
- Cambiar `README.md` o specs anteriores: son documentos en español y registro histórico.
- Añadir toolchain, tests automatizados o scripts permanentes al repo.
- Reorganizar `public/index.html` en módulos, componentes o archivos.

## Modelo de datos

No introduce estructuras nuevas: renombra las existentes. El resultado:

```js
const MAJOR_ARCANA_NAMES = [/* valores visibles en español */];
const SUITS = ['ESPADAS', 'BASTOS', 'COPAS', 'OROS'];
const NUMBERS = ['1', …, '10', 'SOTA', 'CABALLO', 'REINA', 'REY'];
const DECK = [/* nombres visibles en español */];

const SPREADS = [
  {
    id: 'three-cards',
    name: 'TRES CARTAS',
    location: { x: 0, y: 0 },
    positions: [
      { name: 'PRESENTE', location: { x: 0.0, y: 0 }, rotation: 0 },
      { name: 'PASADO',   location: { x: -1.1, y: 0 }, rotation: 0 },
      { name: 'FUTURO',   location: { x: 1.1, y: 0 }, rotation: 0 },
    ],
  },
  {
    id: 'celtic-cross',
    name: 'CRUZ CELTA',
    location: { x: 0, y: 0 },
    positions: [
      { name: 'CORAZON', location: { x: 0.0, y: 0.0 }, rotation: 0 },
      { name: 'CRUZ',    location: { x: 0.0, y: 0.0 }, rotation: 90 },
      // … resto de posiciones
    ],
  },
];

const DEFAULT_SPREAD_STORAGE_KEY = 'tarot:default-spread:v1'; // declarada, sin uso todavía
const INITIAL_DEFAULT_SPREAD = 'celtic-cross';

const defaultSpreadId = ref(INITIAL_DEFAULT_SPREAD);
const spread = ref(copySpread(getSpreadDefinition(defaultSpreadId.value)));
const selectedSpreadId = ref(defaultSpreadId.value);

// Posición ocupada: { name, faceUp }
```

Convenciones:

- American English; `camelCase` para JS y `kebab-case` para CSS; constantes `UPPER_SNAKE_CASE`; refs DOM con sufijo `Ref`; manejadores `on*`; booleanos con `is*` cuando aclare.
- `name` es un valor visible (español), no un identificador.
- Las ubicaciones siguen en anchos de hueco, `x` a la derecha e `y` abajo; `rotation` en grados (0/90).
- La app sigue arrancando con `celtic-cross` y sin leer/escribir `localStorage`: comportamiento actual, ajeno a este spec.
- Los comentarios siguen en español, pero actualizan los nombres de código que citan para no quedar obsoletos (por ejemplo, `vm.bocaArriba` → `app.faceUp`).
- Quedan en español y no se tocan: comentarios, textos de UI (`← Mazo`, `⚙ Tiradas`, `Usar como default`, `Tiradas disponibles`, `Definición JSON`, `DEFAULT`, `posiciones`), nombres de cartas y posiciones (`0: EL LOCO`, `PRESENTE`, `CORAZON`), nombre y descripción del mazo (`Rider-Waite-Smith`, descripciones de `rws.json`) y rutas/archivos (`rws`, `major_00.png`, `public/img/decks/...`).

## Glosario de identificadores

### Módulo y datos

| Antes | Después |
| --- | --- |
| `NOMBRES_MAYORES` | `MAJOR_ARCANA_NAMES` |
| `PALOS` | `SUITS` |
| `NUMEROS` | `NUMBERS` |
| `MAZO` | `DECK` |
| `TIRADAS` | `SPREADS` |
| `CLAVE_TIRADA_DEFAULT` | `DEFAULT_SPREAD_STORAGE_KEY` |
| `TIRADA_DEFAULT_INICIAL` | `INITIAL_DEFAULT_SPREAD` |
| `definicionTirada` | `getSpreadDefinition` |
| `copiarTirada` | `copySpread` |
| `posicionCruzada` | `isCrossedPosition` |
| `nombre` (propiedad) | `name` |
| `ubicacion` | `location` |
| `posiciones` | `positions` |
| `rotacion` | `rotation` |
| `carta` | `card` |
| `bocaArriba` | `faceUp` |
| `tres-cartas` | `three-cards` |
| `cruz-celta` | `celtic-cross` |
| `tarot:tirada-default:v1` | `tarot:default-spread:v1` |

### Estado, computed y métodos

| Antes | Después |
| --- | --- |
| `punteroRef`, `cartaRef`, `lienzoRef` | `pointerRef`, `cardRef`, `canvasRef` |
| `posX`, `posY` | `pointerX`, `pointerY` |
| `estaArrastrando` | `isDragging` |
| `coordX`, `coordY` | `coordinateX`, `coordinateY` |
| `mazo` | `deck` |
| `cima` | `topCard` |
| `conteando`, `armado`, `barajando` | `isCounting`, `isArmed`, `isShuffling` |
| `temporizadorArmado`, `intervaloBarajado` | `armTimer`, `shuffleInterval` |
| `barajar` | `shuffle` |
| `tiradaDefaultId`, `tiradaSeleccionadaId` | `defaultSpreadId`, `selectedSpreadId` |
| `tirada`, `tiradas` | `spread`, `spreads` |
| `tiradaSeleccionada`, `jsonTiradaSeleccionada` | `selectedSpread`, `selectedSpreadJson` |
| `seleccionarTirada` | `selectSpread` |
| `posicionActiva`, `estadoTirada` | `activePosition`, `spreadStatus` |
| `franjaCompacta`, `limitesFranja`, `estiloVistaFranja`, `estiloHuecoFranja` | `isStripCompact`, `stripBounds`, `stripViewStyle`, `stripSlotStyle` |
| `pantallaActiva` | `activeScreen` |
| `abrirAdminTiradas` | `openSpreadsAdmin` |
| `desplazamiento` | `pan` |
| `ajustarVista` | `shouldFitView` |
| `contenidoTirada` | `getSpreadBounds` |
| `fijarDesplazamiento` | `setPan` |
| `limitarEje` | `clampAxis` |
| `zoomMinimo` | `getMinZoom` |
| `ajustarVistaATirada` | `fitViewToSpread` |
| `tokenAjusteVista`, `programarAjusteVista` | `fitViewToken`, `scheduleFitView` |
| `escalar` | `zoomTo` |
| `alRodar` | `onWheel` |
| `alPonerPuntero` | `onPointerDown` |
| `alMoverPuntero` | `onPointerMove` |
| `alQuitarPuntero` | `onPointerUp` |
| `punterosVista`, `pellizco` | `viewPointers`, `pinch` |
| `toquePendiente`, `temporizadorDobleToque` | `pendingTap`, `doubleTapTimer` |
| `limpiarToquePendiente` | `clearPendingTap` |
| `posicionSeleccionada` | `selectedPosition` |
| `aplicarDobleToque`, `registrarToque`, `resolverHueco` | `applyDoubleTap`, `registerTap`, `findSlotAt` |
| `saliendo`, `salida`, `nombreSaliente`, `sinTransicion` | `isExiting`, `exitOffset`, `outgoingName`, `noTransition` |
| `cambiarTirada`, `aplicarTiradaDefault` | `changeSpread`, `applyDefaultSpread` |
| `giro` | `flipAngle` |
| `deslizamientoX`, `deslizamientoY` | `slideX`, `slideY` |
| `alTerminarTransicion` | `onTransitionEnd` |
| `anchoCarta`, `altoCarta` | `cardWidth`, `cardHeight` |
| `umbral`, `umbralVertical` | `thresholdX`, `thresholdY` |
| `direccion` | `direction` |
| `ladoEncendido`, `esquinaEncendida` | `litSide`, `litCorner` |
| `medirCarta`, `alRedimensionar` | `measureCard`, `onResize` |
| `punteroInteract` | `pointerInteract` |
| `ocultarImagenFallida` | `hideFailedImage` |
| `vm` | `app` |

Se conservan tal cual los nombres que ya están bien en inglés: `AVAILABLE_DECKS`, `availableDecks`, `currentDeckId`, `currentDeck`, `deckBackImage`, `getCardImageUrl`, `getCardImageFilename`, `zoom`, `token`, `id`.

### Variables locales y abreviaturas

| Antes | Después |
| --- | --- |
| `definicion` (local/plantilla) | `definition` / `spreadDefinition` |
| `posicion`, `indice` | `position`, `index` |
| `pantalla` (watcher) | `screen` |
| `partes`, `palo`, `numero` | `parts`, `suit`, `number` |
| `palosArchivo`, `numerosArchivo` | `suitFilenames`, `numberFilenames` |
| `paloArchivo`, `numeroArchivo` | `suitFilename`, `numberFilename` |
| `definida`, `evento` | `definedImage`, `event` |
| `idx`, `res` | `deckIndex`, `response` |
| `d`, `l`, `c`, `z` | `gesture`, `bounds`, `bounds`, `scale` |
| `progreso`, `razon` | `progress`, `ratio` |
| `ejeX`, `ejeY` | `ratioX`, `ratioY` |
| `mayor`, `menor` | `dominantRatio`, `secondaryRatio` |
| `vertical`, `horizontal` | `verticalEdge`, `horizontalEdge` |
| `nuevo`, `ancla` | `nextZoom`, `anchor` |
| `previa`, `info` | `previousPointer`, `pointerInfo` |
| `distancia`, `medio` | `distance`, `midpoint` |
| `caja`, `dentro` | `box`, `isInside` |
| `candidatos`, `enEtiqueta`, `enCarta` | `candidates`, `isOverLabel`, `isOverCard` |
| `estabaSeleccionada`, `eraLaMisma` | `wasSelected`, `wasSamePendingTap` |
| `inicioX`, `inicioY`, `cancelado` | `startX`, `startY`, `isCanceled` |
| `hueco` (entrada de puntero) | `slot` |
| `a`, `b` (punteros del pellizco) | `firstPointer`, `secondPointer` |
| `e` (parámetro de evento) | `event` |
| `p`, `r` | `pointer`, `rect` |
| `cx`, `cy` | `canvasCenterX`, `canvasCenterY` |
| `centroX`, `centroY` | `centerX`, `centerY` |
| `mitadAncho`, `mitadAlto` | `halfWidth`, `halfHeight` |
| `girada` | `isRotated` |
| `etiqueta`, `etiquetaArriba`, `etiquetaAbajo` | `label`, `labelTop`, `labelBottom` |
| `lienzo` | `canvas` |
| `contenido` | `bounds` |
| `ancho`, `alto` (límites de la franja) | `width`, `height` |

Se mantienen las abreviaturas convencionales: `id`, `x`, `y`, `dx`, `dy`, `i`, `j`.

En `setPan` y `zoomTo`, los locales `d`/`c` se llaman `nextPan`/`anchorOffset` para no confundirlos con `gesture`/`bounds`. En `stripBounds`, la proporción local se llama `cardHeightRatio` para no ocultar el ref `cardHeight`.

### Valores de enum

| Antes | Después |
| --- | --- |
| `'mazo' \| 'tiradas' \| 'adminTiradas'` | `'deck' \| 'spreads' \| 'adminSpreads'` |
| `tipo: 'cardinal' \| 'esquina'` | `kind: 'cardinal' \| 'corner'` |
| `lado: 'izquierda' \| 'derecha' \| 'arriba' \| 'abajo'` | `side: 'left' \| 'right' \| 'top' \| 'bottom'` |
| `esquina: 'superior-izquierda' \| …` | `corner: 'top-left' \| 'top-right' \| 'bottom-left' \| 'bottom-right'` |
| `'superior' \| 'inferior'` (vertical) | `'top' \| 'bottom'` |
| `mayor` (propiedad del objeto dirección) | `strength` |
| `dataset.indice` | `dataset.index` |

El objeto de dirección queda como `{ kind, side, corner, strength }`.

### Clases CSS, custom properties y HTML

| Antes | Después |
| --- | --- |
| `.pila` | `.stack` |
| `.carta` | `.card` |
| `.carta-siguiente` | `.next-card` |
| `.dorso` | `.back` |
| `.cara` | `.face` |
| `.carta-imagen` | `.card-image` |
| `.puntero` | `.pointer` |
| `.circulo-armado` | `.armed-circle` |
| `.conteando` | `.counting` |
| `.armado` | `.armed` |
| `.franja-tirada` | `.spread-strip` |
| `.tirada-vista` | `.spread-view` |
| `.hueco` | `.slot` |
| `.activa` | `.active` |
| `.cruzada` | `.crossed` |
| `.numero` | `.number` |
| `.mini-carta` | `.mini-card` |
| `.boca-arriba` | `.face-up` |
| `.etiqueta` | `.label` |
| `.etiqueta.arriba` | `.label.above` |
| `.cuadrante` | `.corner-zone` |
| `.cuadrante.superior-izquierda/derecha`, `.inferior-izquierda/derecha` | `.corner-zone.top-left/top-right`, `.bottom-left/bottom-right` |
| `.encendido` | `.lit` |
| `.semicirculo` | `.semicircle` |
| `.semicirculo.izquierda/derecha/arriba/abajo` | `.semicircle.left/right/top/bottom` |
| `.zona-coordenadas` | `.coordinates` |
| `.pantalla-tiradas` | `.spreads-screen` |
| `.boton-volver` | `.back-button` |
| `.boton-admin` | `.admin-button` |
| `.tirada-lienzo` | `.spread-canvas` |
| `.carta-girada` | `.rotated-card` |
| `.carta-colocada` | `.placed-card` |
| `.seleccionada` | `.selected` |
| `.pantalla-admin` | `.admin-screen` |
| `.admin-contenido`, `.admin-seccion`, `.admin-lista` | `.admin-content`, `.admin-section`, `.admin-list` |
| `.fila-tirada`, `.fila-nombre`, `.fila-detalle` | `.spread-row`, `.row-name`, `.row-detail` |
| `.distintivo` | `.badge` |
| `.boton-default` | `.default-button` |
| `.arrastrando` | `.dragging` |
| `.sin-transicion` | `.no-transition` |
| `.compacta` | `.compact` |
| `name="fundido"` y `.fundido-*` | `name="fade"` y `.fade-*` |
| `@keyframes titilar` / `animation: titilar` | `@keyframes blink` / `animation: blink` |
| `--ancho-hueco` | `--slot-width` |
| `--alto-hueco` | `--slot-height` |
| `data-indice` | `data-index` |

`.admin-json` ya está en inglés y no cambia. `#app` tampoco.

Todos los selectores CSS, los `querySelector`, los `classList.contains` y los estilos inline que citan estos nombres se actualizan en el mismo paso.

## Plan de implementación

1. **Constantes, datos e ids.** Renombrar `MAJOR_ARCANA_NAMES`, `SUITS`, `NUMBERS`, `DECK`, `SPREADS`, `DEFAULT_SPREAD_STORAGE_KEY`, `INITIAL_DEFAULT_SPREAD`, `getSpreadDefinition`, `copySpread` e `isCrossedPosition`; las propiedades `name`, `location`, `positions`, `rotation`, `card` y `faceUp`; los ids `three-cards` y `celtic-cross`; y sus referencias en `setup`, plantilla y JSON del administrador. Conservar los valores visibles en español. Prueba manual: la app carga; la franja, la pantalla de tiradas y el administrador funcionan como antes; el JSON muestra `id`, `name`, `location`, `positions` y `rotation`; sin errores en consola.
2. **Estado, computed, métodos y plantilla.** Renombrar el estado, los `computed`, los métodos y las claves del `return` (`pointerRef`, `cardRef`, `canvasRef`, `deck`, `spread`, `topCard`, `isDragging`, `isCounting`, `isArmed`, `isShuffling`, `activeScreen`, `pan`, `direction`, etc.); las variables de plantilla (`position`, `index`, `spreadDefinition`); los manejadores (`onWheel`, `onPointerDown`…); los objetos de dirección (`kind`, `side`, `corner`, `strength`); y la instancia de depuración `vm` → `app`. Actualizar los comentarios que citan nombres viejos. Prueba manual: gestos cardinales y de esquina, navegación a tiradas, barajado por pulsación, colocación y volteo, franja, zoom/pan/pellizco/doble toque, botones y administrador; `app` en consola expone el estado; sin warnings de Vue.
3. **CSS, HTML y DOM.** Renombrar clases, custom properties, la transición `fade`, `data-index`, los selectores DOM (`.label`, `.rotated-card`, `.crossed`) y los estilos inline. Prueba manual: la app se ve igual; no hay estilos rotos; el zoom, el pan y el doble toque siguen encontrando huecos y etiquetas; las pantallas siguen fundiéndose.
4. **AGENTS.md y auditoría final.** Actualizar la convención a «identificadores en inglés; comentarios y UI en español» con ejemplos (`cardRef`, `isDragging`) y refrescar el resumen de arquitectura hasta SPEC 09, describiendo el comportamiento real (arranque con cruz celta y sin persistencia). Ejecutar `node --check` sobre el bloque `<script>` inline extraído y la auditoría grep contra el glosario; los únicos aciertos permitidos son comentarios, UI y valores visibles. Prueba manual: recorrer la matriz de aceptación en escritorio y en ancho móvil.

## Criterios de aceptación

- [ ] `node --check` pasa sobre el `<script>` inline extraído de `public/index.html`.
- [ ] No quedan identificadores en español en declaraciones, `return` de `setup`, bindings de plantilla, propiedades del modelo, selectores/clases CSS, custom properties ni valores de enum; la auditoría solo encuentra comentarios, UI y valores visibles.
- [ ] Las constantes, funciones y datos coinciden con el glosario (`DECK`, `SPREADS`, `MAJOR_ARCANA_NAMES`, `INITIAL_DEFAULT_SPREAD`, `copySpread`…).
- [ ] Las tiradas se identifican como `three-cards` y `celtic-cross`; las pantallas como `deck`, `spreads` y `adminSpreads`; las direcciones como `left`, `right`, `top`, `bottom`, `top-left`, etc.
- [ ] `DEFAULT_SPREAD_STORAGE_KEY` vale `tarot:default-spread:v1` y sigue declarada sin uso.
- [ ] El JSON del administrador muestra las claves `id`, `name`, `location`, `positions` y `rotation`, con valores visibles en español; no aparece `nombre`, `ubicacion` ni `rotacion`.
- [ ] La app sigue arrancando con la cruz celta y no lee ni escribe `localStorage`; el comportamiento de SPEC 08 no cambia.
- [ ] Pantalla del mazo: carta, siguiente dorso, franja, coordenadas, cuatro gestos cardinales, esquinas, esquina superior izquierda que navega y barajado por pulsación larga funcionan.
- [ ] Pantalla de tiradas: zoom mínimo que encaja, máximo 3×, anclaje al cursor y al punto medio del pellizco, pan limitado, doble toque para colocar/voltear y botón «← Mazo».
- [ ] Administrador: lista, distintivo DEFAULT, JSON de solo lectura, «Usar como default» y «← Tiradas»; los botones no disparan pan ni doble toque.
- [ ] Las imágenes de cartas y dorsos cargan y el fallback de texto/gradiente sigue funcionando.
- [ ] No hay errores de consola ni warnings de Vue; ningún binding queda `undefined`.
- [ ] Todas las clases y custom properties están en inglés y aplicadas; el aspecto visual es idéntico.
- [ ] `app` sustituye a `vm` y expone todas las claves del `setup` en inglés.
- [ ] `AGENTS.md` ya no pide identificadores en español y su resumen cubre SPEC 01–09.
- [ ] No cambian `README.md`, las specs 01–09, `public/decks/rws.json`, las imágenes ni `specs/.spec-config.yml`.

## Decisiones

- **Sí:** un solo spec transversal con cuatro pasos commiteables. Partirlo dejaría la app con naming mixto y duplicaría la verificación manual. **No:** dos specs (JS/datos y CSS/HTML).
- **Sí:** renombrar todo el código, incluidas clases CSS, custom properties, atributos HTML y enums internos. **No:** limitarse a JS y datos: la mezcla seguiría visible en cada plantilla.
- **Sí:** UI, comentarios y valores visibles en español; los comentarios actualizan solo los nombres de código que citan. **No:** traducir la app ni los datos de las cartas.
- **Sí:** renombrar los ids internos (`three-cards`, `celtic-cross`) y los enums. **No:** tocar los ids de assets (`rws`, `major_00`) ni las rutas de imágenes.
- **Sí:** renombrar la clave de `localStorage` a `tarot:default-spread:v1`. **No:** migración: la app nunca ha escrito esa clave, así que no hay datos que conservar. Si la persistencia llega después, usará la clave nueva.
- **Sí:** conservar el comportamiento actual, incluido el arranque con cruz celta y la ausencia de persistencia. **No:** alinear SPEC 08 en este spec: sería un cambio funcional con otra verificación.
- **Sí:** normalizar también los nombres que ya estaban en inglés: constantes `UPPER_SNAKE_CASE`, refs con sufijo `Ref`, manejadores `on*`, booleanos `is*`, sin abreviaturas opacas (`posX` → `pointerX`, `vm` → `app`). **No:** dejar convenciones mezcladas.
- **Sí:** el glosario de este spec es el contrato del renombrado. **No:** traducción libre por zona del archivo.
- **Sí:** pasos por capas (datos → lógica → CSS/HTML → documentación/auditoría). **No:** pasos de 30–50 líneas: un renombrado es mecánico y transversal; partirlo por tamaño produciría commits que no compilan.
- **Sí:** verificación manual + `node --check` + auditoría grep. **No:** añadir tests o scripts permanentes a un proyecto sin toolchain.
- **Sí:** actualizar `AGENTS.md` (convención y resumen). **No:** reescribir `README.md` ni las specs antiguas: no contienen identificadores de código.
- **Sí:** archivo `10-refactor-identificadores-ingles.md`, con slug en español como los existentes.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una referencia olvidada deja un binding `undefined` o un warning de Vue | Pasos por capas + `node --check` + auditoría del glosario + consola limpia en la matriz manual. |
| Una clase CSS renombrada en la plantilla pero no en el selector (o al revés) rompe el aspecto en silencio | Revisar todos los selectores y plantillas en el paso 3 y comparar visualmente cada pantalla. |
| Los selectores DOM (`.label`, `.rotated-card`, `.crossed`, `dataset.index`) dejan de encontrar elementos y rompen zoom, pan o doble toque | Probar explícitamente el doble toque, el pellizco y el zoom con la cruz celta, que usa `.crossed` y etiquetas arriba. |
| `vm` → `app` rompe snippets de consola documentados en comentarios | Actualizar los comentarios y `AGENTS.md`; es una API interna sin consumidores externos. |
| El renombrado de ids y de la clave de `localStorage` se confunde con una migración pendiente | No hay escrituras hoy; dejar constancia en el spec y usar la clave nueva si la persistencia llega después. |
| La discrepancia con SPEC 08 (cruz celta por defecto, sin persistencia) se interpreta como regresión | Los criterios de aceptación fijan el comportamiento actual; alinear SPEC 08 va en un spec aparte. |
| Sin tests automatizados, la única red es la matriz manual | Recorrer la matriz completa en escritorio y en ancho móvil, incluida la consola. |
| La auditoría grep marca palabras españolas legítimas (comentarios, UI, cartas) | Lista blanca explícita en las convenciones y aciertos revisados uno a uno. |

## Qué **no** está en este spec

- Cambiar el comportamiento, el arranque con cruz celta ni la persistencia de SPEC 08.
- Traducir comentarios, textos de UI, nombres de cartas, nombres de posiciones ni descripciones de mazos.
- Renombrar `rws`, `rws.json`, las imágenes o las rutas de assets.
- Actualizar `README.md` o reescribir las specs 01–09.
- Añadir funcionalidades, onboarding, temas o ventanas flotantes.
- Añadir toolchain, tests, bundler o scripts permanentes.
- Dividir `public/index.html` en módulos o componentes.
- Cambiar `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

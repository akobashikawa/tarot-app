# KNOWLEDGE.md — Conocimiento técnico del proyecto

> Documento de trabajo para agentes y desarrolladores. Recoge lo que se ha
> aprendido leyendo e implementando el proyecto, no solo lo que dicen las
> specs. Se actualiza al cerrar cada spec o al descubrir una trampa nueva.
>
> Última revisión: 2027-01-01 · Rama de referencia: `spec-55-pages-ci`
> Specs implementados en el código: 01–05, 07 y 09–55. Las specs 06 y 08
> también están implementadas, aunque su cabecera sigue diciendo «Aprobado».

## 1. Reglas del proyecto

- **Toolchain mínima, sin build.** `package.json` solo declara el runner de
  pruebas (`node --test`) y `vue` como devDependency; no hay bundler,
  transpilación ni lint. El producto son archivos estáticos.
- **`npm ci` antes de probar en un clon limpio (SPEC 55).** Ocho pruebas de
  `tests/` (art-cache, deck-animation, deck-grid-session, description-cycler,
  overlays-session, resource-loader, shuffle-session y spread-view) importan
  `vue` desde `node_modules`; sin instalar dependencias fallan y el workflow
  de Pages no publica. El workflow ejecuta `npm ci` antes de `npm test`.
- **Módulos ES y arranque por HTTP.** `public/index.html` es un shell: enlaza
  `styles/*.css`, contiene la plantilla `#app` y las islas, y carga `js/app.js`
  como módulo. No hay CSS ni JS inline. Los módulos no cargan desde `file://`.
- **Vue 3.5.47 e Interact 1.10.29 están vendorizados** en `public/vendor/`; la
  app arranca sin red. `tests/vendor.test.js` verifica que la copia y la
  versión declarada coincidan.
- **Ejecución:** `npm run serve` y abrir `http://localhost:8000/`. `npm test`
  ejecuta la suite de Node (sin navegador ni red). Para ver el sitio completo
  como se publica: `npm run site:build` (genera `_site/`) o `npm run site:serve`
  (compone y sirve `_site/` en `http://localhost:8000/`, con la app en `/app/`).
- **Convención de idioma:** identificadores en inglés americano
  (`camelCase`, `kebab-case`, `UPPER_SNAKE_CASE`, refs `*Ref`, manejadores
  `on*`, booleanos `is*`); comentarios, textos de interfaz y datos visibles
  (nombres de cartas, posiciones, barajas) en español.
- **Una spec, una rama:** `spec-NN-slug`, implementación paso a paso y
  verificación manual. El estado de la spec pasa de Borrador a Aprobado y,
  al terminar, a Implementado.
- **Los datos no se traducen ni se normalizan.** El código valida la forma y
  conserva lo que la baraja o la tirada declaran.

## 2. Mapa de archivos

| Ruta | Qué es |
| --- | --- |
| `public/index.html` | Shell: `<link>` de estilos, plantilla `#app`, islas JSON y `x-template`, entrada del módulo. |
| `public/styles/` | CSS por pantalla; `tokens.css` es la única fuente de `--z-*`, `--tone-*` y `--surface-*`. |
| `public/js/core/` | Lógica pura (contratos, descripciones, orientación, lectura): sin Vue ni DOM, importable por las pruebas. |
| `public/js/ui/` | Caché de arte, componentes y registro de recursos: usa Vue y APIs del navegador. |
| `public/js/app.js` | `createApp` + `setup()`: estado de la partida y conexión con la vista. |
| `public/vendor/` | Vue e Interact fijados; la app no depende de CDN. |
| `tests/` | `node --test`: contratos y funciones puras, más la versión vendorizada. |
| `public/guia.html` | Guía estática enlazada desde la ayuda: HTML y CSS autocontenidos, sin atajos duplicados; al pie enlaza el repo y menciona la licencia MIT. |
| `LICENSE` | Texto MIT del código (Copyright (c) 2027 akobashikawa); el arte RWS y Marsella sigue siendo dominio público. |
| `public/decks/rws/deck.json` | Baraja Rider-Waite-Smith: 78 cartas + `back-03.webp`; declara `image` y `thumbnail`. |
| `public/decks/rws/img/` | 78 artes finales WebP (`major_00…21`, `cups`, `pents`, `swords`, `wands` 01–14), sus `*.thumb.webp` y el dorso. |
| `public/decks/marseille/deck.json` | Tarot de Marsella (`imageFit: contain`): 78 cartas + `cardback.webp`; declara `image` y `thumbnail`. |
| `public/decks/marseille/img/` | 78 artes finales WebP, sus `*.thumb.webp` y el dorso. |
| `public/decks/french/deck.json` | Baraja francesa: 52 cartas sin imágenes, con símbolos Unicode. |
| `public/spreads/` | Tiradas de producto: `celtic-cross.json` y variantes de tres cartas. |
| `landing/` | Landing pública (SPEC 53): `index.html`, `landing.css`, `favicon.svg`, `robots.txt`, `sitemap.xml` y `assets/og.png`; HTML y CSS puros, sin JavaScript. |
| `scripts/build-site.mjs` | Compone `_site/` (landing en la raíz, app en `/app/`, `tokens.css` y `assets/cards/`); manifiesto `CARD_IMAGES` y `composeSite({ root, outDir })`. |
| `.github/workflows/pages.yml` | Ejecuta `npm test` y `npm run site:build`, sube `_site/` y despliega en GitHub Pages en `push` a `main`. |
| `_site/` | Artefacto generado por `npm run site:build`; ignorado por git. |
| `specs/` | Specs del producto, en español. |
| `README.md` | Spec de producto (ventanas flotantes, onboarding, administrador general). Describe el horizonte, no solo lo implementado. |
| `AGENTS.md` | Resumen operativo para agentes. |
| `.agents/skills/spec`, `spec-impl` | Flujo para redactar e implementar specs. |

La baraja francesa vive en `public/decks/french/deck.json`. Los únicos datos
incrustados son las islas JSON de onboarding de `index.html`
(`built-in-onboarding-deck` y `built-in-onboarding-spread`); el resto de barajas
y tiradas son recursos externos.

### Landing y publicación (SPEC 53)

- **Sitio compuesto.** `composeSite` reconstruye `_site/` desde cero: copia
  `landing/` en la raíz, `public/` en `_site/app/`, `public/styles/tokens.css`
  en `_site/tokens.css` y las imágenes de `CARD_IMAGES` (dorso y miniaturas de
  La Estrella, La Luna y El Sol) en `_site/assets/cards/`. El script no tiene
  dependencias; en cambio `npm test` sí necesita `node_modules` (ver SPEC 55):
  el workflow de Pages ejecuta `npm ci` antes de probar.
- **URL base.** `https://akobashikawa.github.io/tarot-app/`: landing en `/`,
  app en `/app/`, guía en `/app/guia.html`. Está literal en el HTML, `robots.txt`
  y `sitemap.xml`, y fijada por `tests/landing.test.js`. Un dominio propio
  (CNAME) obligaría a actualizar esas apariciones y la prueba.
- **La app vive en `/app/` sin cambios.** Todas sus rutas son relativas
  (`styles/…`, `js/…`, `decks/<id>/…`, `spreads/…`, `guia.html`).
  `tests/build-site.test.js` comprueba que `public/index.html` y
  `public/guia.html` no introduzcan rutas absolutas de raíz.
- **Sin JS ni tokens duplicados.** `landing/index.html` enlaza `tokens.css` y
  `landing.css`; `landing.css` no declara `--z-*`, `--tone-*` ni `--surface-*`.
  Las animaciones son CSS y solo se activan con
  `prefers-reduced-motion: no-preference`.
- **`og.png`** (1200×630, ≤ 300 KB) se generó offline con PIL y está versionada;
  no se genera en runtime.
- **Publicación:** el workflow de Pages solo se activa tras `push` a `main` o
  `workflow_dispatch`; requiere una vez Settings → Pages → Source =
  «GitHub Actions». El despliegue usa el artefacto de Pages (sin Jekyll ni
  `.nojekyll`).
- **Muestra de cartas:** los nombres visibles y los `alt` se contrastan en
  pruebas con `public/decks/rws/deck.json`; si cambia el nombre de una carta o
  su miniatura, la prueba lo detecta.

## 3. Arquitectura de pantallas

La pantalla de la baraja es la base y **siempre está montada**. Encima se apilan:

| Pantalla (`screenStack`) | Capa | z-index | Qué muestra |
| --- | --- | --- | --- |
| `'deck'` | Base | — | Pila de cartas, puntero, franja de tirada, franja de debug, indicadores. |
| `'spreads'` | Overlay | 30 | Tirada completa con zoom/pan y botones «← Baraja» / «⚙ Admin» / «?». |
| `'deckGrid'` | Overlay | 30 | Cuadrícula de la baraja: páginas de 4/9 cartas con scroll-snap, selección, botón «Cortar», botón «← Baraja», indicador de página y carta ampliada en capa local opaca. |
| `'admin'` | Overlay | 40 | Pestañas «Barajas», «Tiradas» y «Ajustes». |
| `'help'` | Overlay | 45 | Ayuda: guía breve, gestos y tabla de teclas generada desde los mapas. |
| Descripciones | Capa global (SPEC 17) | 35 | Zona inferior de carta y zona superior de posición. |
| Feedback de gesto | Capa global (SPEC 24) | 36 | Cuadrantes, semicírculos y puntero arrastrado. |

- La pantalla visible es la cima de `screenStack`; `activeScreen` y
  `previousScreen` son computeds. `pushScreen`/`popScreen`/`replaceScreen`
  evitan duplicar pantallas y `backLabel` se deriva del frame anterior
  («← Baraja», «← Cuadrícula», «← Tiradas», «← Admin»).
- El cambio de pantalla usa `v-show` + transición `fade` (~200 ms); las capas
  inferiores no se desmontan, siguen vivas debajo.
- Layering fino dentro de la pantalla de la baraja: puntero `10`, franja y barra
  de debug `20`; cuadrantes, semicírculos y puntero arrastrado `36` (capa de
  feedback, SPEC 24).
- La escala global vive en `:root` como tokens `--z-*`; los `z-index` locales
  (`5`) dentro de `.spreads-screen` no llevan token.
- `.description-layer` vive fuera de `.spreads-screen`, tiene
  `pointer-events: none` y solo sus paneles capturan punteros: no hay que
  excluirlos de `onWheel`, `onPointerDown`, `onPointerMove` ni `onPointerUp`.
- `openAdmin` selecciona la baraja y la tirada activas y conserva la pestaña de la
  sesión; desde la ayuda se apila encima y vuelve con «← Ayuda».
- La ayuda (`'help'`, SPEC 41) se apila sobre la baraja, la tirada o el
  administrador; su `h1` recibe el foco al entrar y el control de origen lo
  recupera al cerrar. `?`/`F1` alternan y `Esc` la cierra antes que el admin.
  El `<h1>` de la ayuda y el del administrador (SPEC 51) comparten
  `.app-screen-title` en `screens.css`; ambos reciben el foco al entrar
  (`helpTitleRef`, `adminTitleRef`) y el administrador ya no tiene «? Ayuda» en
  su fila de pestañas: quedan «← Ayuda», «Ver guía y atajos» y `?`/`F1`.
  Al volver de la ayuda al administrador, el título no roba el foco que
  `closeHelp` restaura en el control de origen (`.admin-screen` enfocado).
  Al final de la ayuda, tras `.help-doc`, el bloque `.help-repo` (SPEC 54)
  enlaza «Código en GitHub» con `repoUrl` (`REPO_URL` en `app.js`, pestaña
  nueva y `rel="noopener noreferrer"`) y muestra «Licencia MIT»; reutiliza
  `.help-doc-link` y añade `.help-repo`/`.help-repo-license` en `help.css`.
- `changeSpread` → `restartGame` → `resetReading`: reinicia baraja, tirada,
  puntero, toques y las sesiones (animación, barajado, vista); deja pendiente
  el ajuste de vista.

### Estado efímero con dueño (SPEC 47)

- `createTimers` (`core/timers.js`): bolsa de temporizadores con clave
  (`after`, `every`, `stop`, `stopAll`); no quedan `setTimeout` sueltos.
- `createTapDetector` (`core/tap-detector.js`): una sola máquina de toque
  simple/doble para la baraja, la tirada y la cuadrícula (también la carta
  ampliada), con la ventana de 300 ms; `onDouble` recibe el contexto del primer
  toque (SPEC 50).
- Sesiones (`ui/`): `createDeckAnimation` (salida/entrada/giro),
  `createShuffleSession` (carga/tick/salida), `createDeckGridSession` (página,
  tamaño, selección, ampliada y ventana de páginas montadas), `createSpreadView`
  (zoom, pan, pellizco, ajuste) y `createOverlaysSession` (enfoque/revelado).
  Cada una posee su estado y expone `reset()`.
- `resetReading` cancela los temporizadores, los toques y las sesiones, y
  repone baraja y tirada. `restartGame` solo elige la definición.
- `createResourceLoader` unifica barajas y tiradas: isla, fetch, registro,
  cadena de arranque y precarga; `createDeckLoader`/`createSpreadLoader` se
  crean en el arranque para que el módulo se pueda importar sin DOM.

## 4. Contratos de datos

### Baraja (`validateDeck` / `parseDeck`)

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `id` | sí | `^[a-z0-9-]+$`; en baraja externa debe coincidir con la carpeta. |
| `name` | sí | string no vacío. |
| `description` | no | string. |
| `imageFit` | no | `cover` (default) o `contain`; ajusta las caras a la caja 8:13. El dorso siempre usa `cover`. |
| `backImage` | no | nombre de archivo simple (sin `/`, `\`, `..`). |
| `cards` | sí | array no vacío. |

### Carta

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `id` | sí | string no vacío y único dentro de la baraja. |
| `name` | sí | string no vacío. |
| `description` | no | string; lectura al derecho. |
| `description-inverted` | no | string; lectura invertida. |
| `description-extra` | no | string; datos adicionales (elemento, astro, etc.). |
| `image` | no | nombre de archivo simple; arte final de la carta. |
| `thumbnail` | no | nombre de archivo simple; miniatura para superficies pequeñas. Si falta, se usa `image` como marcador. |
| `symbol` | no | string no vacío; pensado para caras sin imagen. |

### Tirada (`validateSpread` / `parseSpread`)

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `id` | sí | `^[a-z0-9-]+$`; en tirada externa debe coincidir con el archivo. |
| `name` | sí | string no vacío. |
| `description` | no | string. |
| `location` | sí | `{ x: number, y: number }`; centro de la tirada. |
| `positions` | sí | array no vacío. |

### Posición

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `name` | sí | string no vacío y único en la tirada. |
| `description` | no | string; función de la posición dentro de la tirada. `copySpread` la conserva. |
| `description-alt` | no | string; lectura alternativa. `copySpread` la conserva. |
| `location` | sí | `{ x: number, y: number }`, relativo al centro y en anchos de hueco. |
| `rotation` | sí | número en grados; `0` vertical, `90` cruzada. |

Los campos desconocidos se conservan y se ignoran. Una baraja o tirada no se
normaliza: solo se comprueba la forma.

## 5. Carga y arranque

- **Único camino de carga:** `validateDeck` → `parseDeck` → `registerDeck` →
  `loadDeck` (barajas) y el equivalente `validateSpread` → `parseSpread` →
  `registerSpread` → `loadSpread` (tiradas). No hay otro.
- `parseDeck`/`parseSpread` aceptan texto JSON u objeto; lanzan `Error` con
  todos los errores juntos.
- `availableDecks` y `availableSpreads` son listas reactivas a nivel de
  módulo. `register*` reemplaza por `id` o inserta.
- **Respaldo embebido:** solo el onboarding. La baraja `onboarding` y la tirada
  `onboarding` se leen de islas JSON y pasan por `parseDeck` / `parseSpread`.
  Un bloque incrustado inválido impide el arranque (error de desarrollo).
- **Defaults:** `DEFAULT_DECK_ID = 'rws'`, `DEFAULT_SPREAD_ID = 'celtic-cross'`.
- **Arranque por HTTP:** `onMounted` pide `?deck=<id>` (o `rws`) y
  `?spread=<id>` (o `celtic-cross`). Si el id ya está registrado (p. ej.
  `onboarding`), se activa sin `fetch`; si no, se carga el JSON.
- **Sin red o con la carga caída:** la cadena de arranque termina en
  `onboarding` (una carta `VIRTUAL TAROT` y una posición `QUIEN SOY`).
- **Ante error** (404, JSON roto, contrato inválido, `id` que no coincide):
  `console.warn` y se mantiene la baraja/tirada activa anterior.
- **Guardia de activación:** solo se activa si la tirada está vacía y no hay
  gesto en curso (`isDragging`, `shufflePhase !== 'idle'`, `isExiting`,
  `isIncoming`, `isTurningDeck`). Si el usuario ya jugó, el recurso se registra
  pero no se activa.
- **Sin descubrimiento ni manifiesto:** una baraja/tirada existe porque se pide
  por id y el archivo está en su ruta. Por HTTP, `PRELOAD_DECK_IDS`
  (`french`, `marseille`) y `PRELOAD_SPREAD_IDS` (variantes `three-cards-*`)
  se registran al arrancar para que aparezcan en el administrador, sin
  activarse.
- **Trampa:** por HTTP se ve un instante el onboarding embebido antes de que
  resuelva el `fetch` de `rws` / `celtic-cross`. Es aceptado; no hay estado de
  carga.
- **Trampa:** si el `fetch` resuelve después de una interacción, la guardia
  evita borrar la partida, pero el `?deck`/`?spread` pedido puede no llegar a
  activarse en esa sesión.

## 6. Estado de juego

- `currentDeck` es la baraja activa (derivado de `currentDeckId`).
- `deck` es una **copia** de `currentDeck.cards`; la cima es `deck[0]`.
  Cada carta copiada lleva `faceUp: false`, `reversed: false` y `deckIndex`
  (orden original de ejecución; no está en el JSON).
- Operaciones:
  - izquierda: `sendTopToBottom()` (la cima va al fondo, conserva `faceUp`);
  - derecha: `bringBottomToTop()` (el fondo sube a la cima tal cual; entra
    desde la izquierda); la cima anterior queda debajo;
  - arriba: `deck.shift()` y la carta pasa a la posición activa con su
    orientación; la nueva cima trae la suya;
  - abajo: `returnLastPlaced()` (LIFO sobre `placementHistory`); la carta
    vuelve al tope con la orientación que tenía en la tirada; la posición
    queda vacía;
  - barajado: Fisher-Yates in situ sobre `deck`; conserva `faceUp` y después
    `applyDeckOrientation` resuelve `reversed` solo en las cartas ocultas (al
    azar si `reversedCards` está activo; al derecho si no);
  - abajo-izquierda: `turnDeckOver()` (`reverse()` + `faceUp = !faceUp` en
    todas) con animación `rotateY` 0→90, intercambio en el canto, -90→0.
- `topCard = deck[0]`, `nextCard = deck[1]`, `underCard` = `topCard` durante
  la salida y `nextCard` en reposo/arrastre.
- **Dos ejes por carta:** `faceUp` (dorso/cara) y `reversed` (al derecho o
  invertida). `isReversed` y `orientationOf` son funciones puras de módulo. No
  hay `deckFaceUp` ni un `faceUp` global. El doble toque cambia solo `faceUp` y
  persiste; `turnDeckOver` conserva `reversed`.
- **La tirada activa** (`spread`) es una copia de la definición; cada
  posición guarda `card: null` o una copia `{ ...card }` (incluye `faceUp`,
  `reversed` y `deckIndex`). `placementHistory` guarda las posiciones colocadas
  en orden.
- **Regla de oro:** ni el barajado, ni los volteos, ni la colocación, ni la
  política de invertidas mutan la definición de la baraja ni la de la tirada. Se
  copia al colocar y se copia el array al reiniciar; `reversed` vive en las
  copias.
- El giro de la baraja no toca las cartas colocadas. El restablecimiento
  («⟲ Reiniciar» de la ayuda, SPEC 42/49) reinicia la baraja y la tirada actuales y
  limpia el historial; conserva la baraja y la tirada activas y las preferencias. La esquina
  inferior izquierda pasó a abrir la cuadrícula (SPEC 49).
- Una baraja puede tener menos cartas que posiciones: los huecos restantes
  quedan vacíos y colocar con la baraja agotada no hace nada.

## 7. Gestos de la pantalla de la baraja

### Arrastrables

Hay **dos instancias de Interact.js** que comparten las mismas opciones
(`dragOptions`): el puntero (`pointerRef`) y la cima (`cardRef`).

- `start` guarda `dragSource` (`'pointer'` o `'card'`) e ignora un segundo
  arrastre simultáneo.
- `move` acumula `event.dx/dy` en `pointerX/pointerY`. Esos valores son el
  desplazamiento del gesto, venga del puntero o de la carta.
- El puntero solo se mueve visualmente si `dragSource === 'pointer'`; al
  arrastrar la carta se queda en reposo, pero la franja de debug y la
  iluminación siguen el gesto.
- `end` resuelve la dirección y aplica el gesto; después devuelve el puntero a
  `(0, 0)`.

### Umbral y dirección

- Umbral: **25 % del ancho** de la carta en horizontal y **25 % del alto** en
  vertical (`thresholdX`, `thresholdY`), medidos del DOM y recalculados al
  redimensionar.
- `ratioX = |pointerX| / thresholdX`, `ratioY = |pointerY| / thresholdY`.
- Si `min(ratioX, ratioY) / max(ratioX, ratioY) >= 0.5` (≈ 45° ± 18°), el
  gesto es **de esquina**; si no, es **cardinal** por el eje dominante.
- `strength` es el ratio dominante. El indicador se enciende con
  `strength >= 1`, es decir, al superar el umbral; por debajo no se completa
  nada.
- Hacia esquina la carta queda neutra; hacia cardinal acompaña al puntero
  **solo por el eje dominante**.

### Resultados al soltar

| Gesto | Acción |
| --- | --- |
| izquierda | La cima pasa al fondo; la siguiente ocupa la cima. Ambas conservan su orientación. |
| derecha | La carta del fondo entra desde la izquierda y ocupa la cima, sin voltearse; la cima anterior queda debajo y no se mueve. |
| arriba | La cima se coloca en la primera posición vacía con su orientación y sale de la baraja; si `showSpreadStrip` está activo, revela la franja (limpia `overlaysHidden` y activa `spreadStripRevealed`). |
| abajo | Devuelve la última carta colocada al tope (LIFO), con su orientación; la posición queda vacía. |
| esquina superior izquierda | Abre la pantalla de tiradas. |
| esquina superior derecha | Abre la ayuda (configuración y reset viven dentro). |
| esquina inferior derecha | Gira la baraja: invierte el orden y voltea cada carta. |
| esquina inferior izquierda | Abre la pantalla `deckGrid` (SPEC 49); el reset vive solo en la ayuda. |

Nota de implementación: el gesto abajo comparte el manejador del puntero y la
carta; el retorno se alcanza desde cualquiera de los dos. Si se quiere
restringir, hay que añadir la comprobación de `dragSource` en esa rama.

### Vista previa y salida

- `direction` es un `computed` que devuelve `null` si no se arrastra, si el
  baraja se está barajando o si no hay umbrales medidos.
- `litSide` / `litCorner` encienden los semicírculos y cuadrantes.
- `slideX/slideY`: izquierda y arriba acompañan al puntero por el eje
  correspondiente; derecha no mueve la cima; en una esquina valen 0. El gesto
  abajo mueve el **stack entero** con `stackTransform` (translateY) sin tocar
  la cima; la esquina del comando de volteo (inferior derecha) desplaza el
  stack y luego lo rota.
- `flipAngle`: 0/180 según `card.faceUp`; en la salida usa
  `outgoingCard.faceUp`. El gesto abajo ya no interpola.
- Izquierda/arriba: `startExit` captura `outgoingCard` (su `faceUp` ya está en
  la carta), muta `deck` y saca la cima. `finishExit` se dispara con
  `transitionend` o un temporizador de respaldo (650 ms) que recoloca la carta
  con `noTransition`.
- Derecha: `startIncoming` pone la nueva cima fuera de pantalla por la
  izquierda y la desliza al centro; la cima anterior queda debajo. Abajo:
  `startIncoming` desde arriba con la carta devuelta; el stack vuelve con
  `.settling`.
- El giro: `turnDeck` rota el stack `rotateY` 0→90, `turnDeckOver` en el
  canto, -90→0; `turnToken` invalida los temporizadores.
- `isIncoming`/`isTurningDeck` bloquean gestos; los temporizadores de respaldo
  (salida 650 ms, entrada 700 ms) evitan estados colgados si el navegador no
  dispara `transitionend`.

### Barajado por pulsación larga

- Tres fases en `shufflePhase`: `idle | charging | shuffling`, más
  `isShuffleLeaving` para la salida visual. La sesión las posee
  (`shuffle-session.js`).
- `down` del puntero o `B` mantenida: `charging`; a los **2000 ms** sin
  moverse se aplica el primer barajado real y arranca el tick de **1 s**.
- Mover más de **10 px** durante `charging` cancela el gesto.
- Al soltar: si estaba barajando se cierra con 300 ms de salida; el `end` del
  arrastre lee `direction` antes de apagar la fase.
- Solo se permutan las cartas ocultas; `applyDeckOrientation(deck.value)`
  resuelve `reversed` solo en ellas (`reversedCards` ? 50 % :
    `false`) y después se aplica Fisher-Yates; las boca arriba conservan tanto
    `faceUp` como `reversed`, y la tirada no se toca.
- El círculo es hijo del puntero (`.armed-circle`), crece de 48 a 176 px con
  `ease-in` durante 2 s y titila con `blink 0.1s alternate`.

### Doble toque en la pantalla de la baraja

- Detección propia por `pointerdown/move/up/cancel` sobre `#app` (no
  `dblclick`): tolerancia ~10 px y ventana ~300 ms.
- Solo con `activeScreen === 'deck'`; se ignora durante salida y barajado.
- Objetivo resuelto por coordenadas: primero el puntero, después la franja y
  la cima/carta. El tap simple sobre el puntero o sobre la carta (`'pointer'` o
  `'card'`) alterna los mismos overlays con `toggleOverlays` (SPEC 25/30/50),
  respetando `showSpreadStrip` y `showCardDescription`; no hay tecla de modo
  enfoque.
- Doble toque en la cima o en el puntero → `flipTopCard()`: la orientación
  persiste.
- Doble toque en la franja visible → `activeScreen = 'spreads'`.
- Un toque simple en la franja no hace nada; cambiar de pantalla descarta el
  pendiente.

## 8. Pantalla de tiradas

### Geometría

- La carta es 8:13. En la pantalla de tiradas,
  `--slot-height = min(100dvh, 100vw * 13 / 8)` y
  `--slot-width = height * 8 / 13`.
- Cada posición se posiciona con
  `left: calc(50% + x * var(--slot-width))` y
  `top: calc(50% + y * var(--slot-width))`, centrada con
  `translate(-50%, -50%)`.
- `location` se expresa en **anchos de hueco**, `x` a la derecha e `y` abajo.
- Posición girada (`rotation % 180 !== 0`): el hueco vacío se dibuja
  acostado con `::before`; la carta se gira con `.rotated-card`; la etiqueta
  pasa encima. El número y la etiqueta no se giran.
- La posición seleccionada recibe `z-index: 5` para quedar al frente.

### Zoom y pan

- El lienzo usa `transform: translate(pan.x, pan.y) scale(zoom)` con origen
  en el centro de la vista.
- `zoom` va del **mínimo que encaja la tirada completa** hasta **3×**.
- `getSpreadBounds()` mide del DOM: centros de huecos, medias cajas (con
  ancho/alto intercambiados si la posición está girada) y etiquetas.
- `setPan` limita el desplazamiento: si el contenido cabe en un eje, ese eje
  se centra; si no, no se puede ver más allá de los bordes del contenido.
- `fitViewToSpread` aplica zoom mínimo (sin pasar de 3) y pan centrado.
- `shouldFitView` arranca en `true` salvo para `three-cards`; se aplica al
  entrar en la pantalla. `scheduleFitView` usa `nextTick`, un token para
  descartar ajustes viejos y solo actúa si `activeScreen === 'spreads'`.
- Rueda: factor 1.1 por tick, anclado al cursor, con `preventDefault`.
- Pellizco de dos dedos: zoom anclado al punto medio; un tercer puntero
  cancela el pellizco.
- Un puntero: pan sumando el delta.
- `watch(activeScreen)` limpia toques pendientes y ajusta al entrar;
  `watch(spread)` reajusta si la tirada cambia con la pantalla visible.

### Toques

- Tolerancia ~10 px; un segundo puntero invalida todos los toques.
- `findSlotAt` resuelve el hueco por coordenadas, incluyendo carta, carta
  girada y etiqueta. Si dos huecos se solapan, gana el **último en el DOM**
  (por eso en la cruz celta el centro es `CRUZ` y los extremos descubiertos
  son `CORAZON`).
- Toque simple: tras 300 ms alterna `selectedPosition` (la trae al frente o
  la desactiva). Si se toca otra posición mientras la anterior sigue
  pendiente, la selección anterior se desactiva de inmediato; si no había
  toque pendiente, el cambio de selección se aplica al cumplirse los 300 ms.
- Doble toque sobre posición vacía: coloca la cima con su `faceUp`, la quita
  de la baraja y registra la posición en `placementHistory`; la nueva cima trae
  su orientación.
- Doble toque sobre posición ocupada: voltea la carta colocada (0,5 s); la
  orientación persiste y, si vuelve a la baraja, se conserva.
- Tras un doble toque, la posición queda seleccionada.
- `pointercancel` no cuenta como toque.

### Copia de la lectura (SPEC 27)

- El grupo `.spreads-actions` fija arriba a la derecha el botón «📋 Copiar»
  junto a «⚙ Admin». Se excluye de `onPointerDown` para no iniciar pan,
  zoom ni doble toque.
- `formatReadingMarkdown({ deck, spread, at })` es puro y no toca estado ni
  DOM. `formatReadingDate` genera `YYYY-MM-DD HH:mm` en hora local.
- `getPrimaryDescription(entity, definitions, preferredKey = 'description')`
  elige la variante por clave; si no existe, la primera disponible. La carta
  invertida pide `description-inverted` (SPEC 29); las posiciones mantienen
  `description`. No usa el índice del array.
- El Markdown incluye título, baraja y tirada con ids, y todas las posiciones.
  - Posición vacía: `**Carta:** —`.
  - Carta boca arriba: nombre, `· Al derecho` o `· Invertida`, y descripción
    principal (la invertida si está invertida).
  - `description-extra`: línea `[Datos: ...]`.
  - `description-alt`: línea `[Alternativa: ...]`.
  - Carta boca abajo: `(boca abajo, sin revelar)`, sin nombre ni significado.
  - Carta invertida: además `[Al derecho: ...]` con la `description` al
    derecho.
- `copyTextToClipboard` usa `navigator.clipboard.writeText`; si no existe o
  falla, `fallbackCopyToClipboard` usa un `textarea` temporal y
  `document.execCommand('copy')`. El Markdown se construye antes del primer
  `await` para conservar la activación del usuario.
- `placedCardCount` deshabilita el botón sin cartas. `copyStatus` es efímero
  (2,4 s) y se anuncia con `role="status"`. No se escribe ninguna clave en
  `localStorage`.

## 9. Franjas y administrador

- **Franja de tirada (SPEC 25):** vista reducida de la tirada; en «Ajustes» se
  llama «Franja de tirada».
  - Arranca oculta (`spreadStripRevealed` es efímero y empieza en `false`). El
    tap simple en el puntero alterna los overlays con `toggleOverlays` (SPEC
    30), el mismo comando que el tap en el fondo de la tirada; el doble toque
    en el puntero sigue volteando la cima.
  - `spreadStripRevealed` es un pestillo de un solo sentido: solo pasa de
    `false` a `true` al revelar. Ocultar lo lleva `overlaysHidden` y la
    elección se conserva al cambiar de pantalla.
  - Se muestra con `showSpreadStrip && !overlaysHidden &&
    spreadStripRevealed`; el doble toque sobre ella abre la tirada. Mientras
    está visible captura punteros y bloquea el arrastre de carta en su banda.
  - En la pantalla de la baraja, la descripción de la cima solo aparece si
    `spreadStripRevealed` está activo y la cima está boca arriba. En la tirada,
    las descripciones conservan su regla.
  - Hasta 3 posiciones: maquetación normal con etiquetas.
  - Más de 3: modo `compact`, recuadro máximo 80vw × 18dvh, sin etiquetas,
    solo números, con `--slot-width` calculado para encajar los límites
    (`stripBounds`) y posiciones en porcentaje.
- **Franja de debug:** `(x, y) · nombre de la cima · [1: carta, 2: —, …]`,
  oculta por defecto (`showDebugBar: false`) y visible solo si se activa en
  «Ajustes»; se oculta con `v-if`, lleva `aria-hidden="true"` y la cima vacía
  se muestra como `—`.
- **Administrador (`admin`):** título «Administrador» (`h1.app-screen-title`,
  con foco al entrar) y pestañas «Barajas», «Tiradas» y «Ajustes»; la fila de
  pestañas no tiene botón de ayuda (SPEC 51).
  - Barajas y tiradas se listan, se previsualizan como JSON de la definición,
    se activan y se cargan por id. No hay tirada por defecto configurable:
    la única acción de tirada es «Usar esta tirada».
  - «Usar esta baraja» y «Usar esta tirada» son los únicos controles rellenos
    dorados (`.admin-action`, texto oscuro en negrita); las filas son fantasma
    y la seleccionada usa un anillo/tinte neutro. `ACTIVO`/`ACTIVA` conserva el
    dorado, «Restaurar valores por defecto» usa `.admin-action.danger` y «Ver
    guía y atajos» usa `.admin-secondary` (SPEC 51).
  - «Ajustes» alterna con un `v-for` sobre `settingsToggles` la franja de
    debug, la franja de tirada y las dos zonas de descripción (los campos y sus
    tipos viven en `SETTINGS_FIELDS`), y permite restaurar los valores por defecto
    (franja de debug oculta, franja de tirada disponible y descripciones
    visibles). Ya no contiene la tabla de atajos: el botón «Ver guía y
    atajos» abre la pantalla de ayuda (SPEC 41).
  - Los cambios de recurso usan `restartGame` → `resetReading`; la persistencia guarda solo
    ids y booleanos en `tarot:settings:v1`.
- **Descripciones (SPEC 17/22):**
  - `cardDescriptionCard` usa `selectedPosition.card.faceUp` en tiradas y el
    `faceUp` de la cima en la baraja; durante `isExiting` usa `outgoingCard` y
    su `faceUp`. En la baraja exige además `spreadStripRevealed` (SPEC 25). En
    `deckGrid` devuelve la carta ampliada (`gridExpandedCard`) solo si está
    boca arriba (SPEC 50); en `admin`/`help` devuelve `null`. Se oculta
    mientras `isShuffling`. La ampliada arranca con `hideOverlays()` y
    reutiliza el panel global; un toque en `.grid-expanded-card` y
    `Enter`/`Espacio`/`S` llaman a `toggleOverlays`.
  - `positionDescription` solo existe en `'spreads'` y depende de
    `selectedPosition` y `showPositionDescription`; no exige carta ni cara.
  - `buildDescriptionVariants` convierte los campos nombrados en
    `{ key, label, text }` y descarta vacíos. Carta: `description`,
    `description-inverted`, `description-extra`. Posición: `description`,
    `description-alt`. El JSON no se normaliza.
  - `createDescriptionCycler` (`js/ui/`) encapsula el ciclo y
    `<description-panel>` la plantilla; ambos paneles comparten código y solo
    cambian el asunto del `aria-label` y la clase de zona.
  - La cabecera centra el título y, si hay más de una variante, muestra una
    flecha `‹` y otra `›` con la etiqueta de la variante anterior y siguiente.
    El índice se reinicia al cambiar de carta, de orientación o de posición y
    no se persiste; arranca en `description-inverted` si la carta está
    invertida (SPEC 29).
  - La etiqueta de la variante actual se muestra siempre bajo el título
    (`Al derecho`, `Invertida`, `Datos`, `Lectura principal` o
    `Lectura alternativa`), también cuando solo hay una (SPEC 28). Es solo
    presentación: no se persiste ni cambia la copia Markdown. En pantallas de
    hasta 600 px se ocultan las etiquetas laterales de anterior/siguiente;
    las flechas y la etiqueta actual permanecen.
  - El título superior es `N. NOMBRE`; el texto se interpola como plano y
    ambas zonas hacen scroll con `max-height` y `overflow-y: auto`.
  - **Modo enfoque (SPEC 23/30/50):** `overlaysHidden` es efímero y oculta con
    `v-if` la franja de tirada y las dos descripciones. Se alterna con un tap
    en el fondo vacío de la tirada, con el tap del puntero o de la carta en el
    baraja y con el toque/teclas de la carta ampliada: todos llaman a
    `toggleOverlays`, el único comando de overlays. Si no hay nada visible (por
    ejemplo, la franja aún sin revelar), muestra lo posible y activa el
    revelado de la baraja; mostrar desde `deckGrid` (grid o ampliada) también
    activa `spreadStripRevealed` para conservar la coherencia al volver.
    `spreadStripRevealed` solo pasa de `false` a `true`; el ocultar lo lleva
    `overlaysHidden` y la elección se conserva al cambiar de pantalla. No hay
    atajo de teclado (`F` se retiró en SPEC 30). No cambia las preferencias ni
    se persiste.

## 10. Teclado

- **Mapa (`KEYMAPS`, SPEC 31/32/34/46/49/50).** Tabla declarativa por pantalla
  indexada por `event.code` (posición física, QWERTY): baraja
  `Q/W/E/A/S/D/Z/X/C`, flechas, `Enter`/`Espacio` (voltear) y `B`; tirada `S`,
  `Q`, `E`, `N`/`P`, flechas, `Enter`/`NumpadEnter`/`Espacio` y números
  `1`–`9`/`0`; cuadrícula `Q`, flechas (selección), `Enter`/`NumpadEnter`/
  `Espacio` (voltear), `PageUp`/`PageDown` (página) y `K` (cortar); carta
  ampliada `Q`, `K`, flechas/`PageUp`/`PageDown` (recorrido circular),
  `Enter`/`NumpadEnter`/`Espacio`/`S` (descripción). El administrador y la
  ayuda no tienen atajos propios; `?`/`F1` y `Esc` se resuelven antes de
  `KEYMAPS`. Las teclas de zona no se declaran por comando: `KEY_GRID`
  (tecla→zona) y la zona que declara `COMMAND_CATALOG` generan
  `ZONE_COMMANDS`, `DECK_KEYMAP` y `KEY_FEEDBACK`; las teclas extra, las de la
  tirada, las de la cuadrícula y las de la ampliada viven en el mismo catálogo
  (`keys`), del que salen `keymapDeckGrid` y `keymapDeckGridExpanded`.
  `KeyZ` resuelve `openDeckGrid`; `resetDeckAndSpread` ya no está en el
  catálogo. `openDeckScreen` tiene `KeyQ` en `spreads`, `deckGrid` y
  `deckGridExpanded`; `cutDeckAtSelected` tiene `KeyK` en ambos mapas del grid
  y `expandPreviousCard`/`expandNextCard`/`toggleExpandedOverlays` solo en la
  ampliada. `onKeyDown` elige `KEYMAPS.deckGridExpanded` cuando
  `activeScreen === 'deckGrid'` y `gridExpandedDeckIndex !== null`.
- **Despacho.** `dispatch(id, payload, { flash })` es el punto único; los
  gestos de la pantalla de la baraja también pasan por él con `flash: false`.
  `COMMAND_CATALOG` declara `guarded` (exige `!isDeckBusy`) y `queueable`;
  `commands` solo vincula `run`. Si la baraja
  anima, el último comando encolable se guarda en `queuedIntent` y se ejecuta
  en el `watch` de `isDeckBusy`; los destructivos se descartan.
  `resetReading` vacía la ranura.
- **Entrada.** `onKeyDown` ignora `defaultPrevented`, `repeat`, `isComposing`,
  modificadores y campos editables; `Esc` actúa antes del filtro de campos y
  `?`/`F1` después, para no dispararse al escribir.
  Solo llama a `preventDefault` cuando resuelve un comando. `Ctrl`/`Cmd`+`C`
  copia si no hay texto seleccionado. `Enter`/`Espacio` se ceden a un botón o
  enlace enfocado (SPEC 32) y el `watch(activeScreen)` hace `blur()` del foco
  que queda en una pantalla que se oculta.
- **Cursor de la tirada.** Reutiliza `selectedPosition`: números y `N`/`P`
  solo mueven; `Enter`/`Espacio` ejecutan `applyDoubleTap` y dejan la posición
  al frente. `selectPosition` limpia `pendingTap` para que un tap a medias no
  pise la selección. Orden de lectura con vuelta (`↑`/`N` siguiente, `↓`/`P`
  anterior); sin navegación espacial. La posición se resalta con un anillo
  ámbar; en las giradas va sobre `.crossed.selected::before`. Con la carta boca
  arriba (SPEC 38), el hueco lleva `card-face-up` y el anillo añade un separador
  oscuro, un anillo de 3 px y un halo de 30 px; vacío y boca abajo no cambian.
- **Barajado.** La sesión (`shuffle-session.js`) programa la carga con
  `timers.after('shuffle-charge')`, el tick con `timers.every('shuffle-tick')`
  y la salida con `timers.after('shuffle-leave')`; `reset()` los cancela.
- **Feedback.** `flashCorner`/`flashSide` (180 ms) se suman a
  `litCorner`/`litSide` en `activeCorner`/`activeSide`; la capa sigue siendo la
  de SPEC 24. `flashFeedback` decide el destino por pantalla: zonas solo en el
  baraja y, en la tirada, el botón del comando si existe (`E` y `?` encienden
  `.help-button`, declarado con `button` en el catálogo, y `FLASH_MS`). `lastCommand` se añade a
  `debugLine` y ahora también registra los gestos.
- **Tonos (SPEC 35/42/46).** `COMMAND_CATALOG.tone` asigna un grupo a cada comando
  (`spreads`, `deck`, `danger`, `help`) y `zoneTone` lo deriva del comando, no
  de la zona, así el gesto y la tecla del mismo comando coinciden. `litCorner`/
  `litSide` y el destello llevan `{ zone, tone }`; `zoneClass` emite `lit` y
  `tone-*`, y `helpButtonClass` hace lo mismo con el botón «?». Los colores son
  tokens `--tone-*-bg` / `--tone-*-glow` en `:root` y las clases `.tone-*` solo
  los asignan: ajustar la paleta no toca componentes. El puntero agarrado y el
  círculo de barajado siguen dorados.
- **Ayuda (SPEC 41/42/50).** `keyboardHelp` invierte `KEYMAPS` y agrupa teclas
  por comando; `gestureHelp` hace lo mismo con `ZONE_COMMANDS` y `ZONE_LABELS`.
  `toggleHelp` (sin guarda ni cola) es el único comando de ayuda y lo despachan
  `?`/`F1`, `E` y la esquina superior derecha; las tablas se pintan en la
  pantalla `'help'`, no en «Ajustes». `keyboardHelp` incluye las tablas
  `deck`, `spreads`, `deckGrid` y `deckGridExpanded` («Carta ampliada»);
  `HELP_GLOSSARY` guarda las doce definiciones (incluidas «Cuadrícula» y «Carta
  ampliada») y el diagrama es decorativo (`aria-hidden`, sin punteros);
  `HELP_EXTRA_ROWS` (dígitos) y `GLOBAL_KEY_ROWS` (atajos globales, con `Esc`
  cerrando también la ampliada) son las únicas filas escritas a mano. Cada
  fila con tono añade `tone` y la plantilla pinta un `.key-tone` con
  `--tone-bg`/`--tone-glow`. El foco entra en el `h1` y vuelve al control de
  origen al cerrar; el reset con éxito no lo restaura y deja la pila en
  `['deck']`.
- **Mostrar y ocultar (SPEC 33/50).** `S` llama a `showOverlays` y `Esc` a
  `hideOverlays`, ambos idempotentes; el tap del puntero/carta y el fondo de la
  tirada siguen usando `toggleOverlays`. `Esc` cierra por capas: ayuda,
  administrador, descripciones visibles de la tirada, carta ampliada (vuelve al
  grid), cuadrícula (vuelve a la baraja) y, en la baraja, oculta overlays. En la
  tirada «hay algo que ocultar» se decide por `spreadsOverlaysVisible` (textos
  renderizados), no por `overlaysHidden`: sin selección no hay nada que cerrar.
- **Límites.** No se persisten atajos, cursor ni ayuda; no hay navegación por
  `Tab`; las letras sueltas pueden chocar con extensiones del navegador.

## 11. Imágenes y estilos

- `deckBackImage = decks/[currentDeck.id]/img/[backImage]` si existe.
- `getCardImageUrl(card) = decks/[currentDeck.id]/img/[card.image]` si la
  carta declara `image`; si no, `null`.
- `getCardThumbnailUrl(card) = decks/[currentDeck.id]/img/[card.thumbnail]` si la
  carta declara `thumbnail`; si no, `getCardImageUrl(card)` (SPEC 44). No se
  deriva `*.thumb.webp` a partir de `image` ni se busca por nombre de carta.
- La cara siempre contiene el bloque `symbol` + `name` debajo de las imágenes:
  es la cara base de las barajas sin arte, el respaldo de un archivo ausente y el
  marcador de carga. `hideFailedImage` ya no existe.
- Caché de arte (SPEC 43/48): `createArtCache` (`js/ui/art-cache.js`) es una
  fábrica inyectable (`createImage`, `limit`) con estado por URL dentro de la
  instancia (`ready`/`failed` reactivos, `pending` no reactivo) y dos colas
  (prioridad 0: dorso, cima y miniaturas; 1: artes finales del resto). La app y
  los componentes comparten `sharedArtCache()`.
- El `<img>` lo montan `CardArt` y `CardBackArt` (`js/ui/components.js`) solo
  si su URL está lista y con `key` por URL: un elemento nunca cambia de `src`
  ni pinta el arte de otra carta.
- Cada componente calienta su URL en `setup`, antes del montaje: `CardArt`
  acepta `url`, `thumbUrl`, `thumbnailOnly` y `priority` (la cima pasa 0; el
  resto 1) y `CardBackArt` es siempre 0. `CardArt` pide primero `thumbUrl` con
  prioridad 0 y después el arte final con `priority`; con `thumbnailOnly`
  (mini-carta de la franja) no pide el arte final. Si `thumbUrl` coincide con
  `url` (baraja sin `thumbnail`), la capa `.card-thumb` no se monta en la carta
  grande —sería el mismo bitmap dos veces—, pero en la franja sí es el único
  arte. No hay lista espejo (`collectMountedImageUrls` desapareció): añadir una
  capa solo exige montar el componente. Máximo 4 descargas simultáneas; sin
  prefetch especulativo.
- Superficies (SPEC 44): cima, siguiente, vistas previas y huecos de la tirada
  montan `.card-thumb` debajo de `.card-image`; en la carta grande la miniatura
  se ve borrosa (`filter: blur(6px); transform: scale(1.05)`) y en huecos y
  franja nítida. La mini-carta de la franja monta solo `.card-thumb` cuando el
  baraja declara miniatura. `.fit-contain .card-thumb` respeta las bandas
  laterales. Las miniaturas no llevan animación; si fallan, queda el texto hasta
  que llegue el arte final.
- Un 404 o un corte de red queda en `failed`, sin icono roto ni reintento por
  render; el evento `online` llama a `retryFailed()`, que re-encola las
  fallidas con su prioridad.
- `.card-image` no lleva animación: el elemento se remonta en cada cambio de
  carta, así que un fundido por montaje destella en cada paso. El arte aparece
  ya decodificado, con corte directo.
- Assets de carta (SPEC 44): `decks/<id>/img/` es plana y versiona solo lo que
  la app sirve: `<base>.webp` para el arte final y `<base>.thumb.webp` para la
  miniatura; el dorso solo tiene arte final. Los originales (PNG de `rws`, JPG
  de `marseille`) quedan fuera del repo. Presupuestos: arte final mediana
  ≤ 120 KB, máximo ≤ 160 KB y dorso ≤ 120 KB; miniatura ≤ 16 KB; 78 miniaturas
  ≤ 1,4 MB; `rws/img` ≤ 10 MB y `marseille/img` ≤ 7 MB. Medidas actuales:
  `rws` 9.798.970 B (arte final mediana 116.479 B, máximo 150.134 B, dorso
  37.508 B; miniaturas 829.856 B, máximo 15.606 B) y `marseille` 4.714.598 B
  (arte final mediana 49.149 B, máximo 61.672 B, dorso 97.096 B; miniaturas
  918.460 B, máximo 15.682 B).
- Generación de assets fuera de la app (no hay build ni conversión en runtime).
  Con `cwebp` (o el equivalente de ImageMagick con `-resize`/`-strip`/`-quality`):
  ```sh
  # rws: arte final 640 px q72 y miniatura 160 px q68 (partiendo de PNG)
  cwebp -q 72 -resize 640 0 -metadata none major_00.png -o major_00.webp
  cwebp -q 68 -resize 160 0 -metadata none major_00.png -o major_00.thumb.webp
  # marseille: conserva 293x567 sin ampliar, arte final q82 y miniatura 140 px q65
  cwebp -q 82 -metadata none a01.jpg -o a01.webp
  cwebp -q 65 -resize 140 0 -metadata none a01.jpg -o a01.thumb.webp
  ```
  Los valores nominales del spec (720 px q82 y miniaturas 240 px q72) superaban
  los presupuestos con estos originales; se bajaron a los medidos. El
  `deck.json` se actualizó una vez conservando el orden de claves y la
  indentación de 2 espacios.
- Pantallas y tokens (SPEC 48/51): ayuda y administrador comparten `.app-screen`
  y `.app-screen-title` en `screens.css`; `guia.html` enlaza `styles/tokens.css` en lugar de copiar
  `--surface-base`/`--tone-*`; `tests/styles.test.js` fija los contratos
  (fuente única, capas por token, tonos completos, guía sin copia, hojas
  enlazadas en orden de cascada).
- Tokens visuales:
  - superficies (SPEC 37): `--surface-base` `#1a1a24`, `--surface-deck` plano,
    `--surface-spreads` radial `#2c0053 → base` y `--surface-admin` radial
    `#004253 → base`, ambos centrados;
  - oro de interacción `rgba(255, 225, 150, …)`;
  - dorso: neutro `#2c2c36 → #16161e`, borde `#5c5c68`;
  - cara: `#f2ecd8`, borde `#b3a97a`, texto `#1a1a24`;
  - radio de carta 12 px; mini-cartas `min(8px, …)`;
  - puntero de 48 px.
- `touch-action: none` en carta, puntero y pantalla de tiradas;
  `manipulation` en franja, botones y filas del administrador.

## 12. Trampas y detalles delicados

1. **No compartir referencias.** Colocar copia la carta; reiniciar copia el
   array; `copySpread` copia `location` y posiciones. Si se comparte, un
   volteo o un barajado muta la definición.
2. **Una sola orientación por carta.** `faceUp` vive en cada carta; no hay
   `deckFaceUp` ni un `faceUp` global. El doble toque no repone ningún modo.
3. **La saliente conserva su orientación.** `outgoingCard` es la carta
   completa; su `faceUp` ya está en el objeto. No hay `outgoingFaceUp` que
   capturar.
4. **Las salidas y entradas se limpian con `transitionend` y con respaldo.**
   Se comprueba `propertyName === 'transform'`; los temporizadores de 650/700
   ms evitan que la app quede bloqueada si el navegador no dispara el evento.
   Después se desactiva la transición un instante y se fuerza reflow
   (`void cardRef.offsetHeight`).
5. **Medir después del pintado.** Los límites de la tirada y el ajuste de
   vista usan `nextTick`/`flush: 'post'`; medir antes de que el DOM muestre
   los huecos da límites de la tirada anterior o nulos.
6. **No medir la pantalla oculta.** `getSpreadBounds()` devuelve `null` si el
   lienzo no tiene `offsetWidth`; el ajuste queda pendiente.
7. **El transform no afecta a `offsetLeft/offsetTop`.** Son métricas de
   maquetación: sirven para medir el contenido sin escalar.
8. **En la pantalla de tiradas, el `left/top` del hueco es su centro visual.**
   El `translate(-50%, -50%)` lo centra; los límites se calculan centro ±
   media caja. En la franja, en cambio, el `left/top` es el borde superior
   centrado horizontalmente (`translateX(-50%)`).
9. **En posiciones giradas se intercambian ancho y alto** al medir y al
   dibujar el hueco vacío.
10. **Doble toque y arrastre conviven.** Tolerancia de 10 px y ventana de
    300 ms; superar la tolerancia descarta el toque pendiente. Un segundo
    puntero invalida los toques.
11. **La franja visible tiene prioridad sobre la carta** en la resolución de
    toques y bloquea el inicio del arrastre dentro de su banda. Cuando está
    oculta no existe en el DOM.
12. **El z-index resuelve el solapamiento de la cruz celta** (CORAZON/CRUZ),
    no un caso especial de datos: gana la última posición del DOM.
13. **`isCrossedPosition` usa `rotation % 180 !== 0`**, no igualdad con 90.
14. **La persistencia usa `tarot:settings:v1`** desde SPEC 15; la tirada
    inicial es `celtic-cross` y, si no se puede cargar, `onboarding`.
15. **El gesto abajo está en el manejador compartido** y no comprueba
    `dragSource`; devuelve la última carta colocada tanto desde el puntero
    como desde la carta.
16. **Al cambiar de baraja o de tirada, `resetReading` repone el deck con
    `buildDeck`** y delega la limpieza en las sesiones (animación, barajado,
    vista) y en los detectores de toque; no se limpia a mano.
17. **La zona inferior usa `card.faceUp`, no `flipAngle`.** Representa una
    orientación estable; usar el ángulo mostraría la descripción a mitad del
    volteo. Durante `isExiting` hay que leer `outgoingCard.faceUp`; en la baraja
    exige `spreadStripRevealed`.
18. **La zona inferior se oculta durante `isShuffling`.** La cima cambia cada
    ~100 ms; mostrarla produce ruido visual y decenas de anuncios
    `aria-live`.
19. **La capa de descripciones no debe envolver la pantalla de tiradas.** Si
    los paneles viven dentro de `.spreads-screen`, hay que excluirlos de
    `onWheel`, `onPointerDown`, `onPointerMove` y `onPointerUp`; la capa
    externa con `pointer-events: none` evita tocar la lógica de gestos.
20. **El giro intercambia datos en el canto.** `turnDeckOver` se aplica a 90°
    y el stack salta a -90° sin transición; si se aplica en otro momento, se
    ve la carta equivocada. `turnToken` invalida los temporizadores al
    reiniciar.
21. **El stack y la carta se mueven por separado.** Abajo mueve el stack
    entero; derecha y la devolución mueven la cima con `startIncoming`;
    mezclar ambos descubre la carta siguiente o deja la cima fuera de sitio.
22. **`deckIndex` es de ejecución.** Se añade en `buildDeck`; el reset compara
    el orden por ese índice. No va al JSON ni a la persistencia.
23. **El reset superior derecho usa `restartGame` → `resetReading` con los
    ids actuales** y confirma solo si hay estado; no debe tocar las
    preferencias ni cambiar de baraja o tirada.
24. **La copia no revela cartas boca abajo.** `formatReadingMarkdown` emite
    `(boca abajo, sin revelar)` y omite nombre, significado y datos extra.
25. **El portapapeles puede exigir contexto seguro y activación de usuario.**
    `copyTextToClipboard` intenta la API moderna y cae al `textarea`; el
    Markdown se construye de forma síncrona antes de cualquier `await`.
26. **La etiqueta actual y la copia usan la orientación.** SPEC 28 muestra la
    variante activa bajo el título; SPEC 29 hace que la copia use
    `description-inverted` para una carta invertida y añada `[Al derecho: …]`.
    La etiqueta de la variante actual no cambia el ciclo.
27. **El barajado solo re-orienta cartas ocultas.** `applyDeckOrientation` salta
    las cartas con `faceUp: true`; una carta boca arriba conserva su `reversed`
    aunque la opción cambie. Es deliberado: no se altera lo visible.
28. **En la plantilla in-DOM los componentes no se autocierran.** El navegador
    parsea `#app` antes que Vue, así que `<card-art … />` deja el componente
    abierto y anida el siguiente (rompe el `v-else` de la mini-carta); se
    escriben con cierre explícito. En las islas `x-template` el compilador de
    Vue sí admite el autocerrado de elementos vacíos como `img`.
29. **La imagen solo se pide porque está montada.** El calentado es la única
    vía de descarga: cada `CardArt`/`CardBackArt` calienta su URL en `setup`.
    Si una capa nueva no usa esos componentes, su imagen nunca se pide.
30. **La capa de miniatura no se duplica cuando coincide con el arte final.**
    Sin `thumbnail`, `getCardThumbnailUrl` devuelve `image`; en la carta grande
    `CardArt` no monta `.card-thumb` porque sería el mismo bitmap dos veces.
    En la franja (`thumbnailOnly`) la miniatura sí se monta aunque coincida:
    es el único arte y evita pedir el archivo final.

## 13. Deuda conocida y horizonte

- **Persistencia:** implementada en SPEC 15 con `tarot:settings:v1`. Guarda
  ids activos, visibilidad de franjas y descripciones y la opción
  `reversedCards`; no guarda partida, orden ni orientaciones de la baraja,
  historial de colocaciones, zoom, scroll,
  puntero ni pestaña. SPEC 20 elimina `defaultSpreadId`: el respaldo de tirada
  es `DEFAULT_SPREAD_ID` u onboarding.
- **Administrador general:** SPEC 15 cubre barajas, tiradas, ajustes y
  persistencia. Quedan para SPEC 19 el CRUD de recursos y descripciones, el
  editor JSON y la gestión de imágenes; el README también describe tema,
  sonido, animaciones y pantallas iniciales, aún pendientes.
- **Lecturas:** SPEC 27 implementa solo la copia al portapapeles. Guardar en
  el navegador, exportar a archivo, importar, historial, visor y campo de
  pregunta quedan para specs posteriores. La copia no restaura la partida ni
  guarda nada.
- **Ventanas flotantes:** el README describe una ventana principal y una
  secundaria flotante, movible, redimensionable y ampliable. El código actual
  usa pantallas superpuestas a pantalla completa, no ventanas.
- **Onboarding y estados del puntero:** el README describe guía inicial,
  iluminación progresiva, ondas y globo informativo; no están implementados.
  Solo existe el fixture `onboarding` (una carta y una posición) como respaldo
  offline y recurso de aprendizaje.
- **Acciones de las esquinas:** superior izquierda abre la tirada; superior
  derecha abre la ayuda (con configuración y reset dentro); inferior derecha
  gira la baraja; inferior izquierda abre la cuadrícula (SPEC 49). El reset vive
  solo en la ayuda.
- **Cuadrícula:** `deckGrid` proyecta `deck.value` en su orden actual con
  `faceUp`/`reversed` reales; páginas de 4 (≤600 px) o 9 (≥601 px) con
  `scroll-snap` vertical, ventana de páginas montadas y miniaturas. SPEC 50
  añade: selección inmediata de una carta no seleccionada; en la seleccionada,
  volteo tras la ventana de 300 ms; doble toque en seleccionada boca arriba
  abre la carta ampliada (`resolveGridTap` decide y `createTapDetector` pasa el
  contexto del primer toque a `onDouble`; cualquier otro doble equivale a un
  simple). La ampliada es una capa local opaca dentro de `deck-grid-screen` con
  el arte final y la miniatura como marcador, respeta `faceUp`/`reversed`/
  `imageFit`, arranca con `hideOverlays()` y sigue a selección y página; su
  recorrido es circular (`wrapDeckIndex`), las boca abajo muestran dorso sin
  descripción, un toque alterna overlays, un doble toque o `Esc` vuelve al grid
  y `Q` directo a la baraja. El corte (`cutDeckAt`, tecla `K` o botón «Cortar»)
  rota `deck.value` por referencias conservando `faceUp`/`reversed`/`deckIndex`,
  no toca tirada ni historial y deja selección 0, página 0 y scroll arriba
  (la ampliada sigue abierta). La página, la selección, la ampliada y el estado
  de overlays son efímeros y se reinician al abrir y al reiniciar la lectura;
  `tarot:settings:v1` no cambia. El resto de gestos de pila no aplica.
- **Información contextual:** SPEC 17 implementa la zona inferior de carta y
  la superior de posición. Queda pendiente mostrar la descripción de la baraja
  cuando la carta está boca abajo, y editar descripciones desde el
  administrador (SPEC 19).
- **Estados de spec desincronizados:** 06 y 08 están implementadas en el
  código pero su cabecera sigue en «Aprobado».
- **Pruebas:** `npm test` cubre `js/core/` (contratos, descripciones,
  orientación, Markdown) y la versión vendorizada; la interfaz sigue
  verificándose con la matriz manual. `node --check` sirve para un archivo
  suelto.
- **Sin gestión de errores visible al usuario:** los fallos de carga solo
  producen `console.warn`; la app sigue con el respaldo.

## 14. Glosario español → inglés

| Español | Código |
| --- | --- |
| baraja | `deck` |
| tirada | `spread` |
| posición | `position` |
| hueco | `slot` |
| carta | `card` |
| puntero | `pointer` |
| franja | `strip` |
| barajar | `shuffle` |
| dorso | `back` |
| cara | `face` |
| boca arriba | `faceUp` |
| arrastrar | `drag` |
| umbral | `threshold` |
| esquina | `corner` |
| lado | `side` |
| lienzo | `canvas` |
| vista/zoom | `zoom` |
| desplazamiento | `pan` |
| seleccionada | `selected` |
| por default | `default` |

## 15. Registro de actualizaciones

| Fecha | Cambio |
| --- | --- |
| 2026-11-09 | Creación del documento tras revisar el código, las 14 specs y el flujo `spec-impl`. Se documentan contratos, estado, gestos, pantallas, trampas y deuda conocida. |
| 2026-12-05 | Actualización tras SPEC 15–18: administrador con pestañas, persistencia, onboarding y zonas de descripción contextual (SPEC 17). |
| 2026-12-05 | SPEC 20: se elimina la tirada por defecto configurable; queda solo la tirada activa y el respaldo `celtic-cross`/onboarding. |
| 2026-12-06 | SPEC 27: copia de la lectura en Markdown al portapapeles; formateador puro, fallback y botón en la pantalla de tiradas. |
| 2026-12-06 | SPEC 28: etiqueta de la variante actual siempre visible en las zonas de descripción de carta y posición. |
| 2026-12-06 | SPEC 29: cartas invertidas opt-in; `reversed` por carta, barajado que resuelve solo las ocultas, render sin espejo, descripción inicial invertida y copia Markdown con referencia al derecho. |
| 2026-12-07 | SPEC 31: control por teclado con `KEYMAPS`/`dispatch`, cursor de tirada sobre `selectedPosition`, barajado con `B`, copia con `Ctrl`/`Cmd`+`C`, ayuda en «Ajustes», reflejo del atajo y último comando en la franja de debug. |
| 2026-12-07 | SPEC 32: `Enter`/`Espacio` voltean la cima; `↑`/`↓` invertidas (`↑` siguiente); anillo ámbar en la posición seleccionada, con variante para giradas; `Enter`/`Espacio` cedidos a los botones enfocados y `blur()` al ocultar una pantalla. |
| 2026-12-07 | SPEC 33: `S` muestra (idempotente) y `Esc` oculta; `Esc` cierra por capas (admin, descripciones de la tirada, vuelta a la baraja) y decide por `spreadsOverlaysVisible`, no por `overlaysHidden`. El tap sigue alternando. |
| 2026-12-07 | SPEC 34: `ZONE_COMMANDS`/`KEY_GRID` como fuente única; admin arriba derecha, volteo abajo derecha y reset abajo izquierda; `E` admin en ambas pantallas, `C` voltea y `Z` restablece solo en la baraja; feedback de zonas solo en la baraja y destello del botón «⚙ Admin» en la tirada; los gestos pasan por `dispatch` con `flash: false`. |
| 2026-12-07 | SPEC 35: tonos por comando (`spreads` morado, `deck` dorado, `danger` rojo, `admin` turquesa) derivados de `COMMAND_TONES`; tokens `--tone-*` en `:root` y clases `.tone-*`; `zoneClass`/`adminButtonClass`; puntos de color en la ayuda. |
| 2026-12-07 | SPEC 37: superficies por pantalla (`--surface-*`); baraja neutra, tirada morada y admin cian con radial centrado que termina en la base; dorso neutro en baraja, carta colocada y miniatura de la franja. |
| 2026-12-07 | SPEC 38: la posición seleccionada con carta boca arriba lleva `card-face-up` y un anillo reforzado (separador oscuro, anillo de 3 px y halo de 30 px); vacío y boca abajo no cambian. |
| 2026-12-10 | SPEC 41: pantalla de ayuda propia (`'help'`, `--z-help`, superficie verde) con pila de pantallas; `?`/`F1` alternan la ayuda, `Esc` cierra por capas y la tabla de atajos sale de «Ajustes»; gestos derivados de `ZONE_COMMANDS`, botones «?», guía estática `public/guia.html` en pestaña nueva; sin persistencia nueva. |
| 2026-12-10 | SPEC 42: la ayuda ocupa la esquina superior derecha (`toggleHelp` para gesto, `E`, `?` y `F1`), el administrador pasa a botones y el tono `help` sustituye al `admin`; la ayuda gana Admin, Reiniciar (vuelve a la baraja), diagrama QWERTY decorativo y glosario `<dl>`; reset inferior izquierdo intacto. |
| 2026-12-13 | SPEC 45: fuentes separadas (shell HTML, `styles/`, `js/core`/`js/ui`/`js/app.js`), Vue e Interact vendorizados, arranque por HTTP y suite `node --test` (63 tests al cerrar). |
| 2026-12-13 | SPEC 46: catálogo único de comandos, esquema de ajustes, ciclo y panel únicos de descripción, predicado único de cartas y superficie del `setup` recortada a lo que usa la plantilla. |
| 2026-12-14 | SPEC 47: estado efímero con dueño (`createTimers`, `createTapDetector`, sesiones con `reset()`, `resetReading`), una sola higiene de pantalla y cargador único de recursos. |
| 2026-12-14 | SPEC 48: caché de arte inyectable, calentado desde los componentes (sin espejo), `.app-screen` y reglas CSS sin duplicados, tokens compartidos con la guía y contratos de CSS en pruebas. |
| 2026-12-14 | SPEC 44: `thumbnail` opcional en el contrato, `getCardThumbnailUrl` sin derivar nombres, `.card-thumb` en `CardArt` (miniatura primero, franja solo miniatura), `rws`/`marseille` en WebP con miniaturas, presupuestos y pipeline offline documentados. |
| 2026-12-14 | SPEC 49: pantalla `deckGrid` como proyección de `deck` (paginación pura 4/9, scroll-snap, selección y teclado, doble toque que voltea solo `faceUp`); `Z`/abajo-izquierda abre la cuadrícula y el reset queda solo en la ayuda; colocar una carta revela la franja si `showSpreadStrip` está activo; `grid.css` después de `deck.css`, ayuda y guía actualizadas. |
| 2026-12-15 | SPEC 50: selección, doble toque con contexto, carta ampliada con arte final y descripción reutilizada, navegación circular, corte por rotación (`K`/«Cortar») y mapa `deckGridExpanded`; overlays compartidos con el pestillo desde `deckGrid` y tap simple sobre carta o puntero en la baraja; ayuda con tabla «Carta ampliada» y glosario de doce términos; sin persistencia nueva. |
| 2026-12-29 | SPEC 51: el administrador pierde el botón «? Ayuda» de la cabecera y gana un `<h1>` «Administrador» con foco (`adminTitleRef`); `.app-screen-title` se comparte desde `screens.css`; `.admin-action` pasa a ser el único control relleno dorado, la fila seleccionada usa anillo neutro, `.danger` sobrescribe color y «Ver guía y atajos» usa `.admin-secondary`; sin cambios de datos ni persistencia. |
| 2026-12-31 | SPEC 52: la terminología visible pasa de «mazo» a «baraja» con concordancias femeninas en interfaz, administrador, ayuda, guía, copia `**Baraja:**`, errores de contrato/loader y descripciones de datos; identificadores, contratos, rutas y persistencia no cambian. |
| 2027-01-01 | SPEC 53: landing estática en `landing/` (HTML+CSS sin JS) y composición de `_site/` con `scripts/build-site.mjs` (landing en `/`, app en `/app/`, `tokens.css` y `assets/cards/`); workflow de GitHub Pages, `site:build`/`site:serve`, metadatos y SEO con URL del proyecto, `og.png` offline y pruebas de composición y contratos de la landing. |
| 2027-01-01 | SPEC 54: referencia al repositorio y a la licencia MIT al final de la ayuda (`REPO_URL`/`repoUrl`, bloque `.help-repo`), archivo `LICENSE` MIT con titular `akobashikawa`, mención en el pie de la landing, en `guia.html` y sección «Licencia» del README; `tests/help.test.js` fija las referencias. |
| 2027-01-01 | SPEC 55: el workflow de Pages ejecuta `npm ci` antes de `npm test`; las pruebas de UI importan `vue` desde `node_modules` y su ausencia hacía fallar el despliegue (corrige la decisión D10 de SPEC 53). |

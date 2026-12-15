# SPEC 45 — Fuentes separadas y arnés de pruebas

> **Estado:** Implementado
> **Depende de:** SPEC 10, SPEC 43 (compatible con SPEC 44)
> **Fecha:** 2026-12-13
> **Objetivo:** sacar CSS y JS de `public/index.html` a archivos con una
> responsabilidad cada uno y añadir una suite `node --test` que congele el
> comportamiento puro de la app, sin bundler, sin transpilación y sin cambiar la
> interfaz.

> **Nota:** esta spec no cambia ni un gesto ni un píxel. Es el andamio que hace
> verificables las tres siguientes: primero se parte y se prueba lo que ya
> existe; después se reescribe la UI duplicada (SPEC 46), el estado efímero
> (SPEC 47) y la piel (SPEC 48).

## Por qué existe este spec

| Dato | Hoy |
| --- | --- |
| `public/index.html` | 6.601 líneas |
| CSS inline | 1.927 líneas (29 %) |
| Plantilla inline | 713 líneas (11 %) |
| JS inline | 3.882 líneas (59 %) |
| `setup()` | 3.090 líneas: 60 `ref`, 75 `computed`, ~137 funciones, 133 claves devueltas |
| Pruebas automatizadas | 0 |
| Build / bundler | ninguno |

Dos problemas concretos:

1. **Un solo archivo no escala en revisión.** Cualquier cambio compite por el
   mismo contexto: tocar la cola de imágenes exige desplazarse 1.900 líneas de
   CSS y 700 de plantilla. El CSS ya está escrito por secciones (mazo,
   descripciones, franja, feedback, tiradas, ayuda, administrador) y el JS ya
   está escrito como si fueran módulos: `validateDeck`, `parseDeck`,
   `createRotationTracker` y `formatReadingMarkdown` viven a nivel de módulo,
   sin Vue y sin estado. Solo les falta el archivo.
2. **Sin pruebas, ningún refactor es seguro.** Después de 43 specs y 6.600
   líneas, la única red es una matriz manual. Eso basta para features; no basta
   para mover código de sitio. SPEC 46–48 son mecánicas pero extensas, y su
   criterio de aceptación no puede ser «parece que funciona».

El objetivo no es cobertura alta: es **cubrir lo puro y lo crítico** —contratos
de datos, geometría de orientación, formato de la lectura— y dejar la UI en la
matriz manual, que ya existe y funciona.

## Alcance

**In:**

- `package.json` privado, `"type": "module"`, sin dependencias de runtime y con
  `vue` como única `devDependency` (reactividad real para las pruebas de
  SPEC 46/47).
- Scripts: `npm test` (`node --test`), `npm run test:watch`, `npm run serve`
  (servidor estático para desarrollo).
- Partir el CSS en `public/styles/*.css` con `@import` no: `<link>` explícitos.
- Partir el JS en `public/js/core/*` (puro) y `public/js/ui/*` (Vue o
  navegador) con `public/js/app.js` como punto de entrada.
- Vendorizar Vue e Interact en `public/vendor/` (ver Decisión D2).
- Tests de caracterización de todo lo puro, más la validación de las islas JSON
  reales de `index.html`.
- Actualizar `AGENTS.md`, `README.md` y `KNOWLEDGE.md`: cómo se ejecuta ahora,
  mapa de archivos y comando de pruebas.

**Fuera de alcance:**

- Cambiar comportamiento, estilos, medidas o accesibilidad.
- Partir `setup()` en composables: eso es SPEC 47; aquí solo se mueve el archivo
  completo.
- Sustituir interact.js, Vue o el mecanismo de islas.
- `jsdom`, `@vue/test-utils`, Playwright y pruebas de navegador (Decisión D4).
- Bundler, minificador, TypeScript, ESLint, CI.
- `file://` como forma de arranque (Decisión D1).

## Estructura de archivos

```
public/
  index.html                 shell: <link>, #app, islas JSON y x-template
  vendor/
    vue.global.prod.js       versión fijada
    interact.min.js          versión fijada
  styles/
    tokens.css               :root (--z-*, --tone-*, --surface-*), .tone-*
    base.css                 reset, html/body, #app, .sr-only, transición .fade
    deck.css                 .stack, .card, .card-window, .pointer, .debug-bar
    descriptions.css         .description-layer y los dos paneles
    strip.css                .spread-strip y sus huecos
    feedback.css             esquinas, semicírculos, .shuffle-*, .orientation-pulse
    spreads.css              .spreads-screen, .slot, .placed-card
    help.css                 .help-screen y su contenido
    admin.css                .admin-screen y su contenido
  js/
    core/                    puro: sin Vue, sin DOM
      constants.js           ids, patrones, defaults, límites, campos del contrato
      deck-contract.js       isSimpleFileName, validateDeck, parseDeck
      spread-contract.js     validateSpread, parseSpread
      descriptions.js        variantes, preferencia por orientación, adyacentes
      orientation.js         isReversed/orientationOf/toggleReversed + createRotationTracker
      reading.js             formatReadingDate, formatReadingMarkdown
    ui/                      Vue o APIs de navegador
      art-cache.js           estado por URL y cola de calentado (SPEC 43)
      components.js          CardArt, CardBackArt
      resources.js           registro, carga y arranque de mazos y tiradas
    app.js                   createApp + setup() (sin cambios internos)
tests/
  islands.test.js
  deck-contract.test.js
  spread-contract.test.js
  descriptions.test.js
  orientation.test.js
  rotation-tracker.test.js
  reading.test.js
  vendor.test.js
```

Reglas de dependencia, aplicadas a mano en revisión y con un test estructural:

- `core/` no importa nada de `ui/` ni de `app.js`, y no menciona `window`,
  `document`, `Vue`, `navigator` ni `localStorage`.
- `ui/` puede importar `core/` y usar APIs del navegador.
- `app.js` importa `core/` y `ui/`; nadie importa `app.js`.
- Sin ciclos. Si un módulo necesita algo de otro, se invierte la dirección o se
  inyecta por parámetro.

Reparto concreto del JS actual (rangos de `public/index.html` hoy):

| Archivo | Origen | Nota |
| --- | --- | --- |
| `core/constants.js` | 3139–3150 y patrones de 2840–2870 | sin estado |
| `core/deck-contract.js` | 2873–2933 | `availableDecks` no entra aquí |
| `core/spread-contract.js` | 3013–3076 | `availableSpreads` no entra aquí |
| `core/descriptions.js` | 3160–3190, 3342–3362 | variantes, preferencia por orientación y adyacentes |
| `core/orientation.js` | 3190–3340, 3363 | incluye `isCrossedPosition`; `createRotationTracker` ya es puro |
| `core/reading.js` | 3363–3436 | el portapapeles se queda en `app.js`: toca `document` |
| `ui/art-cache.js` | 2721–2796 | estado de módulo, se mueve tal cual |
| `ui/components.js` | 2797–2832 | depende del global `Vue` |
| `ui/resources.js` | 2934–3130, 3151–3160 | usan `ref` y `document` |
| `app.js` | 3463–6600 | `setup()` intacto, importa lo anterior |

`app.js` seguirá teniendo ~3.100 líneas: es deuda declarada y la pagan SPEC 46
y SPEC 47. El objetivo de esta spec es que esa deuda no crezca y que lo puro
quede aislado y probado.

## Cómo se carga

```html
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Virtual Tarot</title>
  <link rel="stylesheet" href="styles/tokens.css">
  <link rel="stylesheet" href="styles/base.css">
  <link rel="stylesheet" href="styles/deck.css">
  <link rel="stylesheet" href="styles/descriptions.css">
  <link rel="stylesheet" href="styles/strip.css">
  <link rel="stylesheet" href="styles/feedback.css">
  <link rel="stylesheet" href="styles/spreads.css">
  <link rel="stylesheet" href="styles/help.css">
  <link rel="stylesheet" href="styles/admin.css">
</head>
<body>
  <div id="app"><!-- plantilla actual, sin cambios --></div>

  <script src="vendor/vue.global.prod.js"></script>
  <script src="vendor/interact.min.js"></script>

  <!-- Islas de datos y de plantilla: se quedan en el HTML -->
  <script type="application/json" id="built-in-onboarding-deck">…</script>
  <script type="application/json" id="built-in-onboarding-spread">…</script>
  <script type="text/x-template" id="card-art-template">…</script>
  <script type="text/x-template" id="card-back-art-template">…</script>

  <script type="module" src="js/app.js"></script>
</body>
</html>
```

- El orden de los `<link>` es el orden de cascada actual: `tokens.css` primero
  porque define las variables que consumen los demás.
- Los dos scripts de vendor son clásicos y se ejecutan antes del módulo, así que
  `window.Vue` e `window.interact` existen cuando arranca `js/app.js`.
- Las islas se quedan en `index.html`: son datos y plantillas, no lógica, y los
  componentes las referencian por `id`. Moverlas obligaría a un `fetch` o a un
  registro en JS, sin ganancia.
- La plantilla raíz sigue siendo in-DOM, así que sigue la convención de cerrar
  explícitamente los componentes (`<card-art …></card-art>`).

## Dependencias externas

### Decisión D1 — Módulos ES y arranque por HTTP

Los módulos ES no se cargan desde `file://` (el navegador bloquea el grafo por
CORS). Con esta spec, la app **se sirve**:

```bash
npm run serve     # python3 -m http.server 8000 --directory public
# http://localhost:8000/
```

Consecuencias, todas explícitas:

- Se retira de `AGENTS.md` y `README.md` la instrucción «abrir
  `public/index.html`». El modo `file://` deja de ser un camino soportado; la
  isla de `onboarding` sigue existiendo como respaldo **de red**, no de
  protocolo (si `decks/rws/deck.json` falla, se arranca con onboarding).
- El arranque por HTTP ya era el camino principal: los mazos y las tiradas
  viven en `decks/` y `spreads/` y se cargan con `fetch`.
- Si el producto exige conservar `file://`, **este spec no cambia**: se
  mantienen los mismos archivos, los mismos límites y las mismas pruebas, y
  solo cambia el mecanismo de carga por scripts clásicos con un espacio de
  nombres. En ese caso las pruebas cargarían los archivos con `node:vm`, que es
  menos ergonómico y más frágil; por eso se recomienda D1 tal como está.

### Decisión D2 — Vendorizar Vue e Interact

```
public/vendor/vue.global.prod.js      https://unpkg.com/vue@3.5.13/dist/vue.global.prod.js
public/vendor/interact.min.js         https://cdn.jsdelivr.net/npm/interactjs@1.10.27/dist/interact.min.js
```

Motivos: la app deja de depender de la red para arrancar (hoy sin internet no
hay ni `createApp`), y las pruebas y la revisión usan exactamente el mismo build
que producción. `package.json` fija la misma versión de `vue` como
`devDependency`; `tests/vendor.test.js` compara ambos números y falla si
divergen. Si se prefiere seguir con CDN, se elimina ese test y se documenta la
deriva en `AGENTS.md`.

## Arnés de pruebas

```json
{
  "name": "tarot-app",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test",
    "test:watch": "node --test --watch",
    "serve": "python3 -m http.server 8000 --directory public"
  },
  "devDependencies": {
    "vue": "3.5.13"
  }
}
```

- `node --test` descubre `tests/**/*.test.js` (Node ≥ 20; el entorno tiene 24).
- Sin red, sin DOM, sin reloj real y sin azar. `Math.random` y `Date.now` no se
  usan en `core/`; si algún día se necesitan, se inyectan (`now`, `random`).
- Cada test importa el módulo por ruta relativa (`../public/js/core/…`) y
  construye sus datos a mano; los fixtures grandes se leen del HTML real.
- Un `*.test.js` por módulo, máximo un nivel de `describe`, nombres en español
  que describan la regla, no la función.
- Cobertura opcional: `node --test --experimental-test-coverage`. No es
  criterio de aceptación: el criterio es que las reglas de abajo estén cubiertas.

## Inventario de pruebas de caracterización

| Archivo | Congela | Asserts |
| --- | --- | --- |
| `tests/islands.test.js` | las dos islas del `index.html` real pasan el contrato; el fallback de arranque no se rompe al editar el fixture | 4 |
| `tests/deck-contract.test.js` | `validateDeck`/`parseDeck`: id, carpeta esperada, duplicados, `image`/`backImage`, `imageFit`, campos de descripción, carta no objeto | 12 |
| `tests/spread-contract.test.js` | `validateSpread`/`parseSpread`: id, `location`, `positions`, nombres duplicados, `rotation` numérica, `description` opcional | 10 |
| `tests/descriptions.test.js` | `buildDescriptionVariants` descarta vacíos y respeta orden/etiquetas; `preferredDescriptionIndex` con invertida sin campo; `getAdjacentDescriptionVariant` con 0, 1 y 2 variantes | 7 |
| `tests/orientation.test.js` | `isReversed`, `orientationOf` (`back`/`upright`/`reversed`), `toggleReversed` devuelve si cambió; `isCrossedPosition` | 6 |
| `tests/rotation-tracker.test.js` | un dedo no arma; 12° de zona muerta; 60° de commit; 10 px de tolerancia; el pellizco gana por intención y llama `onYield` sin `onFinish`; tercer puntero cancela; `reset()` deja `isActive()` falso | 9 |
| `tests/reading.test.js` | `formatReadingMarkdown`: fecha, cabeceras, posición vacía `—`, carta boca abajo sin revelar, invertida `· Invertida` y `[Al derecho: …]`, `[Datos: …]`, `[Alternativa: …]` | 8 |
| `tests/vendor.test.js` | la versión de `public/vendor/vue.global.prod.js` coincide con `devDependencies.vue` | 1 |

Reglas que se congelan y no se deben «mejorar» sin spec:

- `validateDeck` y `validateSpread` devuelven un array de mensajes en español y
  no lanzan; `parseDeck`/`parseSpread` lanzan `Mazo inválido: …` /
  `Tirada inválida: …`.
- `orientationOf` devuelve `back` con `faceUp: false` aunque `reversed` sea
  `true`.
- `createRotationTracker` no emite `onLock`/`onPreview` por debajo de la zona
  muerta y no emite `onFinish` si el pellizco gana.

## Comportamiento

Sin cambios observables. Lo que se mueve no se edita: los cuerpos de funciones,
los valores de las reglas CSS y el orden de la cascada se copian literalmente.
Los únicos cambios de texto permitidos son los encabezados de archivo y los
comentarios que documentan el reparto.

## Plan de implementación

1. `package.json`, `tests/vendor.test.js` y una prueba mínima de `parseDeck`
   contra una copia temporal: confirma que el runner funciona antes de mover
   nada.
2. Vendorizar Vue e Interact; cambiar los dos `<script src>`.
3. Extraer `core/` (constants, deck, spread, descriptions, orientation,
   reading) e importarlos desde `app.js`. Escribir sus pruebas; verde antes de
   seguir.
4. Extraer `ui/` (art-cache, components, resources). `app.js` queda con
   `createApp`, `setup()` y el portapapeles.
5. Extraer el CSS en el orden de arriba y sustituirlo por `<link>`. No se toca
   ninguna declaración; solo se mueven bloques enteros con su comentario.
6. Cambiar el arranque a `<script type="module">` y eliminar el `<style>` y el
   `<script>` inline que queden.
7. Actualizar `AGENTS.md` (§Run, arquitectura, convenciones), `README.md`
   (cómo se ejecuta) y `KNOWLEDGE.md`. Añadir a `AGENTS.md` el comando de
   pruebas y la regla «`core/` no conoce Vue ni el DOM».

> **Nota de implementación:** el `<script type="module">` y la retirada del
> `<script>` inline se adelantaron al paso 3, porque importar `core/` exige el
> punto de entrada de módulo; el paso 6 se limitó a comprobarlo. El CSS salió
> en el paso 5 y los commits se agruparon por afinidad (vendor, fuentes, CSS y
> documentación).

## Criterios de aceptación

- `npm test` termina en verde en menos de 2 s, sin red.
- `node --test` descubre los 8 archivos y suma al menos 57 asserts (hoy 63).
- `wc -l public/index.html` ≤ 900 (hoy 6.601).
- No queda ningún `<style>` ni bloque `<script>` con lógica en `index.html`;
  solo `vendor/`, las islas y el módulo de entrada.
- La suma de `public/styles/*.css` está a ±20 líneas de 1.927 (solo movimiento).
- `grep -n "window\.\|document\.\|Vue\." public/js/core/` no devuelve nada.
- Ningún archivo de `core/` importa de `ui/` ni de `app.js`.
- `npm run serve` + navegador: comportamiento idéntico en la matriz manual.
- `AGENTS.md`, `README.md` y `KNOWLEDGE.md` describen el nuevo arranque y las
  pruebas.

## Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | `npm run serve` y abrir `http://localhost:8000/` | arranca con `rws` + `celtic-cross` |
| 2 | `?deck=french` | carga el mazo francés |
| 3 | `?spread=three-cards` | carga la tirada de tres |
| 4 | Cortar la red antes de cargar `rws` | onboarding, sin errores en consola |
| 5 | Arrastrar el puntero a las cuatro esquinas y cuatro lados | mismo feedback y mismas acciones |
| 6 | Pulsación larga 2 s | carga y anillos girando; soltar cierra |
| 7 | Voltear, invertir (`R`) y girar el mazo (dos dedos) | igual que antes |
| 8 | Colocar, devolver (abajo), pasar (izquierda/derecha) | igual que antes |
| 9 | Doble toque en la franja, en la cima y en el puntero | igual que antes |
| 10 | Tirada: zoom con rueda, pellizco, pan, doble toque, copiar | igual que antes |
| 11 | Descripciones: flechas, etiqueta de variante, invertida | igual que antes |
| 12 | Ayuda (`?`), admin, ajustes y restaurar | igual que antes |
| 13 | `?` y `Esc` en cada pantalla | mismo cierre por capas |
| 14 | Ventana de 360 px y de 1440 px | misma composición |

## Decisiones

- **D1** Módulos ES y arranque por HTTP; se retira `file://` (justificado arriba).
- **D2** Vendorizar Vue e Interact, con la versión fijada y verificada por test.
- **D3** Las pruebas viven en `tests/` en la raíz, no en `public/`: no se
  publican y no se confunden con el código de la app.
- **D4** Sin `jsdom` ni pruebas de navegador en esta spec. La UI se cubre con la
  matriz manual de siempre; el nivel siguiente (Playwright) merece su propia
  spec cuando haya una razón concreta.
- **D5** Las islas JSON y `x-template` se quedan en `index.html`.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Regresión de cascada al partir el CSS | mover bloques enteros, mismo orden de `<link>`, matriz visual de 14 casos |
| TDZ por orden de módulos al partir | `app.js` único punto de entrada; `core/` sin estado compartido; los tests importan módulos sueltos y detectan un ciclo |
| El `setup()` sigue siendo enorme y el refactor se pospone | deuda declarada y objetivos de 46/47; esta spec no la aumenta |
| Perder `file://` | D1 documentada; el respaldo de onboarding sigue probado por HTTP |
| Vendorizar arrastra versiones viejas | test de versión y fecha de actualización en `AGENTS.md` |
| Divergencia entre la isla y el fixture de prueba | `tests/islands.test.js` lee el HTML real, no una copia |

## Lo que **no** está en este spec

- Reducir `setup()` ni extraer composables.
- Cambiar la UI, los gestos, el teclado, la persistencia o los contratos.
- Unificar pantallas, tokens o duplicados de CSS (SPEC 48).
- Pruebas de navegador, CI, cobertura mínima obligatoria.
- Cambiar `decks/`, `spreads/` o la generación de imágenes (SPEC 44).

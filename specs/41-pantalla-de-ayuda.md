# SPEC 41 — Pantalla de ayuda y guía

> **Estado:** Implementado
> **Depende de:** SPEC 06, 08, 15, 17, 23, 24, 25, 27, 31, 32, 33, 34, 35, 37, 40
> **Fecha:** 2026-12-10
> **Objetivo:** Añadir una pantalla de ayuda con una guía breve, las tablas de
> teclas y gestos generadas desde `KEYMAPS`/`ZONE_COMMANDS` y un enlace a
> `public/guia.html`, sustituyendo la ayuda incrustada en «Ajustes».

> **Nota (SPEC 42):** la ayuda pasa a la esquina superior derecha, estrena
> «⚙ Configuración» y «⟲ Reiniciar», sustituye `HELP_SECTIONS` por un diagrama
> y un glosario, y `toggleHelp` queda como único comando de ayuda.

## Por qué existe este spec

`?` y `F1` abren hoy el administrador en la pestaña «Ajustes». La ayuda existe,
pero está enterrada entre visibilidad, almacenamiento y restauración: quien pide
ayuda no debería aterrizar en un panel de configuración, y quien configura no
debería encontrarse una tabla de atajos en medio.

Además la ayuda actual está coja. Las tablas se generan desde `KEYMAPS`, así que
las teclas siempre están al día, pero **los gestos** —las cuatro esquinas y los
cuatro lados del puntero, que son la interacción principal— solo están en el
`README.md`. Un usuario que abre `?` no aprende a usar la aplicación, solo a
teclearla.

La ayuda necesita además contar algo que no cabe en una tabla: qué es el mazo,
qué es una tirada, qué significa invertir una carta. Eso vive mejor en una
página de guía enlazada, autocontenida y sin duplicar los atajos, para que no
pueda contradecir a la aplicación.

## Alcance

**In:**

- Pantalla `'help'` hermana del administrador: pantalla completa, scroll
  propio, `fade`, superficie y capa propias.
- Pila de navegación `screenStack` que sustituye a `adminReturnScreen` y a
  `adminBackLabel`: `activeScreen` pasa a ser un `computed` sobre la cima.
  Permite admin → ayuda → admin sin perder la pestaña.
- `?` y `F1` pasan de `openAdmin('settings')` a `dispatch('toggleHelp')`:
  abren la ayuda y, si ya está abierta, la cierran.
- Comandos `openHelpScreen`, `closeHelpScreen` y `toggleHelp` en el bus
  existente, sin `guarded` y sin `queueable`.
- `Esc` gana un primer nivel: ayuda → administrador → descripciones → mazo.
- Contenido de la pantalla: `HELP_SECTIONS` (guía breve), tablas de teclas
  derivadas de `keyboardHelp` y tabla de gestos derivada de `ZONE_COMMANDS` +
  `ZONE_LABELS` + `COMMAND_LABELS` + `COMMAND_TONES`.
- Botón «?» visible en `.spreads-actions` y en la cabecera del administrador;
  el mazo no gana botones.
- «Ajustes» pierde las tres tablas de teclas y gana un párrafo corto y un
  botón «Ver guía y atajos» que ejecuta `openHelpScreen`.
- Página estática `public/guia.html`: guía narrativa, autocontenida, sin CDN,
  enlazada con `href="./guia.html"` y `target="_blank"` para no perder la
  partida en curso.
- Tokens `--z-help` y `--surface-help` en `:root`, dentro de la escala de capas
  de SPEC 24 y el patrón de superficies de SPEC 37.
- Accesibilidad: `h1` con foco al abrir, `aria-labelledby`, devolución del foco
  al cerrar, difuminado del foco al ocultarse la pantalla.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y la nota de SPEC 31.
- Matriz manual de pruebas.

**Fuera de alcance:**

- Onboarding, tutorial guiado o globos sobre la interfaz.
- Ayuda contextual por pantalla o por elemento (globos, tooltips, «?» en cada
  sección).
- Buscar dentro de la ayuda, índice navegable o historial.
- Editar la guía desde la aplicación: `guia.html` es un archivo estático.
- Persistir que la ayuda ya se vio, la última sección o la pantalla de origen.
- Un generador de documentación o un sitio de docs externo.
- Internacionalización; todo el texto sigue en español.
- Cambiar el mapa de gestos: las ocho zonas siguen ocupadas y la ayuda no
  añade una novena.
- Administrador, mazos, tiradas, contratos JSON, `tarot:settings:v1` y
  `specs/.spec-config.yml`.
- Tests automatizados (el repo no tiene toolchain; matriz manual abajo).

## Modelo de datos

La pila de pantallas es el único estado nuevo y es efímero: no se persiste.

```js
// Sustituye al ref activeScreen y a adminReturnScreen. La cima es la pantalla
// visible; el frame anterior da la etiqueta del botón de volver.
const screenStack = ref(['deck']); // 'deck' | 'spreads' | 'admin' | 'help'
const activeScreen = computed(() => screenStack.value[screenStack.value.length - 1]);
const previousScreen = computed(() => screenStack.value[screenStack.value.length - 2] ?? null);

const pushScreen = (id) => {
  if (activeScreen.value === id) return; // idempotente
  screenStack.value = [...screenStack.value, id];
};

const popScreen = () => {
  if (screenStack.value.length > 1) screenStack.value = screenStack.value.slice(0, -1);
};

// Volver a una pantalla que puede estar ya debajo: pop si es la anterior,
// replace si no. La usa la activación de una tirada desde el administrador.
const replaceScreen = (id) => {
  popScreen();
  pushScreen(id);
};
```

Convenciones:

- `openAdmin(tab)` hace `pushScreen('admin')` y fija `adminTab`, que sigue
  siendo un `ref` de sesión: la pestaña sobrevive a la ayuda sin guardarla en
  el frame.
- `closeAdmin` deja de existir como caso especial: es `closeScreen()`.
- La etiqueta del botón de volver se deriva del frame anterior:
  `deck → '← Mazo'`, `spreads → '← Tiradas'`, `admin → '← Admin'`,
  `null → '← Volver'`.

Contenido de la ayuda, como datos puros:

```js
const DOCS_URL = './guia.html'; // relativa: funciona por HTTP y por file://

// Narrativa corta; el texto final vive en la plantilla en español.
const HELP_SECTIONS = [
  { id: 'deck', title: 'El mazo' },
  { id: 'pointer', title: 'El puntero y sus gestos' },
  { id: 'reading', title: 'Colocar y leer' },
  { id: 'copy', title: 'Guardar la lectura', body: 'Markdown al portapapeles' },
];

// Etiqueta legible de cada zona de ZONE_COMMANDS (SPEC 34); no hay una
// segunda tabla de gestos: la ayuda se deriva de la misma fuente.
const ZONE_LABELS = {
  'top-left': 'Esquina superior izquierda',
  'top-right': 'Esquina superior derecha',
  'bottom-left': 'Esquina inferior izquierda',
  'bottom-right': 'Esquina inferior derecha',
  top: 'Lado superior',
  bottom: 'Lado inferior',
  left: 'Lado izquierdo',
  right: 'Lado derecho',
};

// Filas que no viven en KEYMAPS: dígitos y atajos globales.
const HELP_EXTRA_ROWS = [
  { keys: '1–9 / 0', action: 'Seleccionar la posición 1–10' },
];
const GLOBAL_KEY_ROWS = [
  { keys: '? / F1', action: 'Abrir o cerrar la ayuda' },
  { keys: 'Esc', action: 'Cerrar la capa visible' },
  { keys: 'Ctrl/Cmd + C', action: 'Copiar la lectura' },
];

// Gestos agrupados por comando, con su tono, derivados de ZONE_COMMANDS.
const gestureHelp = computed(() => rowsFor(ZONE_COMMANDS, ZONE_LABELS));
```

`keyboardHelp` (SPEC 31) se reutiliza tal cual: la ayuda consume
`keyboardHelp.deck` y `keyboardHelp.spreads` sin cambios en su generación.

Comandos y teclado:

```js
const commands = {
  // ...
  openHelpScreen:  { run: () => openHelp(),  guarded: false, queueable: false },
  closeHelpScreen: { run: () => closeHelp(), guarded: false, queueable: false },
  toggleHelp:      { run: () => (activeScreen.value === 'help' ? closeHelp() : openHelp()),
                     guarded: false, queueable: false },
};

// help no tiene teclas propias: `?`/`F1` se resuelven antes de KEYMAPS, como
// `Esc`. La entrada vacía lo deja explícito.
const KEYMAPS = {
  // ...
  help: {},
};

const COMMAND_LABELS = {
  // ...
  openHelpScreen: 'Abrir la ayuda',
  closeHelpScreen: 'Cerrar la ayuda',
};

const COMMAND_TONES = {
  // ...
  openHelpScreen: 'admin', // misma familia que la configuración
};

const COMMAND_BUTTONS = {
  openAdminScreen: 'admin-button',
  openHelpScreen: 'help-button', // en tiradas destella el «?»
};
```

`openHelp` y `closeHelp` limpian los toques pendientes de la pantalla de origen
(`clearPendingDeckTap` / `clearPendingTap`) como ya hace `dispatch` con
cualquier comando de teclado. `closeHelp` además difumina el foco activo, con
la misma guarda que `closeAdmin`.

Criterio: **cero estado persistido**. La pila vive en memoria y arranca en
`['deck']`; `tarot:settings:v1` no gana claves.

## Comportamiento

### Navegación

| Acción | Antes | Después |
| --- | --- | --- |
| `?` / `F1` en mazo | admin, pestaña Ajustes | ayuda |
| `?` / `F1` en tirada | admin, pestaña Ajustes | ayuda |
| `?` / `F1` en admin | admin, pestaña Ajustes | ayuda encima del admin |
| `?` / `F1` en ayuda | — | cierra la ayuda y vuelve al origen |
| `Esc` en ayuda | — | cierra la ayuda y vuelve al origen |
| Volver en ayuda | — | `← Mazo` / `← Tiradas` / `← Admin` según el origen |
| Doble toque en la franja | `activeScreen = 'spreads'` | `replaceScreen('spreads')` |

Reglas:

- `?` y `F1` se siguen ignorando con el foco en `INPUT`, `TEXTAREA`,
  `SELECT` o `contentEditable` (`isField`), y con `Ctrl`/`Cmd`/`Alt` pulsados.
- `toggleHelp` no está guardado por `isDeckBusy`: la ayuda se abre aunque el
  mazo esté barajando, girando o colocando una carta. Al cerrarla, la
  animación sigue donde estaba.
- `Esc` mantiene el orden por capas de SPEC 33: ayuda → administrador →
  descripciones visibles de la tirada → volver al mazo. Un `Esc` en el mazo
  sigue ocultando franja y descripción.
- `?` dos veces seguidas deja la aplicación donde estaba, sin apilar dos
  pantallas de ayuda.
- Abrir la ayuda desde el administrador conserva la pestaña activa, las
  selecciones de mazo y tirada y el texto de los campos.
- Al cambiar de pantalla se sigue limpiando el toque pendiente y se difumina
  el foco si estaba dentro de `.spreads-screen`, `.admin-screen` o
  `.help-screen` y esa pantalla deja de estar visible.
- La tarjeta de descripción de la carta no se calcula con la ayuda delante,
  igual que hoy con el administrador.

### Contenido de la pantalla

Orden de la pantalla, de arriba abajo:

1. Botón de volver (fijo arriba a la izquierda, como el resto de pantallas).
2. `h1` «Ayuda» con una línea de contexto: «Se usa la posición física de las
   teclas (QWERTY).»
3. Secciones de `HELP_SECTIONS`: el mazo, el puntero y sus gestos, colocar y
   leer, guardar la lectura. Cada una con dos o tres frases; las de gestos
   llevan su tabla.
4. Tabla de gestos: filas derivadas de `ZONE_COMMANDS` agrupadas por comando,
   con `ZONE_LABELS` unidas por « / », el `COMMAND_LABELS` como acción y el
   punto de tono de SPEC 35.
5. Tablas de teclas: las mismas `keyboardHelp.deck` y `keyboardHelp.spreads`
   de hoy, más `HELP_EXTRA_ROWS` para los dígitos `1–9`/`0` y `GLOBAL_KEY_ROWS`
   para `?`/`F1`, `Esc` y `Ctrl`/`Cmd`+`C`. Estas dos constantes son las únicas
   filas escritas a mano, porque no viven en `KEYMAPS`; el resto se genera.
6. Pie: enlace «Leer la guía completa» a `DOCS_URL` con
   `target="_blank" rel="noopener noreferrer"` y la ruta visible en texto
   pequeño.

Detalle del enlace: la aplicación no persiste el estado de la partida, así que
navegar en la misma pestaña descargaría `index.html` y perdería la lectura. La
pestaña nueva es requisito, no comodidad. Como `guia.html` vive junto a
`index.html` en `public/`, la ruta relativa funciona también con `file://`.

La guía **no repite la tabla de atajos**: describe el mazo, el puntero, las
cuatro esquinas, los cuatro lados, la orientación con `R` y el gesto de dos
dedos, la lectura y la copia, y remite a la ayuda en vivo para las teclas. Así
no puede quedar desincronizada.

### Administrador

- «Ajustes» conserva Visibilidad, Cartas, Almacenamiento y Restaurar.
- La sección «Atajos de teclado» se sustituye por un párrafo de dos líneas y
  el botón «Ver guía y atajos» (`.admin-action`), que ejecuta
  `openHelpScreen`. No queda ninguna tabla de teclas en `index.html` fuera de
  la pantalla de ayuda.
- La cabecera del administrador gana un botón «? Ayuda» alineado a la derecha
  de las pestañas, fuera del `role="tablist"`.
- En la tirada, `.spreads-actions` gana un botón «?» con la clase
  `help-button`; `?` en el teclado lo destella, como `E` destella «⚙ Admin»
  (SPEC 34).
- El mazo no gana botones: la superficie sigue limpia y la ayuda se abre con
  teclado o desde las otras dos pantallas.

### Presentación y capas

- `:root` gana `--z-help: 45` (por encima de `--z-admin: 40`) y
  `--surface-help: radial-gradient(circle, #0b3a2e 0%, var(--surface-base) 100%)`,
  con la misma geometría que las superficies de SPEC 37.
- `.help-screen` es `position: fixed; inset: 0`, opaca, con scroll vertical,
  `touch-action: pan-y` y `user-select: none`, como `.admin-screen`.
- Contenido centrado con `max-width: 1200px` y `padding: 80px 24px 32px` para
  dejar libre el botón de volver; una sola columna, más estrecha que las
  tablas del administrador (`minmax(0, 640px)`).
- En pantallas de hasta 600 px las tablas pasan a filas apiladas y el enlace
  ocupa el ancho disponible.
- `prefers-reduced-motion` no cambia nada: la pantalla solo usa el `fade` ya
  existente, que respeta la preferencia como el resto de pantallas.
- Sin `z-index` locales: la pantalla entera vive en `--z-help`.

### Publicación

- `public/guia.html` es HTML autocontenido: CSS en un `<style>`, sin Vue, sin
  CDN, sin JavaScript y sin fuentes externas. Reutiliza los valores de
  `--surface-base`, `--tone-*` y la tipografía del `index.html` copiados como
  valores literales.
- Incluye un enlace de vuelta a `./index.html` en la cabecera y otro al final.
- No escribe en `localStorage` ni lee preferencias.

## Plan de implementación

1. **Pila de pantallas y comandos.** Introducir `screenStack`,
   `activeScreen`/`previousScreen` computados, `pushScreen`/`popScreen`/
   `replaceScreen`, `openHelp`/`closeHelp`/`toggleHelp`, `KEYMAPS.help`,
   etiquetas y tono. Migrar las siete asignaciones directas de `activeScreen`
   (incluida la de la plantilla de tiradas) y `adminReturnScreen`/
   `adminBackLabel`. Prueba manual: `?` abre una pantalla vacía con el botón
   de volver correcto y `Esc` vuelve al origen; desde el admin, la pestaña se
   conserva.
2. **Pantalla y tokens.** Markup de `.help-screen`, `--z-help`,
   `--surface-help`, `HELP_SECTIONS`, foco en el `h1`, difuminado del foco al
   ocultarse y exclusión de la descripción de carta como en el administrador.
   Prueba manual: la pantalla tapa al admin y a las tiradas, hace scroll con
   el dedo, se ve a 600 px y el foco entra en el título y vuelve al cerrar.
3. **Contenido derivado y limpieza del admin.** `ZONE_LABELS`, tabla de
   gestos, `HELP_EXTRA_ROWS` y `GLOBAL_KEY_ROWS`, tablas de teclas movidas
   desde «Ajustes», botón «Ver guía y atajos», botón «?» en `.spreads-actions`
   y en la cabecera del admin, `COMMAND_BUTTONS.openHelpScreen`. Prueba
   manual: añadir una tecla temporal a `KEYMAPS` la hace aparecer sola en la
   ayuda; «Ajustes» no contiene tablas; `?` destella el botón en tiradas.
4. **Guía estática.** Crear `public/guia.html` con la narrativa, el enlace de
   vuelta y el pie, y conectar `DOCS_URL` desde la ayuda. Prueba manual: el
   enlace abre pestaña nueva por HTTP y por `file://`, la partida sigue viva
   en la pestaña original y la guía no menciona ninguna tecla.
5. **Documentación.** Actualizar `README.md`, `AGENTS.md` (bullet de SPEC 41,
   nota de SPEC 31, administrador y `COMMAND_BUTTONS`), `KNOWLEDGE.md` y
   recorrer la matriz manual completa. Prueba manual: `tarot:settings:v1`
   queda con las ocho claves de siempre y la franja de debug muestra
   `toggleHelp` como último comando.

## Criterios de aceptación

- [x] `?` y `F1` abren la pantalla de ayuda desde el mazo, la tirada y el
      administrador.
- [x] `?` y `F1` con la ayuda abierta la cierran y devuelven al origen exacto.
- [x] `Esc` cierra la ayuda, después el administrador, después las
      descripciones y por último vuelve al mazo.
- [x] Abrir y cerrar la ayuda desde el administrador conserva la pestaña, las
      selecciones y los campos escritos.
- [x] `?` y `F1` se ignoran con el foco en un campo de texto y con
      `Ctrl`/`Cmd`/`Alt`.
- [x] La ayuda se abre durante una animación del mazo y, al cerrarla, la
      animación continúa con normalidad.
- [x] La tabla de teclas se genera desde `KEYMAPS`: una tecla nueva aparece
      sin tocar la plantilla de ayuda.
- [x] La tabla de gestos se genera desde `ZONE_COMMANDS` y cubre las cuatro
      esquinas y los cuatro lados.
- [x] «Ajustes» no contiene tablas de teclas y su botón abre la ayuda.
- [x] El botón «?» existe en la tirada y en el administrador; el mazo no gana
      botones.
- [x] El enlace abre `guia.html` en una pestaña nueva y la partida en curso
      sobrevive; funciona por HTTP y por `file://`.
- [x] `guia.html` no contiene ninguna tabla de atajos ni referencias a
      `KEYMAPS`.
- [x] La pantalla respeta `--z-help` sobre `--z-admin` y `--surface-help`
      termina en `--surface-base`.
- [x] El foco entra en el `h1` al abrir y vuelve al elemento de origen al
      cerrar.
- [x] La ayuda se ve y se recorre con scroll a 600 px de ancho.
- [x] `tarot:settings:v1` sigue siendo la única clave de almacenamiento y no
      gana campos: la ayuda no escribe preferencias.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y la nota de SPEC 31 describen
      la pantalla y el cambio de `?`.
- [x] HTTP y `file://` arrancan sin errores de JavaScript.

## Pruebas manuales

| Caso | Resultado esperado |
| --- | --- |
| `?` en el mazo | Abre la ayuda; volver dice `← Mazo` |
| `F1` en la tirada | Abre la ayuda; volver dice `← Tiradas` |
| `?` en el administrador, pestaña Tiradas | Abre la ayuda; `Esc` vuelve a la pestaña Tiradas |
| `?` con la ayuda abierta | Cierra y vuelve al origen |
| `Esc` en la ayuda | Cierra y vuelve al origen |
| `?` con el foco en el campo «Cargar por id» | No hace nada |
| `?` con el mazo barajando | Abre la ayuda; al cerrar, el barajado sigue |
| `?` dos veces | Una sola pantalla de ayuda; vuelve al origen |
| `S` / `Esc` en el mazo tras cerrar la ayuda | La franja y las descripciones siguen respondiendo |
| Botón «?» en la tirada | Abre la ayuda y destella al pulsar `?` |
| «Ver guía y atajos» en Ajustes | Abre la ayuda |
| Enlace «Leer la guía completa» | Abre pestaña nueva; la partida sigue en la original |
| Mismo enlace por `file://` | Abre `guia.html` igual |
| 600 px de ancho | Tablas apiladas, enlace a ancho completo, sin scroll horizontal |
| Leer la ayuda con la tirada debajo | La pantalla es opaca; no se ven franja ni descripciones |
| Cerrar la ayuda con el foco en un botón | El foco no queda atrapado; el teclado responde |
| Guardar y recargar | Ninguna preferencia nueva; la app arranca en el mazo |
| Cambio de tirada desde el administrador | Se ve la tirada y el volver dice `← Mazo` |

## Decisiones

- **Sí:** pantalla completa y no modal (decisión del usuario): el proyecto ya
  es un router de pantallas con `fade`, tokens de capa y de superficie; un
  modal añadiría un cuarto patrón de overlay y una trampa de foco.
- **Sí:** guía estática en `public/guia.html` (decisión del usuario): no
  depende de GitHub, funciona con `file://` y se puede enlazar en relativo.
- **Sí:** abrir la guía en pestaña nueva: la aplicación no persiste la partida
  y una navegación en la misma pestaña la destruiría.
- **Sí:** mover la tabla de atajos y dejar un enlace en «Ajustes» (decisión del
  usuario): un solo sitio de render, cero duplicación.
- **Sí:** pila de pantallas en lugar de `adminReturnScreen` + un
  `helpReturnScreen` nuevo: la ayuda puede abrirse desde el administrador y
  volver a él sin perder la pestaña; el estado es una lista, no variables por
  pantalla.
- **Sí:** `?` alterna en lugar de solo abrir: es la tecla de ayuda, y con la
  ayuda ya abierta no hay otra acción razonable.
- **Sí:** `toggleHelp`, `openHelpScreen` y `closeHelpScreen` sin `guarded` ni
  `queueable`: la ayuda no compite con las animaciones del mazo y repetir la
  tecla no debe encolar nada.
- **Sí:** tabla de gestos derivada de `ZONE_COMMANDS` con `ZONE_LABELS`: el
  mapa de gestos sigue siendo la única fuente de verdad (SPEC 34).
- **Sí:** botón «?» solo en tirada y administrador: el mazo conserva su
  superficie limpia y el gesto de esquina no se toca.
- **Sí:** la guía externa no repite atajos: remite a la ayuda en vivo para que
  no pueda contradecirla.
- **No:** persistir la pila, la pestaña, la sección de ayuda o un «ya visto».
- **No:** ayuda contextual, onboarding, búsqueda ni índice.
- **No:** una novena zona de gesto para la ayuda.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `activeScreen` como `computed` rompe alguna asignación directa | Las siete asignaciones (seis en script y una en la plantilla) se migran a `pushScreen`/`popScreen`/`replaceScreen` en el paso 1; el criterio exige que no quede ninguna |
| El `watch(activeScreen)` deja de disparar `scheduleFitView` al volver a la tirada | Un `computed` sigue siendo una fuente reactiva para `watch`; se prueba explícitamente abrir y cerrar la ayuda desde la tirada y desde el admin |
| `F1` queda interceptada por el navegador | Se mantiene `?` y se añade el botón «?» visible en dos pantallas |
| Se pierde la partida al abrir la guía | `target="_blank"` obligatorio; el criterio lo verifica por HTTP y por `file://` |
| La guía externa se desincroniza | No contiene atajos; remite a la ayuda generada desde `KEYMAPS` |
| Un doble toque a medias dispara al volver | `openHelp`/`closeHelp` limpian los toques pendientes de la pantalla de origen |
| La ayuda tapa algo que debía seguir accesible | `--z-help` queda por encima de `--z-admin` y la pantalla es opaca, como el admin |
| El foco queda en un botón oculto al cerrar | `closeHelp` difumina el foco y el `watch` lo repite para las tres pantallas |
| `guia.html` introduce dependencias que rompen `file://` | Autocontenida: sin CDN, sin Vue, sin JS y sin fuentes externas |

## Lo que **no** está en este spec

- Onboarding, tutorial guiado o globos sobre la interfaz.
- Ayuda contextual, búsqueda, índice o historial dentro de la ayuda.
- Edición de la guía desde la aplicación o generación de documentación.
- Persistencia de la pila, de la pestaña o de un indicador de «ya visto».
- Internacionalización.
- Cambiar el mapa de gestos, las teclas existentes o el administrador más
  allá de retirar su tabla de atajos.
- Mazos, tiradas, contratos JSON, `tarot:settings:v1` y
  `specs/.spec-config.yml`.
- Tests automatizados: la verificación es la matriz manual de arriba.

Cada uno de esos puntos, si llega, va en su propio spec.

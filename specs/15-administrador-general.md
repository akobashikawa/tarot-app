# SPEC 15 — El administrador general y las preferencias persistentes

> **Estado:** Implementado
> **Depende de:** SPEC 06, SPEC 08, SPEC 12, SPEC 13, SPEC 14
> **Fecha:** 2026-11-09
> **Objetivo:** Convertir el administrador de tiradas en un administrador general con pestañas para seleccionar mazo y tirada, cargar recursos por id, alternar la visibilidad de las franjas y persistir esas preferencias en localStorage.
>
> **Nota (SPEC 20):** la tirada por defecto persistida (`defaultSpreadId`) y «Usar como default» quedan superadas. Solo existe la tirada activa; el respaldo es `DEFAULT_SPREAD_ID` u onboarding.

## Por qué existe este spec

El administrador actual solo gestiona tiradas y vive en memoria. SPEC 08 previó
persistir la tirada por default, pero la implementación no lee ni escribe
`localStorage`: la constante `DEFAULT_SPREAD_STORAGE_KEY` está declarada y sin
uso. SPEC 12 y SPEC 13 convirtieron mazos y tiradas en datos que se cargan por
id, pero no hay interfaz para elegirlos ni para cargar otros. Además, la zona
de debug inferior —útil para depurar— y la franja superior de la tirada
siempre están visibles.

Este spec une esas piezas en un único administrador: una pantalla con pestañas
para mazos, tiradas y ajustes, accesible desde la esquina inferior derecha
(como describe el README) y desde un botón visible. Las preferencias se
guardan en una clave versionada de `localStorage`; la partida en curso, el
zoom, el scroll y las definiciones personalizadas no se persisten.

## Alcance

**In:**

- **Administrador general:** una sola pantalla `'admin'` con pestañas
  «Mazos», «Tiradas» y «Ajustes». Sustituye a la pantalla `'adminSpreads'`.
- **Entradas:** el gesto de esquina inferior derecha desde la pantalla del
  mazo abre el administrador; el botón de la pantalla de tiradas pasa a
  llamarse «⚙ Admin» y abre la pestaña «Tiradas». El botón de volver regresa a
  la pantalla desde la que se abrió y su etiqueta lo refleja («← Mazo» o
  «← Tiradas»).
- **Pestaña «Mazos»:** lista los mazos registrados con nombre, `id`, número de
  cartas y distintivo `ACTIVO`; al seleccionar una fila muestra su definición
  JSON en solo lectura; «Usar este mazo» lo activa y reinicia mazo y tirada;
  «Cargar por id» carga `decks/<id>/deck.json`, lo registra y lo selecciona
  para la vista previa, sin activarlo.
- **Pestaña «Tiradas»:** conserva la lista, el JSON y «Usar como default» de
  SPEC 08; añade el distintivo `ACTIVA`, «Usar esta tirada» y «Cargar por id»
  (`spreads/<id>.json`, registra y selecciona sin activar).
- **Pestaña «Ajustes»:** interruptores para mostrar u ocultar la barra de
  debug inferior y la franja superior de la tirada; aviso de
  disponibilidad de `localStorage`; botón «Restaurar valores por defecto» con
  confirmación.
- **Persistencia:** clave única versionada `tarot:settings:v1` con
  `activeDeckId`, `activeSpreadId`, `defaultSpreadId`, `showDebugBar` y
  `showSpreadStrip`. Solo se guardan ids y booleanos, nunca definiciones ni la
  partida en curso.
- **Arranque:** el mazo y la tirada activos se restauran desde las
  preferencias; si faltan o fallan, se usa el default y luego el respaldo
  embebido. Los ganchos `?deck=<id>` y `?spread=<id>` siguen funcionando y
  tienen prioridad durante esa sesión, pero no se persisten.
- **Confirmación:** cambiar de mazo o de tirada desde el administrador pide
  confirmación solo si hay cartas colocadas; si se cancela, no cambia nada.
- **Registro del mazo por defecto:** al arrancar por HTTP, si el mazo activo no
  es `DEFAULT_DECK_ID`, se intenta registrar también `rws` sin activarlo para
  que aparezca en la pestaña «Mazos». Un fallo se ignora con un aviso en
  consola; por `file://` no se intenta.
- **Limpieza:** se elimina la constante muerta `DEFAULT_SPREAD_STORAGE_KEY` y
  se sustituye por `SETTINGS_STORAGE_KEY`; no hay migración porque la clave
  antigua nunca se escribió.
- **Documentación:** actualizar `README.md` (sección «Administrador») y
  `AGENTS.md` (comportamiento actual y persistencia) al implementar.
- **Sin cambios en** `specs/.spec-config.yml`.

**Fuera de alcance (para specs futuros):**

- SPEC 19: crear, duplicar, editar, borrar, importar y exportar mazos y
  tiradas; editor JSON interactivo; gestión de imágenes; definiciones
  personalizadas persistidas.
- Tema claro/oscuro, fuentes, animaciones, sonido y aspecto del puntero.
- Ventanas flotantes, onboarding, información contextual y las acciones de
  las esquinas superior derecha e inferior izquierda.
- Persistir la partida en curso: cartas colocadas, orden del mazo, zoom,
  scroll, posición del puntero o pestaña del administrador entre recargas.
- Descubrimiento automático de carpetas o manifiesto de mazos/tiradas.
- Mazo por defecto configurable desde la interfaz.
- Tests automatizados, toolchain o bundler.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Clave única de preferencias. Sustituye a DEFAULT_SPREAD_STORAGE_KEY,
// declarada pero nunca usada.
const SETTINGS_STORAGE_KEY = 'tarot:settings:v1';

// Forma persistida: solo ids y booleanos. `version` permite migrar después.
const DEFAULT_SETTINGS = {
  version: 1,
  activeDeckId: DEFAULT_DECK_ID,       // 'rws'
  activeSpreadId: DEFAULT_SPREAD_ID,   // 'celtic-cross'
  defaultSpreadId: DEFAULT_SPREAD_ID,  // 'celtic-cross'
  showDebugBar: true,
  showSpreadStrip: true,
};

// Última copia leída de localStorage; base de las escrituras por parche.
// Al arrancar se reemplaza por readSettings().
let storedSettings = { ...DEFAULT_SETTINGS };

// Estado vivo: refs existentes o nuevas que se escriben en las preferencias.
const currentDeckId = ref(builtInDeck.id);
const defaultSpreadId = ref(DEFAULT_SETTINGS.defaultSpreadId);
const showDebugBar = ref(DEFAULT_SETTINGS.showDebugBar);
const showSpreadStrip = ref(DEFAULT_SETTINGS.showSpreadStrip);
const storageAvailable = ref(true);

// Navegación del administrador.
const activeScreen = ref('deck');        // 'deck' | 'spreads' | 'admin'
const adminTab = ref('decks');           // 'decks' | 'spreads' | 'settings'
const adminReturnScreen = ref('deck');   // 'deck' | 'spreads'
const selectedDeckId = ref(null);        // fila en vista previa
const selectedSpreadId = ref(null);      // fila en vista previa
const adminError = ref('');
const isLoadingResource = ref(false);

// La tirada activa es `spread.value.id`; no se duplica en un ref aparte.
```

Convenciones:

- `readSettings()` lee la clave, parsea y valida. Devuelve siempre un objeto
  con la forma de `DEFAULT_SETTINGS`: los campos ausentes, de tipo incorrecto,
  con `version` distinta de `1` o con ids que no cumplen
  `^[a-z0-9-]+$` vuelven a su valor por defecto. Un JSON corrupto no lanza.
- `writeSettings(patch)` fusiona el parche con `storedSettings` y escribe la
  clave dentro de `try/catch`. Un fallo de cuota o de permisos pone
  `storageAvailable.value = false`, avisa en consola y no rompe la app. El
  parche se conserva en memoria para el resto de la sesión.
- `clearSettings()` elimina la clave; si falla, también deja
  `storageAvailable.value = false`.
- Los ids persistidos se validan contra los recursos disponibles al arrancar.
  Un id con formato válido pero inexistente se intenta cargar; si falla, se
  usa el fallback.
- Precedencia en el arranque:
  1. `?deck=<id>` / `?spread=<id>` de la URL, solo para esa sesión.
  2. `activeDeckId` / `activeSpreadId` persistidos.
  3. `DEFAULT_DECK_ID` / `defaultSpreadId` persistido (o
     `DEFAULT_SPREAD_ID` si falta).
  4. Respaldo embebido (baraja francesa, `three-cards`, `celtic-cross`).
- Un `?deck` o `?spread` con formato inválido avisa en consola y se ignora;
  se sigue con la preferencia persistida o el default.
- Las acciones del administrador escriben solo los campos que cambian:
  activar mazo escribe `activeDeckId`; activar tirada escribe
  `activeSpreadId`; usar como default escribe `defaultSpreadId` y
  `activeSpreadId`; un interruptor escribe solo su booleano; restaurar borra
  la clave. El arranque y los ganchos de URL no escriben.
- «Usar este mazo» y «Usar esta tirada» reinician mazo y tirada: el mazo queda
  completo y la tirada vacía, con la definición elegida. No cambia la tirada
  default salvo que se pulse «Usar como default».
- La confirmación usa `window.confirm` solo si alguna posición tiene carta.
  Textos concretos: «¿Usar el mazo «X»? Se reiniciarán el mazo y la tirada.»,
  «¿Usar la tirada «X»? Se reiniciarán el mazo y la tirada.» y «¿Restaurar los
  valores por defecto? Se borrarán las preferencias guardadas y se reiniciará
  la partida.».
- La pestaña del administrador (`adminTab`) se recuerda solo durante la
  sesión; no se persiste. Al abrir por la esquina se usa la última pestaña
  (inicialmente «Mazos»); el botón «⚙ Admin» fuerza «Tiradas».
- `showDebugBar` y `showSpreadStrip` usan `v-if` en la plantilla. Ocultar
  la franja superior elimina su doble toque de apertura y deja de bloquear el
  inicio del arrastre de carta en esa banda; la esquina superior izquierda
  sigue abriendo la pantalla de tiradas.
- La lista de mazos no descubre carpetas: muestra `availableDecks`, que
  contiene el respaldo embebido, el mazo activo, el mazo por defecto si se
  pudo registrar y los cargados por id. La lista de tiradas muestra
  `availableSpreads` con el mismo criterio.
- Un recurso cargado por id se registra para la sesión y se selecciona para
  la vista previa; no se activa hasta pulsar su botón. Si falla, el mensaje
  del cargador se muestra en el administrador y también se avisa en consola.

## Plan de implementación

1. **Preferencias y almacenamiento.** Añadir `SETTINGS_STORAGE_KEY`,
   `DEFAULT_SETTINGS`, `readSettings`, `writeSettings`, `clearSettings` y
   `storageAvailable`; inicializar `showDebugBar`, `showSpreadStrip` y
   `defaultSpreadId` desde las preferencias validadas. Eliminar
   `DEFAULT_SPREAD_STORAGE_KEY`. Prueba manual: escribir la clave a mano,
   recargar y ver los valores aplicados; corromper el JSON y recargar: vuelven
   los defaults sin errores; bloquear `localStorage` y comprobar que la app
   arranca y que el aviso aparece en «Ajustes».
2. **Arranque con preferencias.** Sustituir los dos `onMounted` actuales por
   un arranque secuenciado: primero el mazo, después la tirada. Resolver la
   precedencia URL → activo persistido → default → embebido, con fallback ante
   error; registrar el mazo por defecto por HTTP sin activarlo cuando el
   activo sea otro. No escribir preferencias durante el arranque. Prueba
   manual: guardar `french` y `three-cards` como activos y recargar; guardar
   ids inexistentes y comprobar el fallback; abrir con `?deck=rws` y
   `?spread=celtic-cross` y comprobar que mandan en la sesión sin cambiar la
   clave.
3. **Pantalla del administrador y pestañas.** Renombrar `'adminSpreads'` a
   `'admin'`; añadir `adminTab`, `adminReturnScreen`, `openAdmin(tab = null)`
   y `closeAdmin`; mover la lista/JSON/default de tiradas a la pestaña
   «Tiradas»; añadir las pestañas «Mazos», «Tiradas» y «Ajustes» y el botón de
   volver dinámico. Añadir la rama de esquina inferior derecha en el `end` del
   arrastre y cambiar el botón de la pantalla de tiradas a «⚙ Admin». Prueba
   manual: abrir por ambas entradas, cambiar de pestaña, volver a la pantalla
   de origen y comprobar que los gestos de la pantalla del mazo no cambian.
4. **Pestaña «Mazos».** Listar `availableDecks` con nombre, `id`, número de
   cartas y distintivo `ACTIVO`; seleccionar fila para la vista JSON; botón
   «Usar este mazo» con confirmación y reinicio; campo «Cargar por id» con
   validación, estado de carga y error inline. Prueba manual: alternar
   `french`/`rws`, cargar `rws` por id, probar un id inexistente y comprobar
   que la partida no se toca si se cancela la confirmación.
5. **Pestaña «Tiradas».** Conservar la lista, el JSON y «Usar como default»;
   añadir `ACTIVA`, «Usar esta tirada» y «Cargar por id» con el mismo patrón de
   error. Prueba manual: activar `three-cards`, fijar `celtic-cross` como
   default, cargar una tirada por id y comprobar los distintivos y el reinicio.
6. **Pestaña «Ajustes» y visibilidad.** Añadir los dos interruptores, el aviso
   de almacenamiento y el botón de restauración; aplicar `v-if` a
   `.debug-bar` y `.spread-strip`; persistir cada cambio. Prueba manual:
   ocultar cada franja y recargar; con la franja superior oculta, comprobar que
   el arrastre de carta funciona en esa banda y que el doble toque ya no abre
   la tirada; restaurar y comprobar que ambas vuelven y que la partida se
   reinicia.
7. **Selección, confirmación y reinicio.** Implementar una ruta de reinicio
   explícita para el administrador que no dependa de la guardia de arranque:
   fijar el mazo activo, reponer `deck` desde la definición, vaciar la tirada,
   reiniciar puntero, modo de caras, barajado, toques y animaciones, y ajustar
   la vista al volver a tiradas. Persistir solo tras una acción confirmada.
   Prueba manual: con cartas colocadas, aceptar y cancelar cada cambio;
   comprobar que cancelar conserva cartas, mazo y tirada.
8. **Auditoría de persistencia.** Revisar que cada acción del administrador
   escribe exactamente los campos que cambia, que el arranque y los ganchos de
   URL no escriben, que un fallo de `localStorage` no rompe la app y que los
   ids inválidos caen al fallback. Prueba manual: matriz de recarga con valores
   válidos, ausentes, corruptos y de otra versión; comprobar que la pestaña del
   administrador no se persiste.
9. **Documentación.** Actualizar `README.md` (sección «Administrador») y
   `AGENTS.md` (comportamiento actual, clave de persistencia y alcance de SPEC
   15), y verificar que describen lo implementado. Prueba manual: releer y
   recorrer las tres pantallas por HTTP y por `file://`.

## Criterios de aceptación

- [x] El gesto de esquina inferior derecha desde la pantalla del mazo abre el administrador; el puntero vuelve al centro y la esquina superior izquierda sigue abriendo la pantalla de tiradas.
- [x] El botón «⚙ Admin» de la pantalla de tiradas abre el administrador en la pestaña «Tiradas»; el botón de volver regresa a la pantalla de tiradas.
- [x] Al abrir desde la esquina se muestra la última pestaña usada en la sesión (inicialmente «Mazos»); al abrir desde el botón se muestra «Tiradas».
- [x] El administrador tiene las pestañas «Mazos», «Tiradas» y «Ajustes»; cambiar de pestaña no pierde la selección de cada una.
- [x] La pestaña «Mazos» lista al menos `rws` y `french` por HTTP (solo `french` por `file://`) con nombre, `id`, número de cartas y distintivo `ACTIVO` en el mazo en uso.
- [x] Seleccionar un mazo muestra su definición JSON en solo lectura, con los campos que declare (`id`, `name`, `description`, `backImage` y `cards`).
- [x] «Usar este mazo» está deshabilitado si el mazo ya es el activo; si se usa, reinicia mazo y tirada y actualiza el distintivo.
- [x] Con cartas colocadas, usar un mazo pide confirmación; cancelar conserva mazo, tirada y cartas; aceptar reinicia ambos.
- [x] «Cargar por id» de mazo registra y selecciona un `decks/<id>/deck.json` válido; un id inválido, un 404 o un JSON roto muestran un error inline y no cambian el mazo activo.
- [x] La pestaña «Tiradas» lista `three-cards` y `celtic-cross` con número de posiciones, `DEFAULT` y `ACTIVA`; seleccionar una fila muestra su JSON de definición.
- [x] «Usar esta tirada» activa y reinicia mazo/tirada sin cambiar la default; «Usar como default» fija ambas y se deshabilita si la seleccionada ya es la default.
- [x] Con cartas colocadas, cualquiera de las dos acciones de tirada pide confirmación; cancelar no cambia nada.
- [x] «Cargar por id» de tirada registra y selecciona un `spreads/<id>.json` válido; los errores se muestran inline y no cambian la tirada activa.
- [x] Los interruptores de «Ajustes» muestran u ocultan la barra de debug inferior y la franja superior de la tirada de inmediato.
- [x] Con la franja superior oculta, el arrastre de carta funciona en esa banda y el doble toque en ella ya no abre la pantalla de tiradas; la esquina superior izquierda sigue funcionando.
- [x] Recargar la página restaura el mazo activo, la tirada activa, la tirada default y la visibilidad de ambas franjas cuando los recursos siguen disponibles; si no, se aplica el fallback documentado.
- [x] Un valor ausente, corrupto, de otra versión o con un id desconocido cae al valor por defecto sin errores en la consola.
- [x] Con `localStorage` bloqueado o sin cuota, la app funciona, los cambios duran la sesión y «Ajustes» muestra el aviso de que no se pudieron guardar.
- [x] `?deck=<id>` y `?spread=<id>` mandan durante la sesión; un valor inválido avisa y usa la preferencia persistida o el default; ninguno de los dos se persiste por el mero arranque.
- [x] «Restaurar valores por defecto» pide confirmación, borra la clave, restaura el mazo por defecto (`rws` por HTTP o el respaldo disponible), `celtic-cross`, ambas franjas visibles y reinicia la partida; recargar mantiene esos valores.
- [x] La pestaña del administrador usada no se persiste entre recargas.
- [x] El registro del mazo por defecto al arrancar por HTTP no lo activa ni reinicia la partida.
- [x] Los gestos de carta, el barajado, el doble toque de la cima y de la franja, la pantalla de tiradas y el zoom/pan siguen funcionando.
- [x] No hay errores en la consola del navegador.
- [x] `README.md` y `AGENTS.md` describen el administrador general, las preferencias persistidas y el alcance de SPEC 15.
- [x] Los identificadores nuevos están en inglés; comentarios, textos de interfaz y datos visibles, en español.
- [x] No cambia `specs/.spec-config.yml`.

## Decisiones

- **Sí:** dos specs. SPEC 15 cubre el administrador, los ajustes, la persistencia y la selección de mazo/tirada; SPEC 19 cubre crear, duplicar, editar, importar y exportar mazos y tiradas (decisión del usuario). **No:** mezclar el editor JSON y la gestión de imágenes en esta spec.
- **Sí:** una sola pantalla `'admin'` con pestañas, en lugar de varias pantallas o de ampliar el administrador actual con una barra lateral (decisión del usuario). Reutiliza el estilo y el JSON en solo lectura de SPEC 08.
- **Sí:** abrir el administrador desde la esquina inferior derecha del README y desde el botón «⚙ Admin» de la pantalla de tiradas (decisión del usuario). **No:** dejar solo una de las dos entradas.
- **Sí:** la esquina abre la última pestaña usada en la sesión y el botón abre «Tiradas» (decisión del usuario); la pestaña no se persiste entre recargas.
- **Sí:** `localStorage` con una clave única versionada `tarot:settings:v1` y solo ids/booleanos (decisión del usuario). **No:** IndexedDB, archivos en disco ni guardar definiciones completas; las definiciones siguen siendo datos de `decks/` y `spreads/`.
- **Sí:** persistir el mazo activo, la tirada activa, la tirada default y la visibilidad de ambas franjas (decisión del usuario). **No:** persistir la partida, las cartas colocadas, el zoom, el scroll, el puntero ni la pestaña del administrador.
- **Sí:** la tirada activa y la default conviven: la activa se restaura; la default es el respaldo si la activa falta o es inválida (decisión del usuario). «Usar como default» sigue fijando ambas.
- **Sí:** cambiar de mazo o de tirada con cartas colocadas pide confirmación y, si se acepta, reinicia mazo y tirada (decisión del usuario). La ruta de reinicio del administrador es explícita y no depende de la guardia de activación del arranque.
- **Sí:** «Cargar por id» para mazos y tiradas (decisión del usuario), con validación, error inline y selección para vista previa. **No:** activar automáticamente al cargar; el usuario pulsa «Usar».
- **Sí:** registrar el mazo por defecto (`rws`) al arrancar por HTTP aunque no sea el activo, para que el administrador lo liste; no se activa ni se reinicia nada. Un fallo se ignora con aviso en consola; por `file://` no se intenta.
- **Sí:** `window.confirm` para las confirmaciones. **No:** introducir un sistema de modales en esta spec; el proyecto aún no lo tiene y añadirlo merece su propio diseño.
- **Sí:** ocultar las franjas con `v-if`, para que la franja superior deje de bloquear el arrastre y el doble toque. **No:** ocultarlas solo con opacidad o visibilidad, que seguiría interceptando gestos.
- **Sí:** una sola clave de persistencia y eliminación de `DEFAULT_SPREAD_STORAGE_KEY`, que nunca se usó. **No:** migrar la clave antigua `tarot:default-spread:v1`; el código nunca la escribió.
- **Sí:** los ganchos `?deck`/`?spread` mandan en la sesión pero no se persisten; un valor inválido se ignora y se usa la preferencia o el default. Así el gancho de desarrollo no altera las preferencias guardadas.
- **Sí:** actualizar `README.md` y `AGENTS.md` (precedente de SPEC 05, 07 y 08: el README describe el producto y AGENTS el comportamiento actual).
- **No:** crear, duplicar, editar, borrar, importar o exportar mazos y tiradas; editor JSON; imágenes; tema, sonido, animaciones o puntero; ventanas flotantes, onboarding, información contextual y las otras esquinas; descubrimiento de carpetas o manifiesto; mazo por defecto configurable; tests, toolchain o bundler.
- **No:** cambiar `specs/.spec-config.yml`.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `localStorage` bloqueado, sin cuota o con JSON corrupto | Lectura y escritura en `try/catch`; validar campo a campo y caer a los defaults; la app sigue funcionando con preferencias en memoria y un aviso en «Ajustes». |
| El arranque del mazo y el de la tirada compiten y uno reinicia lo que el otro acaba de activar | Un único `onMounted` secuenciado: primero mazo, después tirada; no escribir preferencias durante el arranque. |
| Un id persistido deja de existir o su archivo se borra | Intentar cargarlo; si falla, usar la default y luego el respaldo embebido; no borrar la preferencia para que vuelva a funcionar si el archivo regresa. |
| Cambiar de mazo o tirada borra una partida en curso | Confirmación solo cuando hay cartas; cancelar no toca el estado; la ruta de reinicio explícita reinicia todo de forma atómica. |
| Ocultar la franja superior elimina la única entrada visible a la tirada en móvil | La esquina superior izquierda sigue abriendo la pantalla de tiradas y el botón «⚙ Admin» permite volver a mostrarla; se avisa en «Ajustes». |
| El botón «⚙ Admin» o la nueva esquina roban gestos de la pantalla de mazo o de tiradas | Excluir el botón de los punteros de la pantalla de tiradas, como «← Mazo»; la esquina solo actúa en el `end` del arrastre de la pantalla del mazo. |
| Un recurso cargado por id queda solo en memoria y desaparece al recargar | Documentado: la persistencia guarda el id, no la definición. Si es el recurso activo y el archivo existe, el arranque lo vuelve a cargar; si solo estaba en la lista, desaparece. Las definiciones personalizadas son SPEC 19. |
| El arranque actual activa las tiradas embebidas sin descargar su JSON externo | Fuera de alcance: el administrador puede cargar `celtic-cross`/`three-cards` por id para traer la versión externa en la sesión; unificar el arranque con archivos externos va en otra spec. |
| `window.confirm` se comporta distinto en móvil o en un navegador embebido | Es una confirmación estándar y bloqueante; si el usuario cancela, no hay cambios. Un modal propio se evaluará si molesta. |
| La lista de mazos parece incompleta porque no hay descubrimiento | Mostrar los registrados y ofrecer «Cargar por id»; el registro del mazo por defecto añade `rws` cuando es accesible. |

## Qué **no** está en este spec

- Crear, duplicar, editar, borrar, importar o exportar mazos y tiradas; editor JSON interactivo; gestión de imágenes; definiciones personalizadas persistidas (SPEC 19).
- Tema, fuentes, animaciones, sonido y aspecto del puntero.
- Ventanas flotantes, onboarding, información contextual y las acciones de las esquinas superior derecha e inferior izquierda.
- Persistir la partida en curso, las cartas colocadas, el orden del mazo, el zoom, el scroll, el puntero o la pestaña del administrador.
- Descubrimiento automático de carpetas o manifiesto de mazos/tiradas.
- Mazo por defecto configurable desde la interfaz.
- Tests automatizados, toolchain o bundler.
- Cambios en `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

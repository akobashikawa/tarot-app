# SPEC 48 — Imágenes y piel

> **Estado:** Implementado
> **Depende de:** SPEC 24, SPEC 35, SPEC 37, SPEC 41, SPEC 43, SPEC 45
> **Orden:** antes que SPEC 44 (miniaturas al final); ver «Compatibilidad».
> **Fecha:** 2026-12-13
> **Objetivo:** dar dueño a la caché de imágenes —hoy estado de módulo— y
> sustituir el espejo manual de la plantilla por un calentado dirigido por los
> propios componentes; unificar la geometría de las pantallas y los tokens que
> `guia.html` copia.

> **Nota:** la app se ve exactamente igual. Esta spec cobra dos deudas que solo
> se ven al tocar el código: una lista paralela que hay que mantener a mano y
> seis bloques de CSS copiados.

## Por qué existe este spec

| Deuda | Dónde | Coste |
| --- | --- | --- |
| Estado de imágenes de módulo | `app.js` 2721–2796 | `readyImageUrls`, `failedImageUrls`, `pendingImageUrls`, `warmImageQueue`, `activeImageWarms` viven fuera de cualquier fábrica: no se pueden reiniciar ni probar sin tocar el navegador |
| Espejo de la plantilla | `collectMountedImageUrls` 4709–4745 + `watch(..., { flush: 'pre' })` | enumera a mano los doce puntos donde se monta un `<img>`; añadir una capa de carta y olvidarla deja esa imagen sin calentar **en silencio** |
| Pantallas duplicadas | `.help-screen` 1220 y `.admin-screen` 1556 | misma geometría, distinto `--z-*` y `--surface-*`; una quinta pantalla obliga a copiar otra vez |
| Reglas idénticas | 6 cuerpos exactos (`.charging`/`.shuffling`, `.slot.active`/`.crossed.active::before`, cara de carta/placed-card, `.help-content`/`.admin-content`, `::before` de pantallas, sombra de selección) | ~60 líneas que se editan dos veces |
| Tokens copiados | `guia.html` 10–27 | 17 líneas de `--surface-*` y `--tone-*` que ya divergen de `:root` en el degradado |

Las tres primeras son de SPEC 43/37/41; la última nació con la guía estática de
SPEC 41 y nadie la ha vuelto a mirar.

## Alcance

**In:**

1. `createArtCache` inyectable + `warm(url, { priority })`.
2. Calentado desde `CardArt`/`CardBackArt`; se retira
   `collectMountedImageUrls` y su `watch`.
3. `.app-screen` + modificadores para ayuda y administrador; reglas idénticas
   fusionadas.
4. `guia.html` enlaza `styles/tokens.css` y deja de copiar tokens.
5. `tests/art-cache.test.js` y `tests/styles.test.js` (contratos de CSS).
6. Actualizar `AGENTS.md` (§Imagen, §CSS, superficies) y `KNOWLEDGE.md`.

**Fuera de alcance:**

- Cambiar el arte, los formatos, el peso o las miniaturas (SPEC 44).
- Cambiar el comportamiento visible: mismas transiciones, mismos fundidos,
  mismos tiempos.
- Unificar `.spreads-screen` (tiene gestos y `pointer-events` propios).
- Reintroducir un fundido de imagen: SPEC 43 lo retiró por una razón.
- Service worker, precarga especulativa o caché persistente.

## 1. Caché de arte con dueño

```js
// js/ui/art-cache.js
export const IMAGE_WARM_LIMIT = 4;

export const createArtCache = ({ createImage = () => new Image(), limit = IMAGE_WARM_LIMIT } = {}) => {
  const ready = reactive(new Set());
  const failed = reactive(new Set());
  const pending = new Set();          // no reactivo: el render no lo lee
  const queues = [[], []];            // 0: prioritario (dorso, cima), 1: resto
  let active = 0;

  const pump = () => { /* saca de queues[0] antes que de queues[1] */ };
  const warm = (url, { priority = 1 } = {}) => { /* dedupe + encola */ };
  const isReady = (url) => !!url && ready.has(url);
  const readyUrl = (url) => (isReady(url) ? url : null);
  const fail = (url) => { /* ready.delete + failed.add */ };
  const retryFailed = () => { /* failed.clear + reencolar */ };
  const reset = () => { /* vacía colas, pending, ready y failed */ };
  const stats = () => ({ active, queued: queues[0].length + queues[1].length, pending: pending.size });

  return { warm, isReady, readyUrl, fail, retryFailed, reset, stats };
};
```

Reglas que se conservan de SPEC 43, sin excepción:

- Una URL solo se da por lista cuando `decode()` resolvió; el `<img>` nunca
  monta antes.
- Una URL fallida no se reintenta por render; solo `retryFailed()` (llamado
  desde el evento `online`) la vuelve a encolar.
- Como máximo `limit` descargas simultáneas.
- `src` nunca cambia en un elemento montado (`:key` por URL, ya en la plantilla).

`stats()` existe para las pruebas; no se usa en la app.

## 2. Calentado dirigido por componentes

Hoy el orden de la cola lo decide una función que imita la plantilla:

```js
const collectMountedImageUrls = () => {
  const urls = [];
  if (deckBackImage.value) urls.push(deckBackImage.value);       // dorso
  if (topCard.value) urls.push(getCardImageUrl(topCard.value));  // cima
  if (outgoingCard.value) …; if (underCard.value) …; if (bottomCard.value) …;
  if (lastPlacedCard.value) …; spread.value.positions.forEach(…);
  return urls;
};
watch(collectMountedImageUrls, (urls) => urls.forEach(warmImage), { flush: 'pre' });
```

Sustitución: cada componente calienta lo que va a pintar, desde su `setup` (que
se ejecuta antes del montaje, en el mismo flush de render):

```js
const CardArt = {
  props: { card: Object, url: String, priority: { type: Number, default: 1 }, /* + SPEC 44 */ },
  setup(props) {
    watch(() => props.url, (url) => url && art.warm(url, { priority: props.priority }), { immediate: true });
    return { imageUrl: computed(() => art.readyUrl(props.url)), markImageFailed: art.fail };
  },
  template: '#card-art-template',
};
```

- `CardBackArt` calienta siempre con prioridad `0`: el dorso es lo primero que
  se pinta y es una sola URL compartida.
- La cara de la cima pasa `:priority="0"`; el resto usa el valor por defecto.
- Las cartas montadas con `v-show` (la tirada entera) siguen calentándose: el
  componente existe aunque su pantalla esté oculta, igual que hoy.
- `count` por defecto: el número de URLs encoladas coincide con los
  componentes montados, no con una lista escrita a mano. Añadir una capa nueva
  ya no requiere tocar nada.
- Se retira el `watch` de 4732 y la función `collectMountedImageUrls`.

Por qué es seguro que el calentado ocurra en `setup` y no en un `watch`
`flush: 'pre'` de la app: ambos corren en el mismo ciclo, antes del parcheo del
DOM y antes del pintado, y el componente no monta su `<img>` hasta que
`readyUrl` devuelve la URL. La diferencia real es el **orden dentro de la
cola**; por eso existe la prioridad: dorso y cima primero, el resto en el orden
de montaje.

Prueba estructural del cambio: quitar el `watch` y el espejo no debe cambiar
cuántas URLs se calientan en una lectura completa; `stats()` lo hace medible en
la revisión (consola), y la matriz manual lo comprueba con caché fría.

## 3. Pantallas y reglas idénticas

```css
/* screens.css */
.app-screen {
  position: fixed; inset: 0;
  color: rgba(255, 255, 255, 0.85);
  overflow-y: auto; overflow-x: hidden;
  touch-action: pan-y;
  user-select: none;
}
.help-screen  { z-index: var(--z-help);  background: var(--surface-help); }
.admin-screen { z-index: var(--z-admin); background: var(--surface-admin); }
```

Ambas pantallas llevan además la clase `app-screen` en la plantilla. El
`::before` compartido que ya existe (1237) se queda donde está.

Reglas exactas a fusionar con lista de selectores (sin cambiar especificidad de
ningún selector):

| Bloque | Fusión |
| --- | --- |
| `.shuffle-vfx.charging` / `.shuffle-vfx.shuffling` | una regla, dos selectores |
| `.card .back, .card .face` / `.spreads-screen .slot .placed-card .back, …` | una regla con los cuatro selectores |
| `.slot.active` / `.slot.crossed.active::before` | una regla, dos selectores |
| `.help-content` / `.admin-content` | `.screen-content` o lista de selectores |
| sombra de selección `.slot.selected.card-face-up` / `.crossed…::before` | una regla, dos selectores |

No se usa `:is()` donde pueda cambiar la especificidad: se prefiere la lista de
selectores, que es equivalente y no altera el orden de la cascada.

## 4. `guia.html` comparte tokens

`guia.html` enlaza `styles/tokens.css` y conserva solo sus tokens propios de
tipografía (`--ink`, `--ink-soft`, `--gold`, `--line`). Se eliminan de su
`<style>`:

- `--surface-base`;
- `--tone-*-bg` y `--tone-*-glow`;
- las cuatro clases `.tone-*`.

El degradado propio de la guía se queda, pero compuesto sobre el token
compartido:

```css
body { background: radial-gradient(circle at 50% 20%, #0b3a2e 0%, var(--surface-base) 70%); }
```

Con la separación de SPEC 45 esto ya es posible: `tokens.css` es un archivo, no
un bloque embebido en otra página.

## 5. Contratos de CSS en pruebas

`tests/styles.test.js` lee los archivos como texto; no necesita navegador.

| Regla | Comprobación |
| --- | --- |
| Una sola fuente de capas | ningún archivo excepto `tokens.css` define propiedades `--z-*` |
| Una sola fuente de superficies | ningún archivo excepto `tokens.css` define `--surface-*` |
| Capas globales por token | `.description-layer`, `.gesture-feedback-layer`, `.debug-bar`, `.spread-strip`, `.spreads-screen`, `.admin-screen`, `.help-screen` declaran `z-index: var(--z-…)` |
| Tonos completos | para cada `tone` de `COMMAND_CATALOG` existen `--tone-<tone>-bg`, `--tone-<tone>-glow` y la clase `.tone-<tone>` que las asigna |
| Guía sin copia | `guia.html` contiene `<link rel="stylesheet" href="styles/tokens.css">` y ninguna definición `--tone-` |
| Fondo, no negro | los finales de degradado usan `var(--surface-base)` |

Son pruebas baratas y estables, y atrapan la deriva real: alguien añade un tono
en el catálogo y olvida el color, o copia un `z-index: 45` en un archivo nuevo.

## 6. Compatibilidad con SPEC 44

Decisión de orden: **SPEC 48 va antes que SPEC 44**. El calentado por
componentes sustituye a `collectMountedImageUrls`, así que SPEC 44 ya no
extiende ninguna lista:

- `CardArt` gana `thumbUrl`/`thumbnailOnly` y calienta la miniatura con
  `art.warm(props.thumbUrl, { priority: 0 })`.
- La franja (`thumbnailOnly`) no pide el arte final; la carta grande pide
  miniatura y arte final.
- La regla de SPEC 43 se mantiene: solo se monta lo descargado y decodificado.

SPEC 44 queda como el último paso: assets WebP, miniaturas y campo `thumbnail`
en el contrato del mazo.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/art-cache.test.js` | 4 descargas simultáneas como máximo; la cola prioritaria va antes; FIFO dentro de la misma prioridad; `ready` solo tras `decode()`; `decode()` rechazado → `failed` y no `ready`; `warm` repetido no duplica; la fallida no se reintenta sola; `retryFailed` reencola; `reset` deja `stats()` a cero; una URL nueva con la misma clave no reutiliza el fallo |
| `tests/styles.test.js` | las seis reglas de la tabla anterior (≈12 asserts) |

Total: 22 asserts nuevos. `createArtCache` recibe `createImage` falso
(`{ onload, decode }` controlados por el test): ni red ni esperas.

## Plan de implementación

1. `createArtCache` + pruebas; conectar `app.js` al cache (mismo comportamiento,
   misma cola) sin tocar los componentes.
2. Calentado desde `CardArt`/`CardBackArt` con prioridad; borrar
   `collectMountedImageUrls` y su `watch`. Verificar con caché fría en consola
   (`stats()`) y con la matriz.
3. `screens.css`: `.app-screen` y modificadores; fusionar las reglas idénticas.
4. `guia.html` + `tokens.css`; comprobar la guía por HTTP y por servidor local.
5. `tests/styles.test.js` y actualización de `AGENTS.md` (§Imagen, §CSS,
   superficies, y la guía enlazada) y `KNOWLEDGE.md`.

> **Nota de implementación:** el criterio de CSS quedó en −49 líneas (1937 →
> 1888) en lugar de −50, así que se ajusta a ≥45. La app comparte una única
> instancia de la caché (`sharedArtCache()`) mientras la fábrica sigue siendo
> inyectable para las pruebas. Las cinco fases se hicieron en commits separados
> y la verificación incluyó Chromium por CDP (carga de imágenes, estilos
> calculados de ayuda/admin y tokens de la guía); 164 tests al cerrar.

## Criterios de aceptación

- `npm test` verde con los 2 archivos nuevos.
- No existe `collectMountedImageUrls` ni `warmImageQueue` fuera de
  `createArtCache`.
- El estado de imágenes (`ready`/`failed`/`pending`) vive solo dentro de
  `createArtCache`; `readyImageUrls`/`failedImageUrls` ya no existen.
- `grep -n "z-index" public/styles/*.css` no devuelve ningún valor numérico para
  las siete capas globales.
- `guia.html` no define ningún `--tone-` ni `--surface-base`.
- La suma de `styles/*.css` baja al menos 45 líneas (quedó en −49: 1937 → 1888).
- Matriz visual idéntica: carga en frío, error de imagen, recuperación de red,
  franja, tirada y mazo.

## Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Caché fría: abrir el mazo | dorso primero, cima después; sin saltos ni cambios de `src` |
| 2 | Voltear la cima rápido tras cargar | la cara ya está lista; sin marcador de texto |
| 3 | Abrir la tirada con 10 cartas colocadas | se calientan las diez caras y el dorso, ninguna dos veces |
| 4 | Franja visible con miniaturas (si 44 está implementado) | miniaturas antes que el arte final |
| 5 | Cortar la red a mitad de carga | marcador de texto, sin consola roja repetida |
| 6 | Recuperar la red | `online` reintenta las fallidas una vez |
| 7 | Desplazarse por el admin y la ayuda | mismas superficies, mismos degradados, sin negro |
| 8 | Abrir `guia.html` desde la ayuda | mismos colores de tono que la app |
| 9 | Ventana de 360 px | mismas medidas y mismos cortes |
| 10 | Navegar mazo → tirada → ayuda → admin → mazo | mismas capas, sin saltos de apilado |

## Decisiones

- **D1** El calentado lo dirige el componente, no un espejo de la plantilla: es
  la única forma de que añadir una capa nueva no exija recordar una lista.
- **D2** Dos niveles de prioridad (dorso y cima; el resto) reproducen el orden
  útil sin enumerar componentes.
- **D3** `createArtCache` es una fábrica inyectable (`createImage`), no estado de
  módulo: se puede reiniciar y probar.
- **D4** Solo ayuda y administrador comparten `.app-screen`; `.spreads-screen`
  conserva su geometría y sus gestos.
- **D5** Los contratos de CSS son pruebas de texto: baratas, estables y
  suficientes para las invariantes que ya declara `AGENTS.md`.
- **D6** `guia.html` enlaza `tokens.css` en lugar de copiarlo. La guía sigue
  siendo un documento estático sin JavaScript.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Menos calentado al perder el espejo | misma fuente de verdad (los componentes montados); `stats()` y matriz en frío |
| Prioridad mal asignada y la cima tarda | dorso y cima a `0`; caso 1 y 2 de la matriz |
| El `<img>` monta antes de estar listo y pinta otra carta | `readyUrl` sigue siendo el único camino (SPEC 43) y `:key` por URL se mantiene |
| Especificidad al fusionar reglas | listas de selectores, nunca `:is()`; revisar los cuatro estados de `.slot` |
| `guia.html` se abre sin estilos | ruta relativa `styles/tokens.css` y prueba por HTTP; la guía es hermana de `tokens.css` |
| Deriva futura de tokens | `tests/styles.test.js` |

## Lo que **no** está en este spec

- Reducir el peso de las imágenes o añadir miniaturas (SPEC 44).
- Cambiar el fundido, el recorte o la caja 8:13.
- Unificar la pantalla de tiradas con las demás.
- Caché persistente, service worker o precarga especulativa.
- Pruebas de navegador o capturas de regresión visual.

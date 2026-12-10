# SPEC 43 — Carga consistente de las imágenes de carta

> **Estado:** Implementado
> **Depende de:** SPEC 12, SPEC 14, SPEC 17, SPEC 26, SPEC 37, SPEC 40
> **Fecha:** 2026-12-10
> **Objetivo:** Garantizar que una carta nunca muestre el arte de otra mientras
> su imagen carga: el bloque de símbolo + nombre pasa a ser el marcador de
> carga, cada `<img>` nace con un `src` ya decodificado y el calentado se limita
> a lo que la interfaz tiene montado.

> **Nota:** sustituye el `hideFailedImage` imperativo de SPEC 12 por un estado
> de imagen por URL. El peso real de los archivos (137 MB en `rws`) se atiende
> en SPEC 44; este spec arregla la consistencia, no los bytes.

## Por qué existe este spec

Hoy cada cara se pinta así (doce sitios iguales en la plantilla):

```html
<div class="face">
  <div class="face-text">… símbolo + nombre …</div>
  <img v-if="getCardImageUrl(card)" :src="getCardImageUrl(card)" class="card-image" … />
</div>
```

Cuando cambia la cima del mazo, la carta colocada o la miniatura de la franja,
Vue **reutiliza el `<img>`**: el `v-if` sigue siendo verdadero (ambas cartas
declaran `image`) y solo se parchea el atributo `src`. Los motores no se ponen
de acuerdo en qué hacer con el bitmap anterior: Chromium tiende a mantenerlo
pintado hasta que la nueva imagen se decodifica y otros motores lo vacían. De
ahí el «puede aparecer»: durante la carga se ve, según el navegador y el estado
de caché, la carta anterior o un hueco.

El fallo es frecuente y no exótico. `decks/rws/img/` son 78 PNG de 720×1234 RGBA
(137 MB; mediana 1,8 MB y máximos de 2,1 MB) más un dorso de 1,15 MB. Una carta
que se pinta a ~200 px CSS descarga 720 px de ancho: más de tres veces por lado
y del orden de diez veces el área que ocupa, y en móvil con caché fría la ventana
de carga dura segundos. Durante esa ventana el `<img>` reutilizado miente.

La corrección no necesita arte nuevo: la cara ya contiene el bloque
`face-text` (símbolo + nombre) que SPEC 12 puso como respaldo. Lo que cambia es
su papel: deja de ser el plan B para un archivo ausente y pasa a ser el
**marcador de carga** de todas las cartas. Si además el `<img>` solo existe
cuando su URL ya está descargada y decodificada, y nunca cambia de `src` durante
su vida, el bitmap de otra carta es estructuralmente imposible.

## Alcance

**In:**

- Estado de imagen por URL, en memoria y a nivel de módulo:
  `readyImageUrls` (descargada y decodificada) y `failedImageUrls` (error en la
  sesión). Sustituyen al `hideFailedImage` imperativo.
- Regla de render: el `<img>` de una carta se monta **solo** si su URL está en
  `readyImageUrls`, y con `:key="url"` para que jamás se parchee un `src` sobre
  un elemento vivo. Mientras tanto se ve el bloque de símbolo + nombre; en el
  dorso, el degradado neutro de SPEC 37.
- Calentado (`warmImage`) como única vía de descarga: se piden exactamente las
  URLs que la plantilla monta, con una cola de 4 descargas simultáneas y el
  dorso y la cima del mazo primero.
- `collectMountedImageUrls()`: función pura que enumera las URLs montadas
  (cima o carta saliente, siguiente, carta del fondo, última devuelta, dorso y
  cartas boca arriba de la tirada). Un `watch` la recalcula y llama a
  `warmImage`.
- Un `watch` con `immediate: true` y `flush: 'pre'` que pide el calentado en el
  mismo commit en que cambia el estado, antes de pintar.
- Dos componentes inline, con raíz múltiple, registrados en la app: `CardArt`
  (bloque de texto + imagen de cara) y `CardBackArt` (imagen de dorso). Los
  doce `<img>` repetidos desaparecen.
- Reintento al recuperar la red: `online` limpia `failedImageUrls` y recalienta
  lo montado.
- Actualizar `AGENTS.md`, `KNOWLEDGE.md` (§11) y la nota de SPEC 12.
- Matriz manual de pruebas.

**Fuera de alcance:**

- Miniaturas, reencodificación, redimensionado o cualquier cambio de los
  archivos de imagen y del contrato del mazo; eso es SPEC 44.
- Precarga especulativa del mazo, de la siguiente carta o de las posiciones
  futuras: el calentado coincide con lo montado.
- Esqueletos animados, brillos o barras de progreso; el marcador es el texto de
  la cara.
- `loading="lazy"`, `srcset`, `<picture>`, AVIF/WebP o service worker.
- Cabeceras HTTP de caché, versionado de URLs o invalidación manual.
- Cambiar `object-fit`, `imageFit`, la caja 8:13 o el aspecto de la cara.
- Persistir el estado de las imágenes o añadir claves a `tarot:settings:v1`.
- Cambiar descripciones, copia Markdown, orientación, gestos, teclado o el
  comportamiento de SPEC 26/40.
- Tests automatizados (el repo no tiene toolchain; matriz manual abajo).

## Modelo de datos

Estado en memoria, con clave por URL. El bitmap pertenece al archivo, no al
elemento que lo muestra:

```js
// Módulo: no depende del mazo activo ni del estado de juego.
const readyImageUrls = reactive(new Set());  // descargada y decodificada
const failedImageUrls = reactive(new Set()); // error en esta sesión
const pendingImageUrls = new Set();          // no reactivo: el render no lo lee

const isImageReady = (url) => !!url && readyImageUrls.has(url);
const readyImageUrl = (url) => (isImageReady(url) ? url : null);

const markImageReady = (url) => { failedImageUrls.delete(url); readyImageUrls.add(url); };
const markImageFailed = (url) => { readyImageUrls.delete(url); failedImageUrls.add(url); };
```

Cola de calentado, acotada y priorizada por orden de petición:

```js
const IMAGE_WARM_LIMIT = 4;            // descargas simultáneas
const warmQueue = [];                  // FIFO; la cima se encola primero
let activeWarms = 0;

const warmImage = (url) => {
  if (!url || readyImageUrls.has(url) || failedImageUrls.has(url) || pendingImageUrls.has(url)) return;
  pendingImageUrls.add(url);
  warmQueue.push(url);
  pumpWarmQueue();
};

// Cada carga: new Image() + decode() y, solo entonces, `markImageReady(url)`.
// Si falla: `markImageFailed(url)` y el marcador se queda (sin icono roto).
```

Paridad entre lo montado y lo calentado:

```js
const collectMountedImageUrls = () => {
  const urls = [];
  const shownTop = isExiting.value ? outgoingCard.value : topCard.value;
  // Orden = prioridad de la cola: el dorso se pinta primero y la cima se
  // voltea antes que el resto.
  [deckBackImage.value,
   getCardImageUrl(shownTop),
   getCardImageUrl(underCard.value),
   getCardImageUrl(bottomCard.value),
   getCardImageUrl(lastPlacedCard.value)].forEach((url) => url && urls.push(url));
  // La tirada está montada con `v-show` también en el mazo: sus caras boca
  // arriba cuentan como montadas; las boca abajo usan el dorso ya incluido.
  spread.value.positions.forEach((position) => {
    if (!position.card?.faceUp) return;
    const url = getCardImageUrl(position.card);
    if (url) urls.push(url);
  });
  return [...new Set(urls)];
};

watch(collectMountedImageUrls, (urls) => urls.forEach(warmImage), { immediate: true, flush: 'pre' });
```

Componentes inline (la app monta con el build global de Vue, que ya incluye el
compilador de plantillas). Con raíz múltiple no añaden ninguna caja al DOM, así
que `.card .face .face-text`, `.fit-contain .card-image` y
`.mini-card:not(.face-up) > .card-image` siguen casando igual:

```html
<script type="text/x-template" id="card-art-template">
  <div class="face-text">
    <span v-if="card && card.symbol" class="card-symbol">{{ card.symbol }}</span>
    <span v-if="card" class="card-name">{{ card.name }}</span>
  </div>
  <img
    v-if="imageUrl"
    :key="imageUrl"
    :src="imageUrl"
    class="card-image"
    alt=""
    decoding="async"
    @error="markImageFailed(url)" />
</script>

<script type="text/x-template" id="card-back-art-template">
  <img v-if="imageUrl" :key="imageUrl" :src="imageUrl" class="card-image" alt="" @error="markImageFailed(url)" />
</script>
```

```js
const CardArt = {
  name: 'CardArt',
  props: { card: { type: Object, default: null }, url: { type: String, default: null } },
  setup(props) { return { imageUrl: computed(() => readyImageUrl(props.url)), markImageFailed }; },
  template: '#card-art-template',
};

const CardBackArt = {
  name: 'CardBackArt',
  props: { url: { type: String, default: null } },
  setup(props) { return { imageUrl: computed(() => readyImageUrl(props.url)), markImageFailed }; },
  template: '#card-back-art-template',
};

createApp({ components: { CardArt, CardBackArt }, setup() { /* … */ } });
```

Correspondencia de los doce puntos actuales:

| Superficie (plantilla actual) | Sustituye por |
| --- | --- |
| `.next-card > .back` | `<card-back-art :url="deckBackImage" />` |
| `.next-card > .face` | `<card-art :card="underCard" :url="getCardImageUrl(underCard)" />` |
| `.card > .back` | `<card-back-art :url="deckBackImage" />` |
| `.card > .face` | `<card-art :card="isExiting ? outgoingCard : topCard" :url="…" />` |
| `.card-window .preview-card > .back` | `<card-back-art :url="deckBackImage" />` |
| `.card-window .preview-card > .face` | `<card-art :card="bottomCard" :url="…" />` |
| preview de devolución `.back` | `<card-back-art :url="deckBackImage" />` |
| preview de devolución `.face` | `<card-art :card="lastPlacedCard" :url="…" />` |
| `.mini-card` boca arriba | `<card-art :card="position.card" :url="…" />` |
| `.mini-card` boca abajo | `<card-back-art :url="deckBackImage" />` |
| `.placed-card > .back` | `<card-back-art :url="deckBackImage" />` |
| `.placed-card > .face` | `<card-art :card="position.card" :url="…" />` |

La mini-carta conserva su `v-if`/`v-else` sobre el componente: la cara solo
existe si la carta está boca arriba, como hoy.

Invariantes:

- **Un `src` por elemento.** Un `<img>` nace con una URL que ya está en
  `readyImageUrls` y muere con ella; el cambio de carta cambia la `key` y monta
  otro elemento. No existe transición en la que el elemento contenga el bitmap
  de una carta distinta.
- **El texto no depende de la imagen.** `face-text` se renderiza siempre, con o
  sin carta, cargando o fallando. Es el marcador de carga y el respaldo a la vez.
- **Paridad de calentado.** `collectMountedImageUrls` enumera lo que la
  plantilla monta, incluido lo montado pero oculto: `underCard` (siempre dentro
  de `.next-card`), las cartas de vista previa de SPEC 26 y la tirada (`v-show`).
  Calentar de más es desperdicio; calentar de menos deja el texto a la vista.
- **Calentar es cargar.** No hay prefetch: si una URL no está montada, no se
  pide. La cola no adelanta cartas que el usuario aún no puede ver.
- **Sesión, no persistencia.** `failedImageUrls` vive en memoria y se vacía al
  volver la red o al recargar. No escribe en `localStorage`.

## Comportamiento

### Render de la cara

| Estado | Cara visible | Dorso visible |
| --- | --- | --- |
| URL en `readyImageUrls` | arte, cubriendo el texto | arte del dorso |
| URL descargando | símbolo + nombre | degradado neutro |
| URL fallida | símbolo + nombre | degradado neutro |
| Carta sin `image` | símbolo + nombre | degradado neutro |

- El `<img>` es decorativo (`alt=""`, `pointer-events: none`): el nombre
  accesible sigue en `.face-text` y las descripciones y la copia Markdown no
  cambian.
- La caja 8:13, `object-fit` y el ajuste `imageFit` del mazo no cambian; el arte
  aparece sin animación.

### Calentado

- Al arrancar, el `watch` pide el dorso y las caras montadas del mazo (cima,
  siguiente y carta del fondo) en ese orden. La última devuelta se suma cuando
  existe, al colocar la primera carta.
- Al entrar en la tirada, las caras boca arriba de las posiciones se encolan
  detrás del mazo. Las boca abajo no piden cara: muestran el dorso compartido.
- Al colocar, devolver, girar el mazo o cambiar de mazo, el `watch` recalcula y
  llama a `warmImage`, que descarta lo ya listo, lo ya pedido y lo fallido: las
  URLs no se piden dos veces.
- Concurrencia máxima de 4; el resto espera en la cola FIFO. El orden de la
  lista es la prioridad: la cima del mazo nunca espera detrás de la tirada.
- El calentado usa `new Image()` (no `fetch`), así que funciona igual por HTTP y
  por `file://`. `decode()` evita que el primer pintado del `<img>` pague la
  decodificación; si `decode()` rechaza pero `naturalWidth > 0`, se marca lista
  igualmente.

### Errores y red

- Un 404 o un corte de red deja la URL en `failedImageUrls`: no se reintenta en
  cada render, no se pide dos veces y no se muestra icono de imagen rota.
- `window.addEventListener('online')` vacía `failedImageUrls` y recalienta lo
  montado: un corte momentáneo no condena la carta hasta recargar.
- Cambiar de mazo cambia el prefijo de las URLs (`decks/<id>/img/`), así que las
  nuevas se piden y las viejas nunca se muestran por error. `readyImageUrls`
  conserva las antiguas (son claves de texto, no bitmaps) para que volver a un
  mazo ya leído sea instantáneo.

### Sin fundido

- `.card-image` no lleva animación. Se probó un fundido de 120 ms y se retiró:
  el elemento se monta de nuevo en cada cambio de carta (`key` por URL), así que
  la animación se repite siempre y, como el arte ya está decodificado, solo
  produce un destello sobre el texto en cada paso.
- La garantía de corrección es el montaje condicionado y la `key`. La
  transición entre el marcador de texto y el arte es un corte directo; el fondo
  de la cara no cambia y la carta suele estar en movimiento, así que no se
  percibe un salto.

### Accesibilidad

- Nada nuevo enfocable ni anunciado: el `<img>` sigue siendo decorativo y el
  `role="status"` de las descripciones no cambia.
- Las cartas boca abajo no anuncian el arte ni el nombre antes de tiempo: el
  `face-text` está en el DOM pero oculto por la cara del dorso, como hoy.
- No hay animación de imagen, así que no hace falta una regla de movimiento
  reducido para ella.

## Plan de implementación

1. **Estado y calentado.** Añadir `readyImageUrls`, `failedImageUrls`,
   `pendingImageUrls`, la cola y `warmImage` a nivel de módulo;
   `collectMountedImageUrls` y su `watch` dentro del `setup`. Quitar
   `hideFailedImage`. Prueba manual: con la pestaña Red abierta, el arranque
   pide el dorso y las tres caras del mazo (cima, siguiente y fondo), en ese
   orden, y nada más.
2. **Componentes y plantilla.** Añadir las dos islas `x-template`, definir
   `CardArt`/`CardBackArt`, registrarlos y sustituir los doce `<img>` por seis
   `card-art` y seis `card-back-art`. Prueba manual: la app se ve igual con
   caché caliente; el DOM no gana ninguna caja intermedia y los selectores
   `>` de la mini-carta siguen aplicando.
3. **Reintento con `online`.** El `listener` que vacía `failedImageUrls` y
   recalienta lo montado. Prueba manual: tras recuperar la red, una carta
   fallida vuelve a pedirse sin recargar; al pasar cartas no hay destello.
4. **Documentación.** Nota en SPEC 12 (el bloque de texto pasa de respaldo a
   marcador de carga y `hideFailedImage` desaparece), `AGENTS.md` (§ carga de
   mazos, descripciones) y `KNOWLEDGE.md` §11. Prueba manual: ninguna
   documentación describe `@error` ocultando la imagen.
5. **Matriz completa.** Recorrer la tabla de pruebas en HTTP y en `file://`, con
   caché fría (DevTools sin caché) y con la red limitada a «Slow 4G».

## Criterios de aceptación

- [x] Cambiar la cima del mazo nunca muestra el arte de la carta anterior, ni
      con caché fría ni con la red limitada.
- [x] Ningún `<img class="card-image">` cambia de `src` mientras está montado:
      cada URL monta y desmonta su propio elemento.
- [x] Mientras una carta carga se ve su símbolo y su nombre; el dorso muestra el
      degradado neutro.
- [x] Un archivo ausente deja el texto, no muestra icono de imagen rota y no se
      reintenta en cada render.
- [x] Tras recuperar la red, las imágenes fallidas se vuelven a pedir sin
      recargar.
- [x] El calentado pide solo URLs montadas: la pestaña Red no muestra peticiones
      de cartas que la interfaz no tiene en el DOM.
- [x] La cola respeta el orden de prioridad y no pasa de 4 descargas simultáneas.
- [x] La siguiente carta, la del fondo, la última devuelta y la tirada boca
      arriba ya están listas cuando se muestran (sin destello de texto al
      navegar entre cartas ya vistas).
- [x] Los doce `<img>` se han sustituido por seis `card-art` y seis
      `card-back-art`, y `hideFailedImage` no existe.
- [x] El DOM renderizado no gana ninguna caja intermedia y
      `.fit-contain .card-image`, `.mini-card:not(.face-up) > .card-image` y
      `.card .face .face-text` siguen aplicando.
- [x] El arte aparece sin animación: pasar cartas no produce destello.
- [x] La copia Markdown, las descripciones, sus variantes y la orientación
      manual (SPEC 40) no cambian.
- [x] `tarot:settings:v1` sigue siendo la única clave y no gana campos.
- [x] La app arranca y funciona por HTTP y por `file://`, sin errores en consola.
- [x] `AGENTS.md`, `KNOWLEDGE.md` §11 y la nota de SPEC 12 describen el nuevo
      modelo.

## Pruebas manuales

| Caso | Resultado esperado |
| --- | --- |
| Caché fría, arranque | Dorso y cima: texto un instante y después el arte; nunca un arte ajeno |
| Avanzar el mazo con `←`/`→` repetidamente | Cada carta muestra su propio arte o su texto, sin destello |
| Parar y pasar una carta ya calentada | El arte cambia de golpe, sin fundido ni parpadeo |
| Red limitada a «Slow 4G» | El marcador de texto se mantiene hasta que el arte está listo |
| Girar la cima mientras carga | Se ve el texto de la carta correcta al girar; el arte aparece al estar lista |
| Arrastrar a la derecha (vista previa de SPEC 26) | La carta del fondo aparece con su arte o su texto, nunca con otro |
| Soltar ese arrastre | La entrada continúa desde el mismo punto y el arte no cambia de carta |
| Arrastrar hacia abajo (devolución de SPEC 26) | La última carta colocada muestra su arte ya calentado |
| Colocar una carta boca arriba en la tirada | El hueco muestra su texto y después su arte; la franja hace lo mismo |
| Colocar cartas boca arriba en la tirada | Cada cara se pide al colocarse, detrás de las URLs del mazo |
| Renombrar un PNG del mazo | Esa carta queda con texto, sin icono roto y sin peticiones repetidas |
| Desconectar y reconectar la red | Las fallidas se vuelven a pedir y aparecen sin recargar |
| Cambiar de mazo y volver | El mazo anterior muestra su arte al instante; no se piden de nuevo |
| Leer con lector de pantalla | El `<img>` se ignora; el nombre sigue viniendo del texto |
| Copiar la lectura con cartas cargando | El Markdown no cambia y no depende del arte |
| Recargar tras navegar | Sin claves nuevas en `localStorage` |

## Decisiones

- **Sí:** montar el `<img>` solo con la URL ya decodificada y con `key` por URL.
  Es la única forma de que el bitmap de otra carta sea imposible, no improbable.
- **Sí:** el bloque de símbolo + nombre como marcador de carga, en lugar de
  esqueletos o barras: ya existe, ya es la cara de los mazos sin arte y no
  necesita CSS nuevo.
- **Sí:** calentar exactamente lo montado (incluido lo montado pero oculto):
  evita el destello de texto al navegar sin pedir nada que el usuario no vaya a
  ver en el acto.
- **Sí:** cola FIFO de 4 con el dorso y la cima primero: sin ella, la tirada de
  10 cartas retrasa la carta que el usuario está mirando.
- **Sí:** dos componentes inline con raíz múltiple: los doce sitios repiten la
  misma lógica y la clase `.card-image` aparece en todos; con componentes, la
  regla se escribe una vez y SPEC 44 añade la miniatura en un solo lugar.
- **No:** fundido de entrada: probado y descartado. El `<img>` se monta de nuevo
  en cada cambio de carta, así que la animación se repite y produce un destello
  sobre el texto en cada paso.
- **Sí:** reintento con `online`: la queja original es de red móvil; condenar una
  carta hasta recargar sería peor que el fallo.
- **No:** precargar el mazo entero (78 × 1,8 MB): 137 MB por sesión, y SPEC 44
  es el sitio para arreglar el peso.
- **No:** `loading="lazy"`: el calentado ya decide qué se pide y cuándo.
- **No:** persistir el estado de las imágenes: es caché del navegador, no
  preferencia.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La tirada de 10 cartas satura la conexión y retrasa la cima | Cola de 4 con el dorso y la cima primero; SPEC 44 reduce cada archivo ~20× |
| Un fallo de red transitorio deja la carta en texto | Vaciar `failedImageUrls` en `online` y recalentar |
| `reactive(new Set())` no rastrea `.has()` en algún motor | Verificación manual del caso básico; si falla, sustituir los dos `Set` por un objeto reactivo indexado por URL |
| Un componente con raíz múltiple rompe selectores `>` o la herencia de atributos | No se le pasan clases ni atributos que no sean props; el paso 2 comprueba los tres selectores afectados |
| El build global de Vue se cambia por el runtime-only y las plantillas `x-template` dejan de compilar | Nota en `AGENTS.md`: la app depende del compilador incluido en `vue.global.js` |
| La paridad montado/calentado se desincroniza al añadir una carta nueva a la plantilla | La regla es única (`collectMountedImageUrls`); SPEC 44 la extiende con miniaturas |
| El calentado se percibe como «peticiones de más» al revisar la Red | Cada URL pedida está montada aunque esté oculta; se documenta en `KNOWLEDGE.md` |

## Lo que **no** está en este spec

- Miniaturas, reencodificación ni cambio del contrato del mazo (SPEC 44).
- Precarga especulativa, service worker, caché propia o cabeceras HTTP.
- Esqueletos animados, indicadores de progreso o mensajes de error visibles.
- Cambios en el tamaño, el formato o el aspecto de los archivos de imagen.
- Persistencia del estado de las imágenes.
- Cambios en gestos, teclado, descripciones, copia, orientación o barajado.
- Tests automatizados: la verificación es la matriz manual de arriba.

Cada uno de esos puntos, si llega, va en su propio spec.

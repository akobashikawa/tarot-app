# SPEC 29 — Cartas invertidas

> **Estado:** Implementado
> **Depende de:** SPEC 02, SPEC 04, SPEC 05, SPEC 06, SPEC 07, SPEC 14, SPEC 17, SPEC 22, SPEC 26, SPEC 27, SPEC 28
> **Fecha:** 2026-12-06
> **Objetivo:** Soportar cartas invertidas de forma opt-in, con la orientación como estado de cada carta y el barajado como único punto de re-orientación del mazo, sin alterar las lecturas ya formadas.

## Por qué existe este spec

Hoy una carta solo tiene dos estados visuales: dorso y cara (`faceUp`), y
«invertida» es únicamente una variante de texto (`description-inverted`) que el
usuario recorre con las flechas de la zona de descripción. No existe una carta
que se vea boca arriba y del revés, y el mazo no puede repartir orientaciones.

Este spec añade un segundo eje independiente, `reversed`, por carta. La función
es opcional y está apagada de fábrica: todas las cartas están al derecho hasta
que el usuario activa «Barajar puede invertir» en el administrador. La opción no
transforma en vivo lo que ya hay: solo define la orientación de las cartas
ocultas que quedan en el mazo en el siguiente barajado. Las cartas colocadas en la
tirada son copias y conservan la orientación con la que salieron del mazo; cambiar
la opción o barajar no las toca.

El modelo sigue la decisión de SPEC 26: una sola fuente de verdad por carta,
estado derivado y operaciones síncronas. No introduce un modo global ni un
segundo `faceUp`.

## Alcance

**In:**

- Añadir `reversed` a cada carta en tiempo de ejecución, junto a `faceUp` y
  `deckIndex`. El contrato JSON del mazo no cambia.
- Construir el mazo con `reversed: false` en `buildDeck`.
- Añadir la preferencia booleana `reversedCards` (por defecto `false`) a
  `tarot:settings:v1`, con validación, control en «Ajustes» y restauración.
- Re-orientar el mazo restante al soltar el barajado: con la opción apagada,
  todas las cartas que quedan en el mazo pasan a `reversed: false`; con la
  opción activada, cada una se resuelve al azar (50 %). La tirada no se toca.
- Derivar `orientationOf(card)` como `'back' | 'upright' | 'reversed'` y
  `isReversed(card)` como comprobación booleana.
- Renderizar la cara invertida sin efecto espejo, también en posiciones
  cruzadas (rotación de posición 90° + 180°).
- Hacer que la zona de descripción de la carta arranque en la variante
  `description-inverted` («Invertida») cuando la carta está invertida, sin
  quitar el ciclo de variantes.
- Marcar la orientación en la copia Markdown y añadir la lectura al derecho
  como referencia `[Al derecho: …]`.
- Considerar `reversed` como estado que se pierde al restablecer.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Persistir el orden, las orientaciones, el historial de colocaciones o la
  partida en curso.
- Invertir cartas manualmente una a una (gesto, atajo o botón por carta).
- Añadir un modo «Siempre» o exponer la probabilidad en la interfaz.
- Añadir `reversed` al contrato JSON del mazo o a `validateDeck`.
- Cambiar las imágenes de las cartas en disco; la inversión es solo de render.
- Cambiar el mapa de gestos, el barajado, el zoom/pan o el doble toque.
- Cambiar el orden LIFO, el historial de colocaciones o el restablecimiento.
- Cambiar las descripciones, sus claves o el ciclo de variantes de SPEC 22.
- Añadir eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Carta del mazo en tiempo de ejecución: la orientación vive en la carta
const card = {
  // ...campos de la definición (id, name, symbol, image, description...)
  faceUp: false,   // dorso o cara (SPEC 26)
  reversed: false, // al derecho o invertida (nuevo eje independiente)
  deckIndex: 0,
};

const isReversed = (card) => card?.reversed === true;

const orientationOf = (card) =>
  !card?.faceUp ? 'back' : isReversed(card) ? 'reversed' : 'upright';
```

Invariantes:

- `faceUp` y `reversed` son independientes: una carta puede estar boca abajo e
  invertida; la inversión no se muestra hasta que la cara está visible.
- `reversed` pertenece a la carta, no al mazo ni a la tirada. Al colocar y al
  devolver se copia el objeto completo, como ya ocurre con `faceUp`.
- La preferencia `reversedCards` no muta cartas por sí sola. Solo la lee
  `applyDeckOrientation` en el barajado, que únicamente resuelve las cartas ocultas.
- La tirada es inmutable respecto a la preferencia y al barajado: sus cartas
  solo cambian de orientación si el usuario las voltea, las devuelve o
  restablece la partida.

## Estado y preferencia

La preferencia se añade a la clave existente, sin cambiar de versión:

```js
const DEFAULT_SETTINGS = {
  version: 1,
  activeDeckId: DEFAULT_DECK_ID,
  activeSpreadId: DEFAULT_SPREAD_ID,
  showDebugBar: false,
  showSpreadStrip: true,
  showCardDescription: true,
  showPositionDescription: true,
  reversedCards: false, // nueva clave aditiva; por defecto, todo al derecho
};
```

- `readSettings` valida `reversedCards` con `typeof parsed.reversedCards ===
  'boolean'`. Una instalación anterior sin la clave cae a `false`.
- `reversedCards` puede declararse con los demás `ref` de preferencias
  (~2473 en el código actual): no se usa al construir el mazo, así que no hay
  problema de orden de inicialización.
- `setReversedCards(value)` solo actualiza el `ref` y llama a
  `writeSettings({ reversedCards: value })`; no recorre el mazo ni la tirada.
- `restoreDefaults` repone `reversedCards` a `false`. No toca las cartas
  actuales, coherente con la regla de que la opción solo actúa al barajar.

## Comportamiento

### Opción desactivada (defecto)

- Al arrancar, construir el mazo, barajar, colocar y voltear no aparece ninguna
  carta invertida.
- Si ya había cartas invertidas en el mazo o en la tirada antes de desactivar
  la opción, siguen como están. Desactivar no es una transformación: las cartas
  ocultas del mazo se enderezan en el siguiente barajado y la tirada permanece tal
  cual.
- Al barajar, las cartas ocultas que quedan en el mazo pasan a `reversed: false`.
  Las que están boca arriba conservan su orientación visible; `faceUp` no cambia.

### Opción activada

- Al activarla no se invierte nada de inmediato. La opción define lo que pasará
  en el siguiente barajado.
- Al barajar, cada carta oculta que queda en el mazo resuelve `reversed` al azar
  (50 %). Las que están boca arriba conservan su orientación visible.
- Las cartas de la tirada no se tocan, ni al activar ni al barajar.
- Una carta devuelta al mazo conserva su orientación hasta que se baraje de
  nuevo; entonces se le aplica la política.

### Barajado

El único punto donde se aplica la política es el barajado real: primero se resuelve
la orientación de las cartas ocultas y después se barajan las posiciones, como en un
mazo físico. `buildDeck` solo inicializa las cartas nuevas al derecho.

```js
const drawReversed = () => Math.random() < 0.5;

const applyDeckOrientation = (cards) => {
  for (const card of cards) {
    if (card.faceUp) continue; // la orientación visible no se toca
    card.reversed = reversedCards.value ? drawReversed() : false;
  }
};

// En el cierre del gesto de barajado (hoy 4100-4104):
if (isShuffling.value) {
  clearInterval(shuffleInterval);
  isShuffling.value = false;
  applyDeckOrientation(deck.value); // 1. orientación de las ocultas
  shuffle(deck.value);              // 2. posiciones (SPEC 26)
}
```

- Solo se tocan las cartas ocultas. Una carta boca arriba conserva su
  orientación visible: barajar mueve posiciones, no gira la cara que ya se está
  viendo.
- `faceUp` no cambia.
- El ciclo en vivo del barajado no cambia orientaciones; solo rota la cima.
- Matiz: con la opción apagada, una carta boca arriba e invertida no se endereza
  en ese barajado; se endereza cuando se tape y se vuelva a barajar, o al
  restablecer.

### Construcción, colocación y devolución

- `buildDeck` copia cada carta y añade `reversed: false`. Una baraja nueva
  siempre empieza al derecho; las orientaciones aparecen al barajar.
- Colocar por gesto o por doble toque copia `{ ...deck.value.shift() }`, con
  `faceUp` y `reversed` incluidos.
- `returnLastPlaced` copia la carta de la posición y la devuelve al tope con su
  orientación.

### Voltear y girar

- `flipTopCard` y el doble toque sobre una carta colocada alternan solo
  `faceUp`; `reversed` se conserva.
- `turnDeckOver` invierte el orden y alterna `faceUp` de todas las cartas, pero
  **conserva** `reversed`: el giro de página es sobre el eje vertical y no
  cambia la verticalidad de la cara.
- Dos giros de mazo restauran orden y orientaciones.

### Restablecer

- `restartGame` reconstruye el mazo con `buildDeck`, es decir, todo al derecho.
- `hasGameStateToLose` considera estado que perder cualquier `reversed` del
  mazo, además de las cartas colocadas, las caras y el orden alterado.

## Interfaz y render

La cara ya está pre-rotada con `rotateY(180deg)`; la inversión se compone en la
misma cara para no crear un segundo contenedor 3D:

```css
/* Resultado: Ry(180) · (Ry(180) · Rz(180)) = Rz(180).
   Giro puro de 180° en el plano, determinante +1: ni espejo ni carta de cabeza. */
.card.is-reversed .face,
.spreads-screen .slot .placed-card.is-reversed .face {
  transform: rotateY(180deg) rotate(180deg);
}
```

- Mazo: `:class="{ 'is-reversed': (isExiting ? outgoingCard : topCard)?.reversed }"`
  en `.card`.
- Carta siguiente: `:class="{ 'is-reversed': underCard?.reversed }"` en
  `.next-card`.
- Tirada: `:class="{ 'is-reversed': position.card.reversed }"` en
  `.placed-card`.
- Franja: como `.mini-card` no usa 3D, se suma 180° a la rotación de la
  posición solo cuando la cara está visible:

  ```html
  :style="{ transform: `rotate(${position.rotation +
    (position.card.faceUp && position.card.reversed ? 180 : 0)}deg)` }"
  ```

  Una carta invertida en una posición cruzada (90°) queda a 270°, que es la
  lectura correcta.
- El dorso no se gira nunca: no delata la orientación antes de revelar la cara.
- No se añade ninguna capa, `z-index` ni ventana nueva.

## Descripción y lectura

- La zona inferior arranca en la variante que corresponde a la orientación:

  ```js
  const preferredDescriptionIndex = (variants, orientation) => {
    const key = orientation === 'reversed' ? 'description-inverted' : 'description';
    const index = variants.findIndex((variant) => variant.key === key);
    return index === -1 ? 0 : index;
  };
  ```

- Se aplica al cambiar de carta y también cuando la misma carta cambia de
  `reversed` (por ejemplo, la cima boca arriba tras un barajado). El índice
  sigue siendo efímero y las flechas siguen ciclando `Al derecho`, `Invertida`
  y `Datos`; no se rompe SPEC 22.
- Si el mazo no trae `description-inverted` (el mazo `french`), se cae a la
  primera variante disponible; la carta se dibuja invertida igualmente y la
  etiqueta muestra la variante real.
- La copia Markdown (SPEC 27) sigue siendo pura:
  - La carta boca arriba invertida se marca con `· Invertida` en la línea de
    carta.
  - La lectura principal es `description-inverted`.
  - Se añade `[Al derecho: …]` con `description` como referencia.
  - `[Datos: …]` se mantiene y las cartas boca abajo siguen ocultas.
- La etiqueta «Invertida» que ya muestra la zona de descripción (SPEC 28) sirve
  como confirmación textual de la orientación; no se añade otro anuncio vivo.

## Administrador

En la pestaña «Ajustes», junto a los toggles de visibilidad:

```html
<label class="admin-toggle">
  <input
    type="checkbox"
    :checked="reversedCards"
    @change="setReversedCards($event.target.checked)" />
  <span>Barajar puede invertir</span>
</label>
<p class="admin-hint">
  Activado: el próximo barajado reparte orientaciones al azar entre las
  cartas ocultas. Desactivado: el próximo barajado las deja al derecho.
  Las cartas ya colocadas no cambian.
</p>
```

- Estilo `.admin-hint`: texto pequeño y atenuado, coherente con el panel.
- La etiqueta describe el efecto real del switch (lo que puede pasar al
  barajar), no una transformación inmediata de las cartas.
- El checkbox refleja el valor persistido y no reinicia mazo ni tirada.
- «Restaurar valores por defecto» lo deja en `false`, sin tocar las cartas.

## Puntos de anclaje en el código actual

Referencias al momento de redactar; pueden desplazarse al implementar.

| Elemento | Ubicación |
| --- | --- |
| `buildDeck`, `flipTopCard`, `turnDeckOver` | 2424, 2434, 2443 |
| `DEFAULT_SETTINGS` y `readSettings` | 2127, 2310-2342 |
| `restoreDefaults` | 3436 |
| `cardDescriptionCard` y variantes | 3111-3163 |
| `formatReadingMarkdown` | 2203-2238 |
| `hasGameStateToLose` | 3297 |
| Barajado real | 4100-4104 |
| Colocación por gesto y por doble toque | 4139-4141, 2889-2890 |
| Render del mazo y de la tirada | 1264, 1284, 1349, 1473 |
| CSS de caras | 155, 817 |

## Plan de implementación

1. **Modelo y barajado.** Añadir `reversed: false` en `buildDeck`, `isReversed`,
   `orientationOf`, `drawReversed` y `applyDeckOrientation`; llamar a esta
   última antes de `shuffle(deck.value)`. Prueba manual: con la opción apagada,
   barajar no invierte; con la opción activada, barajar invierte al azar solo las
   ocultas y la orientación no se ve hasta revelar la cara; una carta boca arriba
   no cambia.
2. **Render.** Añadir la regla CSS de la cara, las clases en `.card`,
   `.next-card` y `.placed-card`, y la suma de 180° en `.mini-card`. Prueba
   manual: carta invertida en el mazo, en la franja y en una posición cruzada;
   sin espejo y sin cartas de cabeza.
3. **Descripción.** Derivar el índice inicial y observarlo al cambiar de carta
   o de `reversed`. Prueba manual: una carta invertida arranca en «Invertida» y
   las flechas siguen ciclando.
4. **Markdown.** Marcar la orientación y añadir la referencia al derecho.
   Prueba manual: copiar una lectura con una invertida y una boca abajo.
5. **Preferencia y administrador.** Añadir la clave, la validación, el
   checkbox, el texto de ayuda y la restauración. Prueba manual: recargar,
   activar, barajar, desactivar sin tocar la tirada y volver a barajar.
6. **Cierre.** Incluir `reversed` en `hasGameStateToLose`, actualizar
   `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`, y verificar los
   criterios de aceptación en HTTP y `file://`.

## Criterios de aceptación

- [x] Con la opción desactivada (defecto), arrancar, barajar, colocar y
      voltear no produce ninguna carta invertida.
- [x] Activar «Barajar puede invertir» no altera por sí solo el mazo ni la
      tirada; el cambio se aplica en el siguiente barajado.
- [x] Con la opción activada, barajar reparte orientaciones al azar solo entre las
      cartas ocultas; las boca arriba conservan la suya y la inversión no se ve
      hasta que la cara está boca arriba.
- [x] Colocar una carta copia su orientación; la tirada no cambia al activar o
      desactivar la opción ni al barajar.
- [x] Desactivar la opción durante una lectura no endereza lo que ya hay en el
      mazo ni en la tirada.
- [x] Desactivar la opción y barajar deja al derecho todas las cartas ocultas del
      mazo; las boca arriba conservan su orientación y las colocadas permanecen
      tal cual.
- [x] Devolver una carta al mazo conserva su orientación; el siguiente barajado
      le aplica la política.
- [x] El giro de mazo conserva `reversed` y alterna `faceUp`; dos giros
      restauran orden y orientaciones.
- [x] Restablecer deja el mazo al derecho y la tirada vacía, y pide
      confirmación si hay orientaciones que perder.
- [x] La carta invertida se ve al revés sin efecto espejo, también en una
      posición cruzada (90° + 180° = 270°).
- [x] El dorso no gira ni delata la orientación.
- [x] La zona de descripción arranca en «Invertida» para una carta invertida y
      las flechas siguen ciclando las variantes.
- [x] La copia Markdown marca la orientación y añade `[Al derecho: …]`; las
      cartas boca abajo siguen ocultas.
- [x] La preferencia se persiste, se valida como booleana y «Restaurar valores
      por defecto» la deja en `false`; una instalación sin la clave arranca con
      todo al derecho.
- [x] No cambia el contrato JSON de mazos o tiradas, ni se persiste la partida.
- [x] Arranque por HTTP y `file://` sin errores de JavaScript; en `file://`
      solo los CORS esperados de los `fetch` externos.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` describen la opción,
      el barajado y la inmutabilidad de la tirada.
- [x] `specs/.spec-config.yml` no cambia.

## Decisiones

- **Sí:** opción opt-in y apagada por defecto. Conserva el comportamiento
  actual y evita sorpresas a quien no la busca.
- **Sí:** `reversed` como eje independiente de `faceUp`. Una sola fuente de
  verdad por carta, como en SPEC 26.
- **Sí:** el barajado como único punto de re-orientación del mazo. Es el acto
  físico que reparte orientaciones y evita transformaciones invisibles.
- **Sí:** aplicar la política solo a las cartas ocultas. Las boca arriba
  conservan su orientación visible, como en un mazo físico; con la opción apagada
  se enderezan cuando se tapan y se vuelve a barajar, o al restablecer.
- **Sí:** la tirada es inmutable respecto a la opción y al barajado. Las cartas
  colocadas son copias y pertenecen a la lectura en curso.
- **Sí:** construir la baraja nueva toda al derecho. La orientación aparece al
  barajar, no al cargar ni al reiniciar.
- **Sí:** etiqueta «Barajar puede invertir» en lugar de «Cartas invertidas».
  Describe el efecto real del switch y evita que parezca que invierte las
  cartas al instante.
- **Sí:** checkbox booleano. «Apagado» equivale a «nunca»; «encendido», a «al
  azar al barajar». Un tercer estado «siempre» queda para otro spec.
- **Sí:** composición CSS `rotateY(180deg) rotate(180deg)`. Da un giro puro en
  el plano, sin espejo, sin un contenedor 3D extra.
- **Sí:** descripción principal según orientación y referencia al derecho en el
  Markdown. El texto invertido ya existe en los mazos de producto.
- **No:** transformar en vivo al cambiar la opción. Alteraría una lectura ya
  formada y contradice la regla acordada.
- **No:** limpiar la tirada al desactivar. Las cartas colocadas permanecen hasta
  que se devuelvan o se restablezca.
- **No:** invertir cartas manualmente una a una. No hay gesto libre y no hace
  falta para el objetivo.
- **No:** persistir el orden o las orientaciones entre recargas. La partida
  sigue siendo de sesión.
- **No:** añadir `reversed` al JSON del mazo. Es estado de ejecución.
- **No:** eventos, bus, store o colas. El barajado es un comando síncrono con un
  único consumidor y el estado es derivado.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una carta boca arriba e invertida no se endereza con la opción apagada hasta taparse | Es coherente con no alterar lo visible; se endereza al taparla y volver a barajar, o al restablecer. |
| El usuario espera que desactivar enderece también la tirada | El texto de ayuda y la documentación dicen que las cartas colocadas no cambian; para limpiar todo está «Restablecer». |
| La composición 3D deja la cara espejada | La regla `Ry(180)·Rz(180)` da determinante +1; verificar visualmente en mazo, franja y posición cruzada. |
| La inversión se suma mal a una posición cruzada | Sumar 180° a la rotación solo con la cara visible; probar a 0°, 90° y 180°. |
| El mazo `french` no tiene `description-inverted` | Fallback a la primera variante; la carta se dibuja invertida igualmente. |
| Una instalación vieja no tiene `reversedCards` | Validación con `typeof` y valor por defecto `false`; no se cambia la versión de la clave. |
| El usuario espera que «nunca» enderece también las cartas boca arriba | Documentar que el barajado solo resuelve las ocultas; las visibles se enderezan al taparlas y volver a barajar, o al restablecer. |
| El cambio de clase no se anima y la carta salta | Aceptable: la orientación cambia en el barajado; si molesta, se puede añadir una transición local a `.face`, fuera de este spec. |
| Una carta devuelta con orientación invertida parece un error con la opción apagada | Es correcto: la opción solo actúa al barajar y solo sobre las ocultas; si está boca arriba, se endereza al taparla y volver a barajar, o al restablecer. |

## Lo que **no** está en este spec

- Persistir el mazo, la tirada o las orientaciones entre recargas.
- Invertir cartas manualmente una a una.
- Un modo «Siempre» o un control de probabilidad en la interfaz.
- Añadir `reversed` al contrato JSON o a la validación de mazos.
- Rotar las imágenes en disco o generar recursos nuevos.
- Cambiar gestos, barajado, zoom/pan, doble toque o el historial LIFO.
- Cambiar las descripciones, sus claves o el ciclo de variantes de SPEC 22.
- Persistir la variante de descripción elegida.
- Añadir eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

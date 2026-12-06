# SPEC 26 — Mazo físico y mapa de gestos

> **Estado:** Implementado
> **Depende de:** SPEC 02, SPEC 04, SPEC 05, SPEC 06, SPEC 07, SPEC 14, SPEC 17, SPEC 25
> **Fecha:** 2026-12-06
> **Objetivo:** Convertir el mazo en una pila con orientación por carta y reasignar los gestos: abajo devuelve la última carta colocada, abajo-izquierda gira el mazo y arriba-derecha lo restablece.

## Por qué existe este spec

El mazo tiene hoy dos estados de orientación que pueden desincronizarse: el
modo del mazo (`deckFaceUp`) y la orientación de la cima (`faceUp`). El doble
toque cambia solo la cima; el gesto abajo cambia el modo y, si la cima ya estaba
en la orientación destino, no se mueve. El resultado es determinista pero
invisible: el gesto parece aleatorio.

Este spec sustituye ese modelo por el de una **pila física**: cada carta tiene
su orientación, izquierda/derecha mueven la cima o el fondo conservándola, el
barajado la conserva y el gesto abajo deja de ser un cambio de modo. Además
completa el ciclo del mazo con dos acciones nuevas: devolver la última carta
colocada y girar el mazo entero. Las cardinales mueven cartas; las esquinas
hacen operaciones de mazo o de pantalla.

El giro usa `rotateY` (como pasar una página) y no `rotateX` ni `scaleY`: estos
últimos darían la impresión de poner el mazo de cabeza, lo que no encaja con
poder manejar cartas invertidas.

## Alcance

**In:**

- Añadir `faceUp` a cada carta del mazo en tiempo de ejecución. El contrato JSON
  del mazo no cambia.
- Copiar cada carta al construir el mazo (`{ ...card, faceUp: false }`) para no
  mutar la definición registrada.
- Eliminar `deckFaceUp` y el `faceUp` global de la cima; la orientación de la
  cima se lee de la propia carta.
- Izquierda: la cima pasa al fondo y conserva su orientación.
- Derecha: la carta del fondo pasa a la cima tal cual, sin voltearla y sin
  mover la cima anterior durante el arrastre.
- Barajado: reordena y conserva la orientación de cada carta.
- Arriba: coloca la cima en la tirada copiando su orientación.
- Abajo: devuelve al tope la última carta colocada (LIFO), con la orientación
  que tenía en la tirada; repetir devuelve la anterior. La posición queda vacía
  y vuelve a estar disponible.
- Abajo-izquierda: gira el mazo entero: invierte el orden y voltea cada carta.
- Arriba-derecha: restablece el mazo y la tirada actuales (orden original,
  dorsos, tirada vacía), conservando mazo/tirada activos y preferencias.
- Doble toque en el mazo: voltea la cima y la orientación persiste.
- Doble toque en la tirada: voltea la carta colocada y la orientación persiste;
  si vuelve al mazo, conserva esa orientación.
- Registrar el historial de colocaciones en los dos caminos de colocación
  (gesto arriba y doble toque en un hueco vacío) y limpiarlo al cambiar de mazo,
  de tirada o al restablecer.
- Sustituir el preview del gesto abajo por el descenso del mazo y el giro por
  una animación `rotateY` al soltar en la esquina inferior izquierda.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y notas en
  SPEC 02, 04, 05, 06, 07, 14 y 17.

**Fuera de alcance:**

- Persistir el orden o las orientaciones del mazo entre recargas. La partida
  sigue siendo de sesión.
- Añadir `faceUp` al contrato JSON del mazo o validarlo al cargar.
- Añadir gestos nuevos, atajos de teclado o cambiar las esquinas superior
  izquierda e inferior derecha.
- Cambiar el administrador, sus pestañas o sus valores por defecto.
- Cambiar la vista previa de la franja (SPEC 25), las descripciones o sus
  variantes.
- Cambiar el zoom/pan de la tirada, el barajado o el doble toque de las cartas
  colocadas.
- Persistir el historial de colocaciones o el estado de las animaciones.
- Eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Carta del mazo: la orientación vive en la carta
const card = {
  // ...campos de la definición (id, name, symbol, image, description...)
  faceUp: false,
};

// deck[0] es la cima; deck[deck.length - 1] es el fondo.
// Historial efímero de posiciones colocadas, en orden.
const placementHistory = [/* Position */];

// Estados efímeros de animación
const incomingCard = ref(null);   // carta devuelta que entra desde arriba
const isTurningDeck = ref(false); // giro del mazo en curso
```

Operaciones:

```js
const flipTopCard = () => {
  if (deck.value[0]) deck.value[0].faceUp = !deck.value[0].faceUp;
};

const sendTopToBottom = () => {
  if (deck.value.length) deck.value.push(deck.value.shift());
};

const bringBottomToTop = () => {
  if (deck.value.length) deck.value.unshift(deck.value.pop());
};

const turnDeckOver = () => {
  deck.value.reverse();
  deck.value.forEach((card) => { card.faceUp = !card.faceUp; });
};

const placeCard = (position) => {
  if (!position || position.card || !deck.value.length) return;
  position.card = { ...deck.value.shift() }; // conserva faceUp
  placementHistory.push(position);
};

const returnLastPlaced = () => {
  while (placementHistory.length) {
    const position = placementHistory.pop();
    if (!position || !position.card) continue;
    deck.value.unshift({ ...position.card }); // conserva faceUp
    position.card = null;
    return position;
  }
  return null;
};
```

- `deck.value` se construye siempre copiando las cartas de la definición:
  `currentDeck.value.cards.map(card => ({ ...card, faceUp: false }))`.
- Al colocar o devolver se copia la carta; nunca se comparte el objeto con la
  definición del mazo.
- El historial se limpia al cambiar de mazo/tirada y al restablecer.
- Si el historial no tiene una posición válida, el gesto abajo no hace nada.
- La orientación de la cima es `deck.value[0]?.faceUp ?? false`; no hay un
  `faceUp` global.

## Gestos y acciones

| Gesto | Acción | Indicador |
| --- | --- | --- |
| Arriba | Coloca la cima en la tirada | Semicírculo superior |
| Abajo | Devuelve la última carta colocada al tope | Semicírculo inferior |
| Izquierda | Cima al fondo, conservando orientación | Semicírculo izquierdo |
| Derecha | Fondo a la cima, tal cual, sin voltear ni mover la cima anterior | Semicírculo derecho |
| Abajo-izquierda | Gira todo el mazo: invierte orden y voltea cada carta | Cuadrante inferior izquierdo |
| Arriba-izquierda | Abre la pantalla de tirada | Cuadrante superior izquierdo |
| Arriba-derecha | Restablece mazo y tirada | Cuadrante superior derecho |
| Abajo-derecha | Administrador | Cuadrante inferior derecho |
| Doble toque (mazo) | Voltea la cima, persistente | — |
| Doble toque (tirada) | Voltea la carta colocada, persistente | — |

### Devolver (abajo)

- Preview: el stack entero desciende con el arrastre; la cima **no** se voltea
  y la carta siguiente **no** se descubre. Se ve el fondo de la pantalla, como
  si bajara todo el mazo.
- Al cruzar el umbral se enciende el semicírculo inferior.
- Al soltar: la última carta colocada entra desde arriba y se posa en la cima;
  la cima anterior queda debajo. El stack vuelve al centro. La carta conserva
  la orientación que tenía en la tirada.
- La posición devuelta queda vacía; la regla existente de posición activa
  (primera vacía) decide dónde se colocará la siguiente.
- Si no hay cartas colocadas, el stack vuelve al centro y no ocurre nada.

### Girar (abajo-izquierda)

- Preview: el stack baja o se inclina hacia la esquina, **sin** voltear la cima
  y **sin** descubrir la siguiente; se enciende el cuadrante inferior
  izquierdo.
- Al soltar: giro de página alrededor del eje vertical (`rotateY`), no de
  cabeza (`rotateX`/`scaleY`). El stack gira hasta el canto (≈90°), se aplica
  `turnDeckOver()` y el stack vuelve desde el canto opuesto (≈-90°) hasta 0.
  Así el intercambio queda oculto y las cartas conservan su verticalidad.
- La nueva cima es la que estaba al fondo, volteada. Dos giros devuelven el
  orden y las orientaciones originales.
- Mientras dura el giro se ignoran otros gestos, como en la salida de una
  carta.

### Restablecer (arriba-derecha)

- Reinicia el mazo actual al orden original y a dorsos, vacía la tirada, limpia
  el historial de colocaciones y los estados de animación.
- Conserva el mazo y la tirada activos, sus definiciones y las preferencias.
  No es «Restaurar valores por defecto» del administrador, que también toca
  ajustes.
- Pide confirmación si hay algo que perder: cartas colocadas, alguna carta
  volteada o el orden alterado. Si el mazo está intacto, no pregunta.
- El gesto no cambia de pantalla; el puntero vuelve al centro.

## Interfaz y estados derivados

- `flipAngle` en reposo: `topCard.faceUp ? 180 : 0`. Durante una salida:
  `outgoingCard.faceUp ? 180 : 0`. Se elimina la interpolación del gesto abajo.
- `.next-card` gira según `underCard.faceUp`, no según un modo global.
- `cardDescriptionCard` usa `faceUp` de la cima, de la carta saliente o de la
  posición seleccionada, según corresponda.
- `outgoingCard` conserva su `faceUp`; se elimina `outgoingFaceUp`.
- La carta colocada copia su `faceUp`; la nueva cima trae la suya.
- El giro del mazo no toca las cartas ya colocadas en la tirada.
- Derecha: la carta del fondo entra desde la izquierda y se posa sobre la
  cima; la cima anterior queda debajo, sin salir de pantalla y sin moverse
  durante el arrastre. La entrada usa un estado efímero
  (`isIncoming`/`incomingOffset`) y la transición de la tarjeta; no reutiliza
  la salida de la cima.
- El preview de abajo y el de abajo-izquierda comparten la regla de no voltear
  ni descubrir la siguiente; se distinguen por el indicador y la acción final.

## Plan de implementación

1. **Orientación por carta.** Copiar las cartas al construir el mazo, añadir
   `faceUp`, eliminar `deckFaceUp` y el `faceUp` global, y leer la orientación
   de la cima, la siguiente, la descripción y la salida de la carta. Incluir la
   entrada desde la izquierda en el gesto derecha. Probar: doble toque
   persistente; izquierda/derecha conservan; la siguiente asoma con su
   orientación; el mazo de una carta se mueve a sí mismo; derecha entra desde
   la izquierda y la cima anterior queda debajo, sin moverse.
2. **Barajado y colocación.** Mantener orientaciones al barajar; colocar con
   `faceUp` de la carta; registrar el historial en los dos caminos de
   colocación. Probar: colocar una carta volteada y verla volteada en la
   tirada; barajar no cambia orientaciones.
3. **Giro del mazo.** Añadir `turnDeckOver`, la rama de la esquina inferior
   izquierda, el preview que baja/inclina sin voltear y la animación `rotateY`
   con intercambio en el canto. Probar: la cima final es la del fondo,
   volteada; dos giros restauran orden y orientaciones; no se ve la carta
   siguiente durante el arrastre; ninguna carta queda de cabeza.
4. **Devolver.** Añadir `returnLastPlaced`, la rama del gesto abajo, el descenso
   del stack sin voltear ni descubrir la siguiente, la entrada de la carta
   desde arriba y el historial LIFO. Probar: devuelve la última, luego la
   anterior; conserva la orientación; la posición queda vacía; sin cartas no
   pasa nada.
5. **Restablecer.** Añadir la rama de la esquina superior derecha, la
   confirmación si hay estado y el reinicio del mazo/tirada actuales sin tocar
   ajustes. Probar: orden original, todos los dorsos, tirada vacía, mazo y
   tirada activos conservados, historial limpio.
6. **Cierre.** Eliminar los restos del modo antiguo, actualizar la
   documentación y las notas de los specs revisados, y verificar todos los
   criterios de aceptación.

## Criterios de aceptación

- [x] El doble toque en la cima la voltea y la orientación persiste al navegar
      con izquierda/derecha, al barajar y al devolverla desde la tirada.
- [x] Izquierda manda la cima al fondo; derecha trae el fondo a la cima tal
      cual, sin voltearlo.
- [x] Derecha: la nueva cima entra desde la izquierda; la cima anterior queda
      debajo y no se mueve durante el arrastre; no hay salida de la cima a la
      derecha.
- [x] El barajado conserva la orientación de cada carta.
- [x] Un mazo de una carta: izquierda/derecha la mueven a sí misma; el giro la
      voltea.
- [x] Arriba coloca la cima con su orientación; la nueva cima trae la suya.
- [x] Abajo devuelve la última colocada al tope, con su orientación; repetir
      devuelve la anterior.
- [x] La posición devuelta queda vacía y vuelve a estar disponible; sin cartas
      colocadas, el gesto no hace nada.
- [x] Durante el arrastre abajo no se voltea la cima ni se descubre la
      siguiente; se ve el fondo; el semicírculo inferior se enciende.
- [x] Durante el arrastre abajo-izquierda no se voltea la cima ni se descubre
      la siguiente; el cuadrante inferior izquierdo se enciende.
- [x] Abajo-izquierda invierte el orden y voltea todas las cartas; la nueva
      cima es la del fondo, volteada; dos giros restauran el estado.
- [x] El giro usa `rotateY` y no deja las cartas de cabeza.
- [x] Arriba-derecha restablece el mazo actual (orden original, dorsos) y vacía
      la tirada; conserva mazo/tirada activos y preferencias.
- [x] El restablecimiento pide confirmación si hay cartas colocadas, cartas
      volteadas u orden alterado; si no, no pregunta.
- [x] El doble toque en una carta colocada la voltea; repetirlo la vuelve a
      voltear; si vuelve al mazo conserva esa orientación.
- [x] La descripción inferior y la carta siguiente siguen la orientación de su
      propia carta.
- [x] No quedan `deckFaceUp` ni un `faceUp` global; no cambia el contrato JSON
      ni la persistencia.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y los specs revisados
      describen el nuevo mapa de gestos.
- [x] Arranque por HTTP y `file://` sin errores de JavaScript.
- [x] `specs/.spec-config.yml` sin cambios.

## Decisiones

- **Sí:** una sola fuente de verdad por carta. Elimina la clase de fallo del
  modo global y la cima desincronizada.
- **Sí:** las cardinales mueven cartas y las esquinas hacen operaciones de mazo
  o pantalla. Arriba/abajo quedan como colocar/devolver; izquierda/derecha como
  rotar la pila.
- **Sí:** derecha muestra la carta del fondo entrando desde la izquierda; la
  cima anterior no sale ni se mueve durante el arrastre. Es la lectura
  correcta de “traer del fondo” y evita que la nueva cima aparezca de golpe
  con un volteo.
- **Sí:** abajo devuelve la última colocada, con historial LIFO. Es el inverso
  exacto de arriba y respeta el orden en que se colocaron las cartas.
- **Sí:** abajo-izquierda gira el mazo. La esquina estaba libre y el gesto
  abajo ya no puede ser el giro sin romper la simetría con arriba.
- **Sí:** arriba-derecha restablece mazo y tirada actuales. La esquina estaba
  libre; el administrador conserva su restauración de ajustes.
- **Sí:** giro con `rotateY` (página) y no `rotateX`/`scaleY`. Evita que las
  cartas queden de cabeza y encaja con cartas invertidas.
- **Sí:** intercambio de datos en el canto del giro. Oculta el cambio de carta
  y evita que se vea una cara equivocada.
- **Sí:** el barajado conserva orientaciones. Es coherente con que cada carta
  recuerde su estado.
- **Sí:** cambiar de mazo/tirada reinicia todo a dorsos; es una partida nueva.
- **Sí:** confirmación al restablecer si hay estado que perder. Es una acción
  destructiva disparada por un gesto.
- **No:** persistir el orden o las orientaciones entre recargas. La persistencia
  actual no guarda el estado de la partida.
- **No:** añadir `faceUp` al JSON del mazo. Es estado de ejecución.
- **No:** que el gesto abajo gire el mazo. Rompe el par colocar/devolver.
- **No:** que la esquina inferior izquierda devuelva una carta. Se solapa con
  abajo y deja el giro sin sitio natural.
- **No:** `scaleY` o `rotateX`. Pondrían el mazo de cabeza.
- **No:** eventos, bus, store o colas. Las operaciones son síncronas y el estado
  derivado.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La composición de `rotateY` con el giro de cara/dorso de las cartas se ve mal | Animar el stack en un contenedor, girar hasta el canto, intercambiar y volver; probar con cartas boca arriba y boca abajo. |
| El giro deja entrever la carta siguiente o una cara equivocada | Girar el stack como bloque y hacer el intercambio en el canto; ocultar el fondo durante el giro si hace falta. |
| El historial de colocaciones queda obsoleto tras un restablecimiento o un cambio de mazo/tirada | Limpiarlo en esas acciones y descartar posiciones sin carta. |
| El gesto abajo devuelve una carta que el usuario no esperaba | LIFO estricto y animación de entrada de la carta; documentarlo. |
| El restablecimiento se dispara por accidente desde la esquina superior derecha | Confirmación si hay algo que perder; el cuadrante solo se enciende pasado el umbral. |
| El giro o el restablecimiento ocurren durante una salida, entrada o barajado | Ignorar gestos mientras `isExiting`, `isIncoming`, `isShuffling` o `isTurningDeck`. |
| El navegador no dispara `transitionend` y una carta queda fuera de pantalla | Temporizadores de respaldo para salida (650 ms) y entrada (700 ms), idempotentes con `isExiting`/`isIncoming`; el giro usa `turnToken`. |
| La cima cambia de identidad con el giro y sorprende | Animación de página y documentación: la nueva cima es la del fondo, volteada. |
| El mazo de una carta se comporta de forma rara en izquierda/derecha | Aplicar la operación igual; la carta sale y vuelve con su orientación; probarlo. |
| Sin la franja fija (SPEC 25) la pantalla de tirada es menos descubrible | Mantener la esquina superior izquierda y documentarla; la guía de onboarding puede venir después. |

## Lo que **no** está en este spec

- Persistir el mazo o la partida entre recargas.
- Añadir `faceUp` al contrato JSON o a la validación de mazos.
- Añadir atajos de teclado o gestos nuevos.
- Cambiar las esquinas superior izquierda o inferior derecha.
- Cambiar el administrador o sus valores por defecto.
- Cambiar la vista previa de la franja (SPEC 25), las descripciones o sus
  variantes.
- Cambiar el zoom/pan de la tirada, el barajado o el doble toque de las cartas
  colocadas.
- Persistir el historial de colocaciones o los estados de animación.
- Añadir eventos, bus, store, colas o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

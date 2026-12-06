# SPEC 14 — Gestos y navegación de la pantalla del mazo

> **Estado:** Implementado
> **Depende de:** SPEC 02, SPEC 04, SPEC 05, SPEC 06, SPEC 07, SPEC 10
> **Fecha:** 2026-10-28
> **Objetivo:** Redistribuir los gestos de la pantalla del mazo —arrastre directo sobre la carta para pasar, doble toque para voltear la cima, gesto abajo para alternar el mazo entre caras y dorsos y doble toque en la franja para abrir la tirada— sin retirar ninguna capacidad actual del puntero.

> **Nota (SPEC 25):** la franja arranca oculta y se revela con el tap del
> puntero; el doble toque sobre la franja visible se conserva. La franja ya no
> está fija, pero cuando está visible mantiene el objetivo `'strip'` y el
> bloqueo de la banda.

> **Nota (SPEC 26):** el modo del mazo (`deckFaceUp`) desaparece: la
> orientación es por carta. El gesto abajo devuelve la última colocada, el
> doble toque persiste y la orientación de la saliente sale de su propia
> carta.

## Por qué existe este spec

Hoy todo gesto del mazo pasa por el puntero: es el único elemento arrastrable de Interact.js (`interact(pointerRef)`), la carta no admite arrastre directo y el volteo está atado al gesto abajo (SPEC 04). Eso obliga a apuntar a un círculo pequeño en el centro para operar la baraja. Este spec abre el arrastre directo sobre la carta, mueve el volteo al doble toque (como ya hace la pantalla de tiradas desde SPEC 07) y libera el gesto abajo para un modo de lectura del mazo (caras o dorsos). La franja superior, hoy solo visual (`pointer-events: none`), pasa a ser la segunda vía de entrada a la tirada.

## Alcance

**In:**

- **Arrastre directo sobre la cima:** izquierda, derecha y arriba, con el mismo umbral (25% del ancho o del alto), el mismo modelo de dirección, el mismo acompañamiento por el eje dominante, la misma iluminación de bordes y esquinas y la misma salida animada que el puntero. El puntero se queda en reposo durante este arrastre.
- **Puntero intacto:** conserva sus gestos izquierda, derecha y arriba, y el barajado por pulsación larga (SPEC 05). Solo cambia el significado del gesto abajo.
- **Gesto abajo del puntero (nuevo significado):** al soltar en dirección cardinal abajo pasado el umbral, alterna el modo del mazo entre dorsos y caras. Durante el arrastre, la cima se voltea progresivamente hacia el modo destino. Por debajo del umbral, la cima regresa y el modo no cambia.
- **Modo del mazo (`deckFaceUp`):** con el modo en caras, todas las cartas del mazo se ven boca arriba —la cima, la siguiente que asoma debajo al deslizar y cada carta que pasa a la cima por izquierda, derecha, arriba o barajado—. Repetir el gesto devuelve el mazo a dorsos. Las cartas ya colocadas en la tirada no cambian en ningún caso.
- **Doble toque o doble clic sobre la cima:** voltea la carta (cara ↔ dorso), también si el toque cae sobre el puntero que la cubre. Es un ajuste puntual de esa carta: no cambia el modo ni las demás cartas, y la siguiente navegación repone la orientación del modo.
- **Doble toque o doble clic sobre la franja superior:** abre la pantalla de tiradas. El objetivo es toda la banda, incluido su relleno. Un toque simple sobre la franja o sobre la carta no hace nada.
- **Nota en SPEC 04:** dejar constancia de que el gesto abajo y la regla «toda carta que entra en el mazo queda boca abajo» quedan revisados por esta spec.
- **Documentación:** actualizar `README.md` (pantalla del mazo) y el resumen de comportamiento actual de `AGENTS.md`.

**Fuera de alcance (para specs futuros):**

- Acciones e iconos de esquina (administración, información contextual, escape/volver) más allá de la que ya existe arriba a la izquierda.
- Sistema de ventanas flotantes, onboarding y aspecto del puntero.
- Cambios en la pantalla de tiradas: zoom, pan, botones y doble toque de SPEC 07 (incluido el volteo de cartas colocadas).
- Modo caras aplicado a las cartas colocadas en la tirada.
- Retirar o recolocar cartas, animación de entrada en la tirada.
- Arrastrar desde la franja (solo responde al doble toque) y cualquier gesto de pan en ella.
- Persistencia en `localStorage` o entre sesiones.
- Cambios en los cargadores de mazos y tiradas (SPEC 12/13), en el administrador o en los datos.
- Tests automatizados, toolchain, bundler y cambios en `specs/.spec-config.yml`.

## Modelo de datos

No hay estructuras nuevas persistentes: nada se guarda entre sesiones. Se añaden tres estados auxiliares y una orientación de salida.

```js
// Modo del mazo: qué orientación muestran las cartas al pasar.
// false = dorsos (arranque), true = caras.
const deckFaceUp = ref(false);

// Orientación de la cima: la del modo al navegar, o la que deja el
// último doble toque mientras esa carta siga en la cima.
const faceUp = ref(false);

// Origen del arrastre en curso: 'pointer' | 'card' | null. El puntero
// solo se desplaza cuando el origen es 'pointer'.
const dragSource = ref(null);

// Orientación de la carta que sale de pantalla: la que tenía al soltar,
// para que la salida no herede la orientación de la nueva cima.
const outgoingFaceUp = ref(false);

// Doble toque en la pantalla del mazo: objetivo del primer toque.
// 'card' | 'strip' | null; la ventana es de ~300 ms (temporizador interno).
const pendingDeckTap = ref(null);
```

Transiciones del modo y de la cima:

| Acción | `deckFaceUp` | `faceUp` |
| --- | --- | --- |
| Arranque, cambio de mazo o de tirada | `false` | `false` |
| Izquierda, derecha o arriba (al soltar) | igual | `deckFaceUp` |
| Barajado (al soltar) | igual | `deckFaceUp` |
| Abajo (al soltar pasado el umbral) | `!deckFaceUp` | `deckFaceUp` (el nuevo) |
| Doble toque en la cima | igual | `!faceUp` |
| Doble toque en la franja | igual | igual |

Convenciones:

- `pointerX`/`pointerY` pasan a ser el desplazamiento del gesto, venga del puntero o de la carta. La zona de coordenadas y la iluminación se derivan de ellos igual que hoy.
- La cima que sale de pantalla se orienta con `outgoingFaceUp`, capturado al iniciar la salida; deja de usar la orientación de la nueva cima.
- Mientras la saliente se desliza fuera, la carta que asoma debajo es la nueva cima (`deck[0]`); en reposo y durante el arrastre, la siguiente (`deck[1]`).
- La vista previa del gesto abajo interpola el giro desde la orientación actual de la cima hacia `!deckFaceUp`, con el progreso `min(pointerY / thresholdY, 1)`. Con el mazo vacío no hay carta que girar, pero el modo cambia igual.
- Un toque válido no supera ~10 px de movimiento ni ~300 ms entre toques, y la pantalla activa debe ser `'deck'`.

## Plan de implementación

1. **Modo del mazo y navegación.** Añadir `deckFaceUp` y sustituir los `faceUp = false` de izquierda, derecha, arriba y barajado por `faceUp = deckFaceUp`. Capturar `outgoingFaceUp` al iniciar cada salida y usarlo en `flipAngle` mientras `isExiting`. Reiniciar el modo a dorsos en `changeSpread` y en la activación de un mazo. Prueba manual: con el modo en caras, pasar cartas en ambos sentidos y barajar muestra siempre la cara; la saliente sale en la orientación que tenía.
2. **Gesto abajo.** En el `end`, rama abajo: `deckFaceUp = !deckFaceUp` y `faceUp = deckFaceUp`. Ajustar `flipAngle` para interpolar hacia `!deckFaceUp` durante el arrastre. Prueba manual: abajo muestra caras, otro abajo vuelve a dorsos; los arrastres cortos regresan sin cambiar el modo; la siguiente y la cima coinciden.
3. **Carta siguiente boca arriba.** Convertir `.next-card` en contenedor con dorso y cara, con el giro derivado de `deckFaceUp`, para que al deslizar la cima se vea la cara de la que asoma debajo. Prueba manual: en modo caras, deslizar a la izquierda descubre la cara de la carta siguiente; en modo dorsos, su dorso.
4. **Arrastre directo de la carta.** Extraer los listeners de Interact.js (`start`, `move`, `end`) a funciones compartidas y crear una segunda instancia `draggable` sobre `cardRef`. Añadir `dragSource` y hacer que el puntero solo aplique `pointerX`/`pointerY` cuando el origen sea `'pointer'`. Añadir `touch-action: none` a la carta y limpiar el toque pendiente al superar la tolerancia. Prueba manual: izquierda, derecha y arriba con la carta directa funcionan con su vista previa, bordes, umbral y salida; el puntero no se mueve; los gestos del puntero y el barajado siguen igual.
5. **Doble toque en la cima.** Detector propio de toques por puntero (como SPEC 07), sobre el contenedor de la app y resuelto por coordenadas: dentro del rectángulo de la cima, incluido el puntero, el objetivo es `'card'`. El segundo toque sobre el mismo objetivo dentro de ~300 ms alterna `faceUp`; se ignora durante la salida y el barajado. Prueba manual: doble toque en el centro (sobre el puntero) y en los bordes voltea; un toque simple no hace nada; no dispara zoom de página en móvil.
6. **Doble toque en la franja.** Quitar `pointer-events: none` a `.spread-strip` (y actualizar su comentario), añadir `touch-action: manipulation`, y resolver como objetivo `'strip'` cualquier toque dentro de su rectángulo, con prioridad sobre la cima. El doble toque pone `activeScreen = 'spreads'`; el toque simple no hace nada. Verificar que solo actúa con la pantalla del mazo activa y que la banda bloquea el inicio del arrastre de carta. Prueba manual: doble toque en el relleno y sobre un hueco de la franja abre la tirada; «← Mazo» vuelve; el arrastre de carta bajo la banda sigue funcionando.
7. **Documentación.** README: sustituir la línea del gesto abajo por el modo caras/dorsos y añadir el arrastre directo, el doble toque de volteo y el doble toque de la franja. AGENTS.md: actualizar el resumen de comportamiento. SPEC 04: añadir una nota de revisión por SPEC 14. Prueba manual: releer y comprobar que describen lo implementado.

## Criterios de aceptación

- [x] Arrastrar la cima directamente a la izquierda más del 25% del ancho pasa la carta al fondo y la siguiente ocupa la cima.
- [x] Arrastrar la cima directamente a la derecha más del 25% del ancho trae la carta del fondo a la cima.
- [x] Arrastrar la cima directamente hacia arriba la coloca en la posición activa de la tirada, con la orientación en que se veía, y la siguiente ocupa la cima.
- [x] Durante el arrastre directo, la carta sigue al puntero del usuario, la iluminación de bordes responde y la zona de coordenadas muestra el desplazamiento.
- [x] El puntero no se desplaza durante el arrastre directo de la carta y vuelve a su sitio al soltar.
- [x] Los gestos de puntero izquierda, derecha y arriba y el barajado por pulsación larga funcionan igual que antes.
- [x] El gesto abajo del puntero, pasado el umbral, alterna el mazo entre dorsos y caras; repetirlo lo devuelve a dorsos.
- [x] En modo caras, la cima y la carta siguiente se ven boca arriba; en modo dorsos, boca abajo.
- [x] En modo caras, pasar a izquierda o derecha deja la nueva cima boca arriba; en modo dorsos, boca abajo.
- [x] En modo caras, el barajado deja la nueva cima boca arriba.
- [x] Alternar el modo no cambia la orientación de ninguna carta ya colocada en la tirada.
- [x] Colocar con el modo caras pone la carta boca arriba en la tirada, tal cual se veía, y la nueva cima sigue boca arriba.
- [x] Durante el arrastre abajo la cima se voltea progresivamente hacia el modo destino; por debajo del umbral vuelve sin cambiar el modo.
- [x] La carta que sale de pantalla sale en la orientación que tenía en ese momento.
- [x] El doble toque o doble clic sobre la cima la voltea, también sobre el puntero; un toque simple no hace nada.
- [x] El doble toque sobre la cima no cambia el modo ni las demás cartas, y la siguiente navegación repone la orientación del modo.
- [x] El doble toque o doble clic en cualquier punto de la franja abre la pantalla de tiradas; un toque simple no hace nada.
- [x] La franja bloquea el inicio del arrastre de carta dentro de su banda; por debajo de la banda el arrastre funciona.
- [x] El doble toque no provoca zoom de página ni scroll en móvil.
- [x] Cambiar de mazo o de tirada reinicia el modo a dorsos.
- [x] `README.md` y `AGENTS.md` describen los gestos nuevos, y SPEC 04 tiene su nota de revisión.
- [x] No hay errores en la consola del navegador.
- [x] Los identificadores nuevos están en inglés; comentarios y textos de interfaz, en español.

## Decisiones

- **Sí:** arrastre directo de la carta en las cuatro direcciones salvo abajo —izquierda, derecha y arriba— (decisión del usuario). Abajo queda reservado al modo caras y solo lo dispara el puntero.
- **Sí:** el puntero conserva todos sus gestos actuales (izquierda, derecha, arriba y barajado) porque el arrastre directo se suma, no reemplaza (lectura de «también» en la petición).
- **Sí:** el puntero se queda en reposo durante el arrastre directo y la zona de coordenadas y la iluminación reflejan el gesto igual (decisión del usuario). **No:** acompañar la carta con el puntero.
- **Sí:** el gesto abajo alterna el modo de todo el mazo, no solo la cima (decisión del usuario): así al pasar cartas se ve la siguiente o la anterior.
- **Sí:** las cartas colocadas en la tirada no cambian con el modo (decisión del usuario): el modo es una vista del mazo, no de la partida.
- **Sí:** al repetir el gesto el mazo vuelve a dorsos, sin restaurar orientaciones anteriores (decisión del usuario).
- **Sí:** el modo gobierna toda carta que pasa a la cima, incluidas las del barajado, y la carta de debajo muestra su cara (decisión del usuario). Esto revisa la regla de SPEC 04 «toda carta que entra en el mazo queda boca abajo», que pasa a ser «entra con la orientación del modo».
- **Sí:** doble toque en la cima para voltear, también sobre el puntero (decisión del usuario). **No:** el gesto abajo para voltear (SPEC 04 queda revisado).
- **Sí:** el doble toque de volteo no cambia el modo; es un ajuste puntual que la siguiente navegación descarta al reponer el modo (consecuencia de las dos decisiones anteriores).
- **Sí:** doble toque en toda la franja para abrir la tirada (decisión del usuario), con prioridad sobre la carta. **No:** toque simple.
- **Sí:** la franja gana `pointer-events` y eso bloquea el inicio del arrastre de carta en su banda (consecuencia aceptada por el usuario).
- **Sí:** detección de toques propia por puntero (~10 px, ~300 ms, mismo objetivo) en vez de `dblclick`, como SPEC 07: unifica ratón y táctil y evita depender del elemento que recibe el evento.
- **Sí:** capturar `outgoingFaceUp` para que la saliente conserve su orientación; sin esto heredaría la de la nueva cima y el doble toque dejaría de tener sentido visual.
- **Sí:** reiniciar el modo a dorsos al cambiar de mazo o de tirada: partida nueva, vista nueva.
- **Sí:** actualizar README, AGENTS.md y añadir una nota en SPEC 04 (precedente de SPEC 05 y 07: el README describe el producto; SPEC 04 ya recibió notas de specs posteriores).
- **No:** modo caras para cartas colocadas, retirar o recolocar cartas, pan o arrastre desde la franja, persistencia entre sesiones: specs propios si llegan.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Dos instancias de Interact.js (puntero y carta) comparten el mismo estado de gesto | Solo la instancia que recibe el `pointerdown` inicia el arrastre; guardar `dragSource` en `start` e ignorar un `start` si ya hay arrastre en curso. |
| Un arrastre corto se confunde con un toque y voltea la carta | Tolerancia de ~10 px y ~300 ms, como SPEC 07; por debajo del umbral ningún gesto completa nada. |
| La franja bloquea el arrastre de carta en la banda superior | Consecuencia aceptada; la carta está centrada y por debajo de la banda en los tamaños habituales. Verificar en 320×568. |
| El doble toque dispara el zoom de página en móvil | `touch-action: none` en la carta y `manipulation` en la franja; verificar en dispositivo táctil. |
| El modo caras deja la saliente o la siguiente con la orientación equivocada | `outgoingFaceUp` capturado al soltar y giro de `.next-card` derivado de `deckFaceUp`; probar cambiar el modo y navegar en cualquier orden. |
| Con el mazo vacío el gesto abajo no tiene efecto visible | El modo cambia igual y queda documentado; no hay carta que girar. |

## Qué **no** está en este spec

- Acciones e iconos de las otras esquinas, sistemas de ventanas, onboarding y aspecto del puntero.
- Cambios en la pantalla de tiradas, incluido su doble toque y su pan/zoom.
- Modo caras para las cartas colocadas ni retirada/recolocación de cartas.
- Arrastrar desde la franja o hacer scroll en ella.
- Persistencia entre sesiones, administrador, cargadores de mazos y tiradas.
- Tests automatizados, toolchain o bundler.

Cada uno de esos puntos, si llega, va en su propio spec.

# SPEC 07 — El doble toque en la pantalla de tiradas

> **Estado:** Implementado
> **Depende de:** SPEC 03, SPEC 04, SPEC 06
> **Fecha:** 2026-09-26
> **Objetivo:** Añadir el doble toque en la pantalla de tiradas: sobre una posición vacía trae la carta de la cima del mazo tal cual se estaba viendo (la siguiente pasa a ocupar la cima) y sobre una posición ocupada voltea su carta, alternando dorso y cara con el volteo 3D animado del mazo.

> **Nota (SPEC 26):** el doble toque sobre una carta colocada la voltea y esa
> orientación persiste; si la carta vuelve al mazo, se conserva.

## Por qué existe este spec

La interacción con las cartas colocadas fue diferida como «interacción con los huecos» en SPEC 03 y como «voltear con tap, recolocar, retirar» en SPEC 06: hasta ahora la pantalla de tiradas es solo contemplativa (zoom y scroll). Este spec aterriza la primera interacción, y la resuelve con un único gesto de doble función —colocar en el hueco vacío tocado o voltear la carta que ya está— de modo que todo arrastre de la vista sigue siendo pan (SPEC 06): no hay choque de gestos que resolver.

## Alcance

**In:**

- Toque sobre la pantalla de tiradas: pulsación y soltada sin arrastre (movimiento menor que ~10 px de tolerancia) y sin más punteros activos (un dedo dentro de un pellizco no es un toque), sobre un hueco de la tirada (su etiqueta incluida); el botón «← Mazo» queda excluido, como sus clics en SPEC 06.
- Doble toque: dos toques sobre la misma posición, el segundo dentro de ~300 ms del primero; un toque aislado no hace nada. Sobre el tapete (fuera de los huecos), tampoco.
- Doble toque sobre posición VACÍA: coloca la cima del mazo tal cual se estaba viendo (captura `bocaArriba` de la pantalla del mazo): cara si estaba boca arriba, dorso si no. La carta sale del mazo (`mazo.shift()`, el mazo encoge) y la nueva cima aparece con el dorso. La carta aparece en el hueco tal cual, sin animación de entrada.
- Doble toque sobre posición OCUPADA: voltea su carta alternando dorso ↔ cara, con el volteo 3D animado (~0.5 s con ease) igual al de la cima del mazo en reposo. La orientación queda guardada en `posicion.carta.bocaArriba`: la franja de la pantalla del mazo y las re-entradas a la pantalla de tiradas la reflejan.
- El doble toque actúa sobre la posición tocada, sea o no la posición activa; `posicionActiva` (primera sin carta, gesto arriba de SPEC 03) no se toca.
- Casos sin efecto: toque aislado, doble toque sobre el tapete, doble toque sobre posición vacía con el mazo vacío (sobre una ocupada voltea igual, no necesita mazo).
- Todo arrastre sigue siendo pan (SPEC 06): un toque que supera la tolerancia se convierte en arrastre/pan e invalida cualquier toque pendiente.
- Actualizar el README: dos líneas en «Pantalla de la tirada» con el doble toque (colocar en vacío / voltear en ocupado).

**Fuera de alcance (para specs futuros):**

- Voltear con drag abajo sobre la carta colocada y su vista previa progresiva (descartado en favor del doble toque; ver Decisiones).
- Interacción en la franja de la pantalla del mazo (sigue solo visual, `pointer-events: none`).
- Retirar cartas de la tirada, recolocar cartas entre posiciones y animación de la colocación (entrada de la carta al hueco).
- Puntero en la pantalla de tiradas y sus gestos (arriba al centro, esquina para volver).
- Información contextual de la tirada, iconos accionables de esquina, administrador.
- Persistencia entre sesiones (nada se guarda).
- Cualquier cambio en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Doble toque en la pantalla de tiradas: estado auxiliar del gesto,
// no persistente (nada se guarda entre sesiones)
const toquePendiente = ref(null); // posición del primer toque, a la espera del segundo
let temporizadorDobleToque = null; // ventana de ~300 ms (interno, no reactivo)

// Acción del doble toque sobre la posición tocada:
// - vacía:   pos.carta = { nombre: mazo.shift(), bocaArriba: bocaArriba.value };
//            bocaArriba.value = false; // la nueva cima aparece con el dorso
// - ocupada: pos.carta.bocaArriba = !pos.carta.bocaArriba; // volteo 3D animado
```

Convenciones:

- Toque válido: pulsación y soltada sobre un `.hueco` (etiqueta incluida) de la pantalla de tiradas, sin superar ~10 px de movimiento desde el punto de pulsación y sin haber tenido más punteros activos (pellizco); el botón de volver queda excluido.
- Doble toque: el segundo toque sobre la misma posición dentro de ~300 ms dispara la acción; el pendiente se limpia al tocar otra posición, al superarse la ventana, al salir de la pantalla y al convertir el gesto en arrastre (pan).
- El volteo reutiliza la mecánica de la cima del mazo en reposo: la carta colocada pasa a ser contenedor 3D con `.dorso` y `.cara` pre-rotada (`rotateY(180deg)`, `backface-visibility: hidden`), giro 0/180 según `posicion.carta.bocaArriba` con `transition 0.5s ease`.
- La carta colocada por doble toque aparece tal cual: el elemento nace ya en su orientación final, sin animación de entrada.
- Voltear una colocada no toca `bocaArriba` de la pantalla del mazo: son orientaciones distintas (cima del mazo vs. carta en posición).

## Plan de implementación

1. **Estructura 3D de la carta colocada.** Convertir la carta colocada del lienzo en contenedor 3D con `.dorso` y `.cara` (pre-rotada), giro `rotateY(0|180)` según `posicion.carta.bocaArriba` con transición de 0.5 s — mismo artefacto visual que la cima del mazo en reposo. Prueba manual: colocar cartas desde el mazo (gesto arriba) y verlas en la pantalla de tiradas con su orientación, como hasta ahora.
2. **Detección de toque y doble toque.** En los punteros de la pantalla de tiradas (`alPonerPuntero`/`alQuitarPuntero`): guardar el hueco pulsado (botón excluido) y el punto de pulsación; en la soltada, si el movimiento no superó ~10 px y no hubo más punteros, es un toque: el primero queda pendiente con ventana de ~300 ms y el segundo sobre la misma posición dispara la acción (pasos siguientes); un toque aislado no hace nada; superar la tolerancia convierte el gesto en pan e invalida el pendiente. Prueba manual: toques simples y toques sobre el tapete no hacen nada; pan, pellizco y rueda siguen igual.
3. **Colocar en posición vacía.** Doble toque sobre hueco vacío: `posicion.carta = { nombre: mazo.shift(), bocaArriba }` y `bocaArriba = false` (nueva cima con el dorso); la carta aparece tal cual en el hueco. Prueba manual: con la cima boca arriba, doble toque en un hueco vacío la coloca boca arriba, el mazo encoge (zona de coordenadas) y la nueva cima queda al dorso; con el mazo vacío, nada.
4. **Voltear carta ocupada.** Doble toque sobre hueco ocupado: alternar `posicion.carta.bocaArriba` — el giro 3D del Paso 1 se anima solo. Prueba manual: doble toque voltea con la animación, ida y vuelta; la franja del mazo refleja la orientación; salir y volver la mantiene.
5. **README.** Añadir a «Pantalla de la tirada»: «Un doble toque sobre una posición vacía trae la carta de la cima del mazo tal como se estaba viendo, y la siguiente pasa a ocupar la cima. Un doble toque sobre una carta colocada la voltea, alternando dorso y cara.» Prueba manual: releer y comprobar que describe lo implementado.

## Criterios de aceptación

- [ ] Un toque simple, sobre hueco, carta o tapete, no hace nada (solo el doble toque actúa).
- [ ] Un toque que supera ~10 px se convierte en pan y no cuenta como toque (el pendiente queda invalidado).
- [ ] Doble toque sobre una posición vacía coloca la cima del mazo en esa posición, con la orientación que tuviera en ese momento: cara si estaba boca arriba, dorso si no.
- [ ] Tras colocar con doble toque, la carta sale del mazo: el mazo encoge (78 → 77 tras la primera) y la nueva cima aparece con el dorso.
- [ ] El doble toque coloca en la posición tocada, sea o no la activa; la posición activa sigue siendo la primera sin carta y el gesto arriba de SPEC 03 coloca en ella igual que antes.
- [ ] Doble toque sobre una posición ocupada voltea su carta: alterna dorso ↔ cara con el volteo 3D animado (~0.5 s), igual al del mazo en reposo.
- [ ] El volteo queda guardado: la franja de la pantalla del mazo y las re-entradas a la pantalla de tiradas muestran la nueva orientación.
- [ ] Con el mazo vacío, el doble toque sobre una posición vacía no hace nada; sobre una ocupada, la voltea igual.
- [ ] Pan (arrastre), pellizco y rueda siguen funcionando igual; un toque dentro de un pellizco no cuenta como toque.
- [ ] El botón «← Mazo» conserva sus clics (doble toque sobre él no coloca ni voltea).
- [ ] Los gestos de la pantalla del mazo (izquierda/derecha/arriba/abajo, barajado) y la navegación siguen funcionando igual.
- [ ] El README describe el doble toque en «Pantalla de la tirada» con las dos líneas del plan.
- [ ] En móvil, el doble toque no hace zoom de página ni scroll del documento (`touch-action: none` en la vista).
- [ ] No hay errores en la consola del navegador.
- [ ] Identificadores, comentarios y UI en español.

## Decisiones

- **Sí:** el doble toque reemplaza al drag abajo como gesto de volteo (decisión del usuario): una sola vía por acción y todo arrastre de la vista sigue siendo pan (SPEC 06 intacto, sin choque de gestos). **No:** el volteo por drag abajo con vista previa progresiva: redundante con el doble toque y rompería la regla «arrastre = pan» de la vista.
- **Sí:** doble toque de doble función según la posición tocada —vacía → colocar la cima; ocupada → voltear— (decisión del usuario; reemplaza el «si la posición está ocupada no se hace nada» de la descripción original).
- **Sí:** volteo 3D animado (~0.5 s con ease), espejo del volteo en reposo de la cima del mazo (decisión del usuario). **No:** cambio instantáneo.
- **Sí:** «tal cual» = captura `bocaArriba` de la cima al tocar; la nueva cima queda con el dorso (decisión del usuario): idéntico al gesto arriba de SPEC 03.
- **Sí:** el volteo cambia `posicion.carta.bocaArriba` en el modelo (decisión del usuario): franja y re-entradas lo reflejan. **No:** volteo solo visual.
- **Sí:** el doble toque actúa sobre la posición tocada (cualquier vacía para colocar, la ocupada para voltear), no sobre la posición activa (lectura de «si la posición está vacía… la carta en la posición»): colocar en una posición concreta es la gracia del gesto; la activa sigue siendo territorio del gesto arriba.
- **Sí:** ventana de ~300 ms y tolerancia de ~10 px (sin arrastre), sobre el mismo hueco, sin más punteros activos: valores habituales del doble toque; un toque aislado no hace nada. (Parámetro propuesto, ajustable en la implementación.)
- **Sí:** actualizar el README con dos líneas (decisión del usuario; precedente del SPEC 05: el README es la especificación del producto).
- **Sí:** archivo `07-pantalla-tiradas-gestos` (sembrado por el usuario en el argumento, «patalla» corregido): numeración secuencial y slug en español como los existentes.
- **No:** interacción en la franja del mazo, retirar/recolocar cartas, animación de la colocación, puntero en la pantalla de tiradas, información contextual, administrador, persistencia: specs propios si llegan.

## Qué **no** está en este spec

- Voltear con drag abajo sobre la carta colocada y su vista previa progresiva.
- Interacción en la franja de la pantalla del mazo.
- Retirar cartas de la tirada, recolocar cartas entre posiciones y animación de la colocación.
- Puntero en la pantalla de tiradas y sus gestos.
- Información contextual, iconos de esquina, administrador.
- Persistencia entre sesiones.

Cada uno de esos puntos, si llega, va en su propio spec.

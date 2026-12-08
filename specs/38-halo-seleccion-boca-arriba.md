# SPEC 38 — Halo de la posición seleccionada boca arriba

> **Estado:** Implementado
> **Depende de:** SPEC 31, SPEC 32, SPEC 37
> **Fecha:** 2026-12-07
> **Objetivo:** Reforzar el anillo de la posición seleccionada cuando su carta
> está boca arriba, para que se distinga sobre la cara clara de la carta.

## Por qué existe este spec

La selección de la tirada usa el ámbar del feedback (SPEC 32): borde de 1 px al
0.85, un anillo exterior de 2 px al 0.4 y un halo de 18 px al 0.3. Sobre un
hueco vacío o un dorso oscuro funciona, pero sobre una carta boca arriba el
ámbar queda junto al crema `#f2ecd8` y al borde cálido `#b3a97a` de la cara:
misma luminosidad y matiz parecidos, y la carta cubre el interior del hueco.
El resultado es que la posición seleccionada casi no se nota justo cuando su
carta es la que se está leyendo.

Un halo más grande por sí solo no lo arregla: el halo vive fuera de la carta,
sobre el fondo morado, donde el ámbar ya contrasta. Lo que falta es separar el
ámbar de la cara clara.

## Alcance

**In:**

- Clase de presentación `card-face-up` en el hueco de la tirada, derivada de
  `position.card?.faceUp`; no es estado nuevo.
- Regla `.spreads-screen .slot.selected.card-face-up`: separador oscuro, anillo
  ámbar más grueso y halo mayor.
- La misma regla para las posiciones giradas, sobre
  `.spreads-screen .slot.crossed.selected.card-face-up::before`.
- Los estados vacío y boca abajo no cambian.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Cambiar el color ámbar de la selección, el anillo blanco de la posición
  activa o el `z-index: 5` (SPEC 32).
- Cambiar el ciclo de descripciones, la selección o el teclado (SPEC 22, 31).
- Animar el halo o añadir pulso: la selección es estática.
- Cambiar las superficies (SPEC 37) o los tonos de feedback (SPEC 35).
- Persistir la selección, cambiar `tarot:settings:v1`, los contratos JSON o
  `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

## Modelo de datos

No hay estructuras nuevas. La clase se deriva en la plantilla del hueco:

```html
:class="{
  'active': activePosition === position,
  'crossed': isCrossedPosition(position),
  'card-face-up': position.card?.faceUp,
}"
```

```css
/* Posición seleccionada con carta boca arriba (SPEC 38): el separador oscuro
   evita que el ámbar toque el crema de la cara; el anillo y el halo refuerzan
   la selección. Vacío y boca abajo conservan el estilo de SPEC 32. */
.spreads-screen .slot.selected.card-face-up:not(.crossed) {
  border-color: rgba(20, 16, 24, 0.95);
  box-shadow:
    0 0 0 2px rgba(20, 16, 24, 0.95),
    0 0 0 5px rgba(255, 225, 150, 0.95),
    0 0 30px rgba(255, 225, 150, 0.55);
}

.spreads-screen .slot.crossed.selected.card-face-up::before {
  border-color: rgba(20, 16, 24, 0.95);
  box-shadow:
    0 0 0 2px rgba(20, 16, 24, 0.95),
    0 0 0 5px rgba(255, 225, 150, 0.95),
    0 0 30px rgba(255, 225, 150, 0.55);
}
```

Lectura de las capas desde la carta hacia fuera: borde de la cara → separador
oscuro (1 px de borde + 2 px de anillo) → anillo ámbar de 3 px al 0.95 → halo
de 30 px al 0.55.

## Comportamiento

### Hueco vacío

- Sin cambios: borde ámbar, anillo de 2 px y halo de 18 px de SPEC 32.
- Si además es la posición activa, el ámbar sigue mandando sobre el blanco.

### Carta boca abajo

- Sin cambios: el dorso oscuro ya da contraste al ámbar.

### Carta boca arriba

- El hueco toma `card-face-up` y aplica el estilo reforzado.
- El separador oscuro queda entre la cara y el anillo ámbar; la selección se
  distingue sobre el arte claro y sobre los bordes cálidos.
- El halo no cambia el tamaño ni la posición del hueco; `z-index: 5` sigue
  trayendo la carta al frente.
- Al voltear la carta colocada, la clase se actualiza y el anillo pasa de
  reforzado a normal (o al revés) sin transición propia.

### Posición girada

- `CRUZ` (rotación 90°) dibuja el anillo sobre el contorno acostado de
  `::before`; con la carta boca arriba recibe el mismo separador, anillo y
  halo, sin girar el hueco ni la etiqueta.
- La regla general excluye `.crossed` (`:not(.crossed)`) para no pintar la caja
  vertical invisible; el anillo de la girada vive solo en `::before`.

### Posición activa

- La posición activa es la primera vacía (blanca, SPEC 08); su estilo no
  cambia. La clase `card-face-up` solo puede darse en un hueco con carta, así
  que nunca compite con el blanco de «activa».

## Plan de implementación

1. **Plantilla.** Añadir `'card-face-up': position.card?.faceUp` al `:class`
   del `.slot` de la tienda. Prueba manual: la clase aparece y desaparece al
   voltear la carta colocada.
2. **CSS.** Añadir las dos reglas (normal y `::before` girada) después de las de
   SPEC 32. Prueba manual: vacío y boca abajo idénticos; boca arriba con
   separador y anillo visibles.
3. **Documentación.** `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.
4. **Verificación.** Capturas 390×844 de los cuatro casos: vacío, boca abajo,
   boca arriba y girada boca arriba, con la posición seleccionada.

## Criterios de aceptación

- [x] Un hueco vacío seleccionado se ve exactamente igual que antes.
- [x] Un hueco con carta boca abajo seleccionado se ve exactamente igual que
      antes.
- [x] Un hueco con carta boca arriba seleccionado muestra el separador oscuro,
      el anillo ámbar reforzado y el halo mayor.
- [x] El ámbar no toca directamente el crema de la cara.
- [x] Una posición girada boca arriba recibe el mismo tratamiento sobre su
      contorno acostado.
- [x] Al voltear la carta colocada, el anillo cambia de reforzado a normal y
      viceversa.
- [x] La posición activa (blanca) no cambia y el `z-index: 5` se mantiene.
- [x] No hay estado nuevo, persistencia ni cambios en `tarot:settings:v1`, los
      contratos JSON o `specs/.spec-config.yml`.
- [x] Los tonos de feedback, las superficies y la ayuda no cambian.
- [x] HTTP y `file://` arrancan sin errores de JavaScript.

## Decisiones

- **Sí:** separador oscuro entre la cara y el ámbar; es lo que resuelve el
  contraste sin cambiar el color de selección.
- **Sí:** mantener el ámbar de SPEC 32; el problema es la vecindad, no el tono.
- **Sí:** solo el caso boca arriba; vacío y boca abajo ya funcionan y no se
  tocan.
- **Sí:** anillo de 3 px al 0.95 y halo de 30 px al 0.55; nítido antes que
  difuso.
- **Sí:** la misma regla para la posición girada, sobre `::before`.
- **No:** animar el halo, cambiar el `z-index` o tocar el blanco de la posición
  activa.
- **No:** un color de selección distinto para las caras claras.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El halo de 30 px invade posiciones vecinas en la cruz celta | El anillo nítido es la señal principal; el halo es refuerzo. Se verifica con la cruz completa y se baja si molesta. |
| La clase `card-face-up` no se actualiza al voltear | Se deriva de `position.card?.faceUp`; el volteo ya es reactivo. |
| El separador oscuro se come el borde de la cara | Se comprueba con cartas de arte claro (El Loco, El Sol) y con el borde cálido `#b3a97a`. |
| La posición girada no recibe el estilo | La regla específica sobre `.crossed.selected.card-face-up::before` cubre el contorno acostado. |
| La regla general pinta la caja vertical invisible de la girada | Se excluye con `:not(.crossed)`; el anillo de la girada vive solo en `::before`. |
| El hueco vacío seleccionado cambia sin querer | La regla exige `card-face-up`; el estado vacío no la lleva. |

## Lo que **no** está en este spec

- El color y la forma base de la selección (SPEC 32).
- La posición activa y su anillo blanco (SPEC 08).
- Las superficies por pantalla (SPEC 37) y los tonos de feedback (SPEC 35).
- El ciclo de descripciones y la selección por teclado (SPEC 22, 31).
- Animaciones, persistencia, contratos JSON y `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

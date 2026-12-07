# SPEC 33 — Mostrar con `S` y ocultar con `Esc`

> **Estado:** Implementado
> **Depende de:** SPEC 17, SPEC 22, SPEC 23, SPEC 25, SPEC 31
> **Fecha:** 2026-12-07
> **Objetivo:** Convertir `S` en «mostrar» y `Esc` en «ocultar», con una jerarquía de `Esc` que cierra primero las descripciones y después vuelve al mazo.

## Por qué existe este spec

Hoy `S` alterna los overlays: la segunda pulsación los oculta. `Esc` no hace
nada en el mazo y en la tirada vuelve directamente al mazo aunque las
descripciones estén abiertas. Eso rompe dos expectativas:

1. Mostrar y ocultar son acciones distintas; un interruptor en la misma tecla
   obliga a recordar el estado y hace que «mostrar» a veces oculte.
2. `Esc` se comporta como «cerrar la vista», pero la vista contiene una caja
   más inmediata: las descripciones. Lo natural es que `Esc` cierre primero esa
   caja y, si ya no hay nada que cerrar, vuelva al mazo.

El tap del puntero y el tap en el fondo de la tirada siguen siendo
interruptores: el táctil no tiene `Esc` y no conviene cambiarlo.

## Alcance

**In:**

- `S` muestra los overlays de forma idempotente (`showOverlays`): si ya están
  visibles, no hace nada; respeta las preferencias y la orientación de la carta.
- `Esc` oculta los overlays (`hideOverlays`): en el mazo, franja y descripción
  de la cima; en la tirada, descripción de la posición y de la carta.
- Jerarquía de `Esc`: administrador → cerrar; tirada con descripciones visibles
  → ocultarlas; tirada sin nada que ocultar → volver al mazo; mazo → ocultar.
- Criterio de «hay algo que ocultar» en la tirada por las descripciones
  realmente visibles (`positionDescriptionText`/`cardDescriptionText`), no por
  `overlaysHidden`: sin selección no hay nada que cerrar.
- Sustituir en `KEYMAPS` y en `commands` el comando `toggleOverlays` por
  `showOverlays`; el tap sigue llamando a `toggleOverlays` directamente.
- Actualizar la ayuda de «Ajustes» (fila de `S` y fila global de `Esc`),
  `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y la nota de SPEC 31.

**Fuera de alcance:**

- Cambiar el tap del puntero, el tap en el fondo, el modo enfoque o sus
  preferencias (SPEC 23, 25).
- Cambiar el contenido o el aspecto de la franja y de las descripciones.
- El barajado sostenido con su feedback (SPEC 34).
- Persistir el estado de los overlays o la selección.
- Reasignar teclas, desactivar atajos o navegar por `Tab`.
- Cambiar `tarot:settings:v1`, los contratos JSON o `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

## Modelo de datos

```js
// Envoltorios idempotentes sobre el unico toggle; el tap sigue llamando a
// toggleOverlays() y no cambia.
const showOverlays = () => {
  if (overlaysAreHidden.value) toggleOverlays();
};

const hideOverlays = () => {
  if (!overlaysAreHidden.value) toggleOverlays();
};

// En la tirada, "hay algo que ocultar" son las descripciones renderizadas:
// sin seleccion no hay nada que cerrar aunque overlaysHidden sea false.
const spreadsOverlaysVisible = computed(() =>
  activeScreen.value === 'spreads' &&
  !overlaysHidden.value &&
  !!(positionDescriptionText.value || cardDescriptionText.value));

// KEYMAPS.deck y KEYMAPS.spreads
KeyS: 'showOverlays',
```

Jerarquía de `Esc` en `onKeyDown`:

```js
if (event.key === 'Escape') {
  if (activeScreen.value === 'admin') {
    closeAdmin();
  } else if (activeScreen.value === 'spreads') {
    if (spreadsOverlaysVisible.value) hideOverlays();
    else activeScreen.value = 'deck';
  } else {
    hideOverlays(); // mazo
  }
  event.preventDefault();
  return;
}
```

`toggleOverlays` deja de estar en `commands` (ninguna tecla lo usa), pero
sigue existiendo como función del tap. `hideOverlays` se llama directamente
desde `Esc`, como `closeAdmin`.

## Comportamiento

### Mazo

- `S` muestra la franja y, si la cima está boca arriba, su descripción. Si ya
  están visibles, no cambia nada.
- `Esc` las oculta. Si ya están ocultas, no hace nada.
- El tap del puntero sigue alternando.
- Si «Franja de tirada» o «Descripción de la carta» están desmarcadas, `S` no
  fuerza su aparición; el anuncio puede decir «Franjas visibles» sin que se vea
  nada (wart preexistente que se documenta).

### Tirada

- `S` muestra la descripción de la posición seleccionada y, si tiene una carta
  boca arriba, la de la carta. Si ya están visibles, no cambia nada.
- `Esc`, con descripciones visibles, las oculta sin cambiar de pantalla.
- `Esc`, sin nada que ocultar (sin selección o con las preferencias apagadas),
  vuelve al mazo.
- El tap en el fondo sigue alternando.
- La selección y el cursor no se tocan al ocultar o mostrar.

### Administrador

- `Esc` lo cierra como hasta ahora, también con la sección de atajos a la vista.

### Ayuda

- La fila del mazo dice `S — Mostrar franjas y descripciones`.
- La fila global de `Esc` dice `Ocultar franjas y descripciones; si no hay nada, volver al mazo`.

## Plan de implementación

1. **Mostrar con `S`.** Añadir `showOverlays`, cambiar la entrada del mapa y la
   etiqueta, y retirar `toggleOverlays` de `commands`. Prueba manual: `S`
   muestra; otra vez no oculta; el tap sigue alternando.
2. **Ocultar con `Esc` y jerarquía.** Añadir `hideOverlays`,
   `spreadsOverlaysVisible` y la rama de `Esc`. Prueba manual: en el mazo oculta
   y no hace nada si ya está oculto; en la tirada con selección el primer `Esc`
   oculta y el segundo vuelve; sin selección vuelve a la primera; en el
   administrador cierra.
3. **Ayuda y documentación.** Actualizar la fila de `S`, la global de `Esc`,
   `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y la nota de SPEC 31.
   Prueba manual: la ayuda describe mostrar/ocultar y la jerarquía.

## Criterios de aceptación

- [x] `S` en el mazo muestra la franja y, con la cima boca arriba, su
      descripción.
- [x] Otra pulsación de `S` no las oculta.
- [x] `Esc` en el mazo las oculta; con todo oculto no hace nada.
- [x] En el mazo, el tap del puntero sigue alternando.
- [x] `S` en la tirada muestra la descripción de la posición seleccionada y la
      de su carta boca arriba.
- [x] Otra pulsación de `S` no las oculta.
- [x] `Esc` en la tirada con descripciones visibles las oculta y no cambia de
      pantalla.
- [x] Un segundo `Esc`, sin nada que ocultar, vuelve al mazo.
- [x] En la tirada sin selección, el primer `Esc` vuelve al mazo.
- [x] En el administrador, `Esc` lo cierra.
- [x] Con las preferencias de descripción apagadas, `S` no muestra nada y `Esc`
      vuelve al mazo.
- [x] El tap en el fondo de la tirada sigue alternando.
- [x] La ayuda lista `S` como mostrar y `Esc` como ocultar/volver.
- [x] HTTP y `file://` arrancan sin errores de JavaScript.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y SPEC 31 describen
      el cambio.
- [x] `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` no
      cambian.

## Decisiones

- **Sí:** `S` muestra y `Esc` oculta; dejar de ser un interruptor evita el
  estado oculto accidental.
- **Sí:** `Esc` actúa por capas: administrador, descripciones de la tirada,
  vuelta al mazo. Es lo que se espera de una caja dentro de otra.
- **Sí:** «hay algo que ocultar» se decide por las descripciones renderizadas,
  no por `overlaysHidden`; así el primer `Esc` vuelve cuando no hay nada abierto.
- **Sí:** el tap sigue alternando; el táctil no tiene `Esc` y SPEC 25 no cambia.
- **Sí:** `S` respeta las preferencias y la orientación; no fuerza paneles
  apagados ni textos sin carta.
- **No:** tocar el modo enfoque, la franja o las descripciones.
- **No:** persistir el estado ni reasignar teclas.
- **No:** el barajado sostenido (SPEC 34).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `Esc` en la tirada ya no vuelve a la primera | Es el cambio pedido: primero cierra las descripciones; se documenta en SPEC 31 y README. |
| `S` deja de ocultar con la segunda pulsación | `Esc` es la acción de ocultar; la ayuda y el README lo explicitan. |
| Con las preferencias apagadas `Esc` vuelve sin ocultar nada | Es coherente: no hay descripciones renderizadas que cerrar. |
| El tap oculta y después `Esc` vuelve | Coherente: si el tap ya ocultó, no queda nada que cerrar. |
| `Esc` compite entre cerrar el administrador y ocultar | El administrador tiene prioridad y se mantiene. |
| El anuncio dice «visibles» sin que se vea nada | Comportamiento preexistente con preferencias apagadas; se documenta. |

## Lo que **no** está en este spec

- El barajado sostenido y su feedback (SPEC 34).
- El modo enfoque, sus preferencias y el tap del puntero (SPEC 23, 25).
- El contenido, el ciclo y el aspecto de las descripciones (SPEC 17, 22).
- El resto del teclado (SPEC 31, 32).
- Persistencia, contratos JSON y `.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

# SPEC 24 — Capas de UI y feedback de gesto

> **Estado:** Implementado
> **Depende de:** SPEC 04, SPEC 06, SPEC 14, SPEC 17, SPEC 23
> **Fecha:** 2026-12-05
> **Objetivo:** Declarar una escala única de capas y situar el feedback de gesto (cuadrantes, semicírculos y puntero arrastrado) por encima de las descripciones, sin cambiar la detección ni las acciones de los gestos.

## Por qué existe este spec

SPEC 17 colocó la capa de descripciones en `z-index: 35`, por encima de los
cuadrantes de esquina y los semicírculos (`25`). Como `.card-description` ocupa
el borde inferior de la pantalla con fondo casi opaco, las esquinas inferiores y
el semicírculo inferior se encienden pero no se ven; el puntero (`10`)
desaparece al entrar en esa franja. Las esquinas superiores sí se ven porque en
el mazo no hay zona superior. Es una regresión visual, no de detección:
`direction`, `litCorner`, `litSide` y las acciones al soltar siguen funcionando.

El modelo de capas es además plano y disperso: números mágicos en CSS y una
tabla de orden que solo vive en `specs/17-zonas-descripcion.md`. Cualquier
overlay futuro (SPEC 19, guía de onboarding) repetirá el fallo. Este spec
declara una escala única y una capa explícita para el feedback efímero de
gesto.

## Alcance

**In:**

- Añadir tokens en `:root` para las capas globales: `--z-pointer: 10`,
  `--z-strip: 20`, `--z-screen: 30`, `--z-description: 35`,
  `--z-feedback: 36`, `--z-admin: 40`.
- Sustituir los literales de `.pointer`, `.debug-bar`, `.spread-strip`,
  `.spreads-screen`, `.description-layer` y `.admin-screen` por sus tokens. Sin
  cambio visual.
- Quitar los `z-index: 35` duplicados de `.card-description` y
  `.position-description`; heredan el apilado de `.description-layer`.
- Envolver los cuatro `.corner-zone` y los cuatro `.semicircle` en
  `.gesture-feedback-layer`: fija, `inset: 0`, `pointer-events: none`,
  `aria-hidden="true"` y `z-index: var(--z-feedback)`.
- Quitar el `z-index: 25` de `.corner-zone` y `.semicircle`.
- Añadir `.pointer.dragging { z-index: var(--z-feedback) }` para que el puntero
  se vea mientras se arrastra sobre las descripciones.
- Actualizar los comentarios de capas de `public/index.html` y añadir una nota
  de orden de capas en SPEC 17.
- Actualizar `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Cambiar umbrales, detección (`direction`, `litCorner`, `litSide`), gestos o
  acciones de esquina y lado.
- Cambiar qué muestran las descripciones, su visibilidad, preferencias,
  variantes o persistencia.
- Subir la carta mientras se arrastra.
- Ocultar o atenuar las descripciones durante el arrastre.
- Mover la capa de descripciones por debajo del puntero o de las franjas.
- Cambiar el modo enfoque (`overlaysHidden`) o el administrador.
- Crear overlays nuevos (SPEC 19), iconos de esquina o guía de onboarding.
- Cambiar `README.md`; no documenta el orden de capas.
- Eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de capas

Este spec no introduce datos, estado ni persistencia. La única estructura nueva
es la escala de capas y el contenedor del feedback.

```css
:root {
  --z-pointer: 10;
  --z-strip: 20;
  --z-screen: 30;
  --z-description: 35;
  --z-feedback: 36;
  --z-admin: 40;
}
```

| Capa | Token | z-index | Elementos |
| --- | --- | --- | --- |
| Puntero en reposo | `--z-pointer` | 10 | `.pointer` |
| Franjas | `--z-strip` | 20 | `.spread-strip`, `.debug-bar` |
| Pantalla de tiradas | `--z-screen` | 30 | `.spreads-screen` |
| Descripciones | `--z-description` | 35 | `.description-layer` |
| Feedback de gesto | `--z-feedback` | 36 | `.gesture-feedback-layer`, `.pointer.dragging` |
| Administrador | `--z-admin` | 40 | `.admin-screen` |

- Los `z-index: 5` locales (`.slot.selected` y los botones de
  `.spreads-screen`) no cambian: viven dentro del contexto de apilado de su
  pantalla.
- `.armed-circle` sigue dentro del contexto del puntero; no necesita token.
- El contenedor no puede llevar `transform`, `filter`, `perspective` ni
  `contain`, porque cambiaría el bloque contenedor de los hijos
  `position: fixed`.

```html
<div class="gesture-feedback-layer" aria-hidden="true">
  <div class="corner-zone top-left" :class="{ 'lit': litCorner === 'top-left' }"></div>
  <div class="corner-zone top-right" :class="{ 'lit': litCorner === 'top-right' }"></div>
  <div class="corner-zone bottom-left" :class="{ 'lit': litCorner === 'bottom-left' }"></div>
  <div class="corner-zone bottom-right" :class="{ 'lit': litCorner === 'bottom-right' }"></div>
  <div class="semicircle left" :class="{ 'lit': litSide === 'left' }"></div>
  <div class="semicircle right" :class="{ 'lit': litSide === 'right' }"></div>
  <div class="semicircle top" :class="{ 'lit': litSide === 'top' }"></div>
  <div class="semicircle bottom" :class="{ 'lit': litSide === 'bottom' }"></div>
</div>
```

```css
.gesture-feedback-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: var(--z-feedback);
}
```

## Plan de implementación

1. **Tokens sin cambio visual.** Añadir el bloque `:root`; sustituir los
   literales de `.pointer`, `.debug-bar`, `.spread-strip`, `.spreads-screen`,
   `.description-layer` y `.admin-screen`; quitar los `35` duplicados de los
   paneles. Prueba manual: la app se ve igual, el administrador sigue tapando
   tiradas y las descripciones siguen sobre la franja y el puntero.
2. **Capa de feedback.** Envolver los ocho indicadores en
   `.gesture-feedback-layer`, añadir su CSS y quitar el `25` de
   `.corner-zone`/`.semicircle`. Prueba manual: con la cima boca arriba,
   arrastrar a las cuatro esquinas y a los cuatro lados; el cuadrante y el
   semicírculo se ven por encima de la descripción inferior.
3. **Puntero durante el arrastre.** Añadir la regla a `.pointer.dragging`.
   Prueba manual: arrastrar hasta la esquina inferior; el puntero y el brillo
   siguen visibles; al soltar, el puntero vuelve a su capa y el panel recupera
   taps, scroll y selección.
4. **Documentación.** Actualizar los comentarios de capas de
   `public/index.html`, añadir la nota de orden de capas en SPEC 17 y
   actualizar `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`. Prueba manual: la tabla
   de capas coincide con el CSS y no quedan literales de esas capas.

## Criterios de aceptación

- [x] En el mazo, con la cima boca arriba y la descripción visible, arrastrar a
      `bottom-left`/`bottom-right` pasado el umbral muestra el cuadrante por
      encima del panel.
- [x] El semicírculo inferior se ve por encima del panel.
- [x] Arrastrar el puntero dentro de la franja inferior mantiene visible el
      puntero y el cuadrante; al soltar, el puntero regresa a su capa de reposo.
- [x] Las flechas, el scroll y la selección de texto de las descripciones
      funcionan cuando no hay arrastre.
- [x] `top-left` sigue abriendo tiradas y `bottom-right` el administrador;
      `top-right` y `bottom-left` siguen sin acción.
- [x] Con descripciones ocultas en «Ajustes» y con modo enfoque, el
      comportamiento no cambia.
- [x] En tiradas, el pan y el zoom siguen intactos y no aparecen indicadores.
- [x] El administrador (40) sigue por encima del feedback (36); la franja de
      debug y `.above-debug` no cambian.
- [x] Ningún `z-index` literal de las capas globales queda en el CSS: todas
      usan token.
- [x] La tabla de capas de `KNOWLEDGE.md`, la nota de SPEC 17 y `AGENTS.md`
      coinciden con el CSS.
- [x] No cambian detección, umbrales, acciones, estado, preferencias ni
      `localStorage`.
- [x] Arranque por HTTP sin errores de JavaScript y por `file://` con el
      fallback de onboarding; los fetch externos bloqueados por CORS son los
      esperados.
- [x] `specs/.spec-config.yml` sin cambios.

## Decisiones

- **Sí:** feedback por encima de las descripciones (36), en vez de bajar las
  descripciones. Mantiene los paneles legibles, seleccionables y con scroll, y
  el zoom/pan intacto.
- **Sí:** escala de tokens en `:root`. Una sola fuente de verdad frente a
  números mágicos; el siguiente overlay declara su capa.
- **Sí:** un contenedor `.gesture-feedback-layer` para los ocho indicadores, en
  vez de ocho `z-index`. Un único dueño del apilado y sitio natural para los
  iconos de esquina futuros.
- **Sí:** el puntero entra en la capa de feedback solo con `.dragging`. En
  reposo no debe interceptar taps ni scroll de los paneles.
- **Sí:** mantener el administrador en 40. Es la pantalla modal del producto y
  debe taparlo todo.
- **No:** subir la carta mientras se arrastra. Es contenido, no feedback; su
  solapamiento con overlays es previo y queda fuera.
- **No:** ocultar o atenuar las descripciones al arrastrar. Provoca saltos de
  layout y ruido en `aria-live`.
- **No:** bajar `.description-layer` por debajo del puntero o las franjas.
  Rompe `.above-debug` y el scroll de los paneles.
- **No:** tocar detección, umbrales o acciones. El gesto ya funciona; el fallo
  es visual.
- **No:** eventos, bus, store, colas ni tests. El estado ya es derivado y el
  cambio es CSS/HTML.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El contenedor cambia el bloque contenedor de los `fixed` | No aplicar `transform`, `filter`, `perspective` ni `contain`; revisar que `inset: 0` no altere la geometría. |
| El puntero sobre el panel bloquea su interacción | Subirlo solo con `.dragging`, que se retira al soltar; probar flechas, scroll y selección tras el arrastre. |
| Un overlay futuro vuelve a tapar el feedback | Tokens, regla en `AGENTS.md` y criterio de la tabla de capas. |
| El brillo sobre el texto reduce legibilidad | El dorado es translúcido (`0.38`) y solo dura el arrastre; si molesta, se ajusta la opacidad en otro spec. |
| El feedback (36) tapa el administrador (40) | El administrador sigue por encima; verificar la apertura desde `bottom-right`. |

## Lo que **no** está en este spec

- Persistir capas o feedback.
- Cambiar el aspecto de cuadrantes, semicírculos o puntero.
- Añadir iconos, etiquetas o acciones de esquina.
- Cambiar la carta, el barajado, el volteo o los umbrales.
- Cambiar las descripciones, sus variantes o su visibilidad.
- Cambiar el modo enfoque.
- Añadir eventos, bus, store, colas o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

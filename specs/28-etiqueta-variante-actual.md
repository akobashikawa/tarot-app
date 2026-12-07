# SPEC 28 — Etiqueta de la variante actual

> **Estado:** Implementado
> **Depende de:** SPEC 17, SPEC 22
> **Fecha:** 2026-12-06
> **Objetivo:** Mostrar la etiqueta de la variante actual en las zonas de descripción de carta y posición, incluso cuando solo hay una.

## Por qué existe este spec

Hoy la cabecera de cada zona de descripción muestra el título y, solo cuando hay
más de una variante, las etiquetas de la anterior y la siguiente. La variante
que se está leyendo queda implícita: no se ve si es `description`,
`description-extra` o `description-alt`, y con una sola variante no hay ninguna
pista.

Mostrar siempre la etiqueta actual ayuda a ubicarse, sobre todo cuando una carta
tiene datos extra o una posición tiene lectura alternativa. El cambio es solo de
presentación: no toca el contrato JSON, la persistencia ni la copia Markdown.

## Alcance

**In:**

- Añadir `cardDescriptionCurrentLabel` y `positionDescriptionCurrentLabel` como
  valores derivados de la variante que se está mostrando.
- Mostrar una línea centrada con esa etiqueta debajo de `.description-head` y
  encima de `.description-text`, en las dos zonas de descripción.
- Mostrarla siempre que el panel tenga texto, aunque solo exista una variante.
- Mantener las flechas `‹` y `›` y las etiquetas de anterior/siguiente solo
  cuando hay más de una variante.
- Actualizar la etiqueta actual al cambiar de variante con las flechas.
- Exponer los dos valores derivados en el `return` de `setup()`.
- Añadir un estilo compacto y centrado para la etiqueta, distinto del título.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Cambiar los nombres o las claves de las variantes
  (`description`, `description-inverted`, `description-extra`,
  `description-alt`).
- Cambiar el contrato JSON de mazos o tiradas.
- Cambiar la copia Markdown: sigue usando la variante principal por clave
  `description`, no la variante que se esté viendo.
- Persistir la variante elegida o cambiar su reinicio al cambiar de carta o
  posición.
- Cambiar el texto de las descripciones, las flechas, sus etiquetas laterales o
  la condición que las muestra.
- Cambiar las preferencias de visibilidad, el modo enfoque o las capas.
- Añadir una capa global, una ventana o un `z-index` nuevo.
- Eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

No introduce datos persistidos ni cambia el contrato JSON. Añade dos valores
derivados a partir de las variantes que ya existen:

```js
// `cardDescriptionVariant` y `positionDescriptionVariant` ya existen en
// SPEC 22; solo se expone su etiqueta.
const cardDescriptionCurrentLabel = computed(() =>
  cardDescriptionVariant.value?.label ?? '');
const positionDescriptionCurrentLabel = computed(() =>
  positionDescriptionVariant.value?.label ?? '');
```

Las etiquetas siguen saliendo de las constantes de SPEC 22:

```js
// Carta: description → «Al derecho», description-inverted → «Invertida»,
// description-extra → «Datos».
// Posición: description → «Lectura principal»,
// description-alt → «Lectura alternativa».
```

- Si el panel está visible, siempre hay una variante con texto y, por tanto, una
  etiqueta.
- Si no hay descripción, el panel no existe y la etiqueta tampoco.
- La etiqueta no se guarda ni se copia; es solo texto de interfaz.

## Interfaz

- La etiqueta va en una línea propia, centrada, entre la cabecera y el texto:

  ```html
  <div class="description-head">
    <!-- flechas, etiquetas laterales y título actuales -->
  </div>
  <div class="description-current-label">{{ cardDescriptionCurrentLabel }}</div>
  <p class="description-text">{{ cardDescriptionText }}</p>
  ```

- Estilo propuesto:

  ```css
  .description-current-label {
    margin: -2px 0 6px;
    text-align: center;
    font-size: 0.66rem;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.62);
  }
  ```

- Ejemplos:

  | Zona | Título | Etiqueta actual |
  | --- | --- | --- |
  | Carta | `0: EL LOCO` | `Al derecho` |
  | Carta | `0: EL LOCO` | `Invertida` |
  | Carta | `0: EL LOCO` | `Datos` |
  | Posición | `1. CORAZON` | `Lectura principal` |
  | Posición | `1. CORAZON` | `Lectura alternativa` |

- Con una sola variante no hay flechas, pero la etiqueta se muestra.
- Con varias, la etiqueta actual cambia al usar las flechas; las etiquetas
  laterales de anterior y siguiente se mantienen.
- Carta boca abajo o sin descripción: el panel no se muestra y no hay etiqueta.
- La etiqueta vive dentro del panel que ya tiene `role="status"` y
  `aria-live="polite"`; no se añade otro anuncio ni otro `aria-live`.
- En móvil la etiqueta es una línea corta con `nowrap` y `ellipsis`; el panel
  conserva su `max-height` y su scroll.

## Plan de implementación

1. **Valores derivados.** Añadir `cardDescriptionCurrentLabel` y
   `positionDescriptionCurrentLabel` junto a las variantes de SPEC 22 y
   exponerlos en el `return` de `setup()`. Prueba manual: la etiqueta cambia al
   recorrer las variantes de una carta y de una posición.
2. **Plantilla.** Añadir la línea `.description-current-label` en las dos zonas,
   entre `.description-head` y `.description-text`. Prueba manual: aparece con
   una sola variante y con varias; las flechas siguen igual.
3. **Estilo.** Añadir la regla CSS compacta y comprobar que no tapa el texto ni
   rompe el panel en móvil. Prueba manual: carta con `description-extra` y
   posición con `description-alt`; el texto sigue siendo legible y scrolleable.
4. **Documentación.** Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y
   `PLAN.md`. Prueba manual: los documentos describen la etiqueta actual y
   aclaran que la copia no cambia.

## Criterios de aceptación

- [x] Una carta con solo `description` muestra `Al derecho` bajo el título y no
      muestra flechas.
- [x] Una carta con `description` y `description-extra` muestra `Al derecho` y
      cambia a `Datos` al usar las flechas; las flechas siguen visibles.
- [x] Al seleccionar la variante `description-inverted`, la etiqueta muestra
      `Invertida`.
- [x] Una posición con solo `description` muestra `Lectura principal` bajo el
      título y no muestra flechas.
- [x] Una posición con `description-alt` muestra `Lectura principal` y cambia a
      `Lectura alternativa` al usar las flechas.
- [x] La etiqueta actual está centrada, entre la cabecera y el texto, y no forma
      parte del párrafo de la descripción.
- [x] Una carta boca abajo o una posición sin descripción no muestran panel ni
      etiqueta.
- [x] La copia Markdown no cambia: sigue usando la variante principal y no
      añade una línea de etiqueta para la posición.
- [x] No se crea ni se modifica ninguna clave de `localStorage`.
- [x] Arranque por HTTP y `file://` sin errores de JavaScript; en `file://`
      solo los CORS esperados de los `fetch` externos.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` describen el cambio.
- [x] `specs/.spec-config.yml` no cambia.

## Decisiones

- **Sí:** mostrar la etiqueta debajo del título. No toca la rejilla de flechas,
  no alarga el título y funciona igual con una o varias variantes.
- **Sí:** mostrarla también con una sola variante. El objetivo es saber qué se
  está leyendo, no solo poder navegar entre variantes.
- **Sí:** reutilizar las etiquetas existentes de SPEC 22. No se inventa un
  segundo juego de nombres.
- **Sí:** dejarla dentro del panel con `role="status"`. El cambio de variante ya
  se anuncia; no hace falta otra región viva.
- **No:** ponerla inline con el título (`TÍTULO · ETIQUETA`). El título usa
  `ellipsis` y en móvil el conjunto se truncaría antes.
- **No:** ponerla encima del título. Parecería un antetítulo y competiría con el
  nombre de la carta o la posición.
- **No:** cambiar la copia para que siga la variante actual. SPEC 27 copia la
  variante principal por clave; mezclar ambas cosas merece su propio spec.
- **No:** persistir la variante actual. Sigue siendo un estado efímero que se
  reinicia al cambiar de carta o posición.
- **No:** eventos, bus, store o colas. Es un texto derivado y una línea de
  plantilla.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La etiqueta añade altura y reduce el espacio del texto | Estilo compacto, `max-height` existente y scroll del panel; probar en móvil. |
| La etiqueta actual se confunde con las etiquetas de anterior/siguiente | La actual va centrada debajo del título; las laterales siguen junto a las flechas. |
| Una etiqueta larga desborda en pantallas estrechas | `nowrap` + `ellipsis`; probar a 320 px. |
| El cambio se anuncia dos veces al lector de pantalla | La etiqueta vive en el mismo panel `aria-live`; no se añade otra región. |
| El usuario espera que la copia use la variante que está viendo | Documentar que la copia sigue usando `description`; el cambio de copia es otro spec. |

## Lo que **no** está en este spec

- Cambiar los nombres de las variantes o el contrato JSON.
- Cambiar la copia Markdown o hacer que siga la variante actual.
- Persistir la variante elegida.
- Cambiar las flechas, sus etiquetas o la condición que las muestra.
- Cambiar la visibilidad de las zonas, el modo enfoque o las capas.
- Añadir una capa, una ventana o un atajo nuevo.
- Añadir eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

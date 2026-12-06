# SPEC 22 — Variantes de descripción con control explícito

> **Estado:** Implementado
> **Depende de:** SPEC 10, SPEC 12, SPEC 13, SPEC 17
> **Fecha:** 2026-12-05
> **Objetivo:** Mostrar las descripciones asociadas de cada carta y posición y permitir recorrerlas con un control explícito, sin cambiar el contrato JSON ni persistir la variante visible.

## Por qué existe este spec

Los mazos y tiradas ya incluyen información que la interfaz no muestra:

- Cartas: `description`, `description-inverted` y `description-extra`.
- Posiciones: `description` y `description-alt`.

Convertir `description` en un array obligaría a migrar todos los JSON, perdería las etiquetas semánticas y haría menos legible el administrador. En su lugar, este spec construye un array derivado en memoria y mantiene el contrato actual.

El doble clic sobre la descripción choca con la selección de texto y el doble toque del navegador. Por eso el cambio de variante usa flechas explícitas a los lados, y el texto sigue siendo seleccionable.

## Alcance

**In:**

- Construir variantes derivadas para carta y posición con `{ key, label, text }`.
- Mostrar flechas anterior y siguiente en la cabecera de cada zona cuando haya más de una variante.
- Etiquetar cada flecha con el nombre de la variante a la que lleva.
- Ciclo circular en ambos sentidos; sin flechas si solo hay una variante.
- Reiniciar el índice al cambiar de carta, de posición o de pantalla.
- Validar `description-inverted`, `description-extra` y `description-alt` como strings opcionales.
- Copiar `description-alt` en `copySpread`.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Cambiar el JSON de cartas, posiciones, mazos o tiradas.
- Convertir `description` en array.
- Editar descripciones desde el administrador (SPEC 19).
- Renderizar Markdown, HTML o enlaces.
- Persistir la variante visible o el estado de la partida.
- Cambiar los gestos de zoom, pan, arrastre o doble toque.
- Añadir eventos, bus, store, colas o trabajadores.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

El contrato no cambia. Los campos siguen siendo opcionales y se conservan:

| Entidad | Campo | Uso |
| --- | --- | --- |
| Carta | `description` | Lectura al derecho. |
| Carta | `description-inverted` | Lectura invertida. |
| Carta | `description-extra` | Datos adicionales (elemento, astro, etc.). |
| Posición | `description` | Lectura principal. |
| Posición | `description-alt` | Lectura alternativa. |

Definiciones en código:

```js
const CARD_DESCRIPTION_VARIANTS = [
  { key: 'description', label: 'Al derecho' },
  { key: 'description-inverted', label: 'Invertida' },
  { key: 'description-extra', label: 'Datos' },
];

const POSITION_DESCRIPTION_VARIANTS = [
  { key: 'description', label: 'Lectura principal' },
  { key: 'description-alt', label: 'Lectura alternativa' },
];
```

Función pura:

```js
const buildDescriptionVariants = (entity, definitions) =>
  definitions
    .map(({ key, label }) => ({ key, label, text: entity?.[key]?.trim() ?? '' }))
    .filter((variant) => variant.text);
```

Reglas:

- Se omiten campos ausentes, vacíos o que no sean strings.
- El orden es el de la definición.
- No se normaliza el JSON ni se añaden campos.
- `description-inverted` y `description-extra` se validan como strings opcionales.
- `description-alt` se valida en la posición y se copia en `copySpread`.

## Interfaz

Cada zona de descripción conserva su estructura y añade una cabecera con el título y, si hay más de una variante, un control:

```html
<div class="description-head">
  <div v-if="canCycle" class="description-nav description-nav-prev">
    <button type="button" class="description-arrow" @click="previousVariant">‹</button>
    <span class="description-variant-label">Datos</span>
  </div>
  <div class="description-title">Título centrado</div>
  <div v-if="canCycle" class="description-nav description-nav-next">
    <span class="description-variant-label">Invertida</span>
    <button type="button" class="description-arrow" @click="nextVariant">›</button>
  </div>
</div>
<p class="description-text">Texto de la variante actual</p>
```

- La flecha izquierda retrocede y la derecha avanza; ambas hacen ciclo circular.
- Cada flecha muestra la etiqueta de la variante a la que lleva.
- Sin más de una variante, no se muestran flechas ni etiquetas.
- El título va centrado en la cabecera; las flechas quedan a los lados.
- El texto sigue siendo seleccionable; las flechas no lo son.
- Cada flecha tiene `aria-label` con la variante de destino.
- `role="status"` y `aria-live="polite"` siguen en la zona; el cambio de texto se anuncia.
- `touch-action: manipulation` en las flechas y `pointer-events: auto` en el panel.
- La variante visible no se persiste: al recargar se vuelve a la primera.

## Plan de implementación

1. **Contrato y normalización.** Añadir las definiciones y `buildDescriptionVariants`; validar los campos nuevos y copiar `description-alt` en `copySpread`. Prueba manual: los mazos y tiradas actuales pasan la validación; una descripción con tipo incorrecto se rechaza.
2. **Estado derivado.** Añadir índices, listas, variante actual, etiquetas anterior/siguiente y funciones de avance y retroceso para carta y posición; reiniciar al cambiar de entidad. Prueba manual: la carta muestra etiquetas y flechas, avanza a «Invertida» y «Datos» y vuelve a «Al derecho»; la posición alterna principal y alternativa.
3. **Interfaz.** Añadir la cabecera con título centrado, flechas a los lados y etiquetas; estilos y accesibilidad. Prueba manual: el texto sigue siendo seleccionable; las flechas avanzan y retroceden; sin variantes extra no aparece control.
4. **Documentación.** Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`. Prueba manual: buscar `description-inverted`, `description-extra` y `description-alt`.
5. **Verificación final.** HTTP y `file://`, móvil y escritorio, consola, `node --check`, `git diff --check` y `specs/.spec-config.yml`.

## Criterios de aceptación

- [x] El JSON de cartas y posiciones no cambia.
- [x] `description-inverted`, `description-extra` y `description-alt` se validan como strings opcionales.
- [x] `copySpread` conserva `description-alt`.
- [x] Una carta con tres descripciones muestra etiquetas y flechas y permite recorrer las tres.
- [x] Una posición con dos descripciones muestra etiquetas y flechas y permite recorrer las dos.
- [x] Una carta o posición con una sola descripción no muestra control.
- [x] El ciclo es circular y vuelve a la primera variante.
- [x] El título de la carta queda centrado entre las dos flechas.
- [x] Al cambiar de carta, de posición o de pantalla, el índice vuelve a la primera variante.
- [x] El texto sigue siendo seleccionable; el botón no interfiere con la selección.
- [x] Cada flecha tiene `aria-label` y la zona conserva `aria-live="polite"`.
- [x] La variante visible no se persiste.
- [x] No se usa `v-html`.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` describen el comportamiento.
- [x] No hay errores de JavaScript ni cambios en `specs/.spec-config.yml`.

## Decisiones

- **Sí:** fachada de variantes en memoria. Evita migrar el JSON y conserva etiquetas semánticas.
- **Sí:** flechas anterior/siguiente con etiqueta. No compiten con la selección de texto ni con el doble toque del navegador.
- **Sí:** título centrado y flechas a los lados. Da prioridad visual al nombre de la carta o posición.
- **Sí:** aplicar el patrón a carta y posición. Ambas ya tienen contenido alternativo.
- **Sí:** reiniciar al cambiar de entidad. La variante pertenece al contexto actual, no a una preferencia.
- **No:** convertir `description` en array. Rompería el contrato y perdería semántica.
- **No:** doble clic sobre el párrafo. El texto debe seguir siendo seleccionable y copiable.
- **No:** persistir la variante. No es una preferencia estable.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un índice antiguo queda fuera de rango al cambiar de carta | Reiniciar el índice al cambiar de entidad y acotarlo si cambia el número de variantes. |
| El botón cambia el texto mientras el usuario selecciona | El botón es independiente del párrafo y el texto conserva `user-select: text`. |
| `description-alt` se pierde al reiniciar la tirada | Copiarlo en `copySpread`. |
| Se anuncia demasiado con `aria-live` | Mantener `polite` y el botón con etiqueta clara; no usar `assertive`. |
| Una descripción llega con tipo incorrecto | Validar los campos nuevos y avisar sin registrar el recurso. |

## Lo que **no** está en este spec

- Editar o crear variantes desde el administrador.
- Cambiar el contrato de mazos, cartas o tiradas.
- Markdown, HTML, enlaces o imágenes dentro de las descripciones.
- Persistir la variante visible.
- Cambiar gestos, zoom, pan o doble toque.
- Eventos, bus, store, colas o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

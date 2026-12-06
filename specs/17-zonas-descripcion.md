# SPEC 17 — Zonas de descripción contextual

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 03, SPEC 06, SPEC 07, SPEC 08, SPEC 12, SPEC 13, SPEC 14, SPEC 15, SPEC 16, SPEC 18
> **Fecha:** 2026-12-05
> **Objetivo:** Añadir dos zonas de información contextual: una inferior con la descripción de la carta visible y otra superior con la descripción de la posición seleccionada en la pantalla de tiradas, sin interferir con los gestos, el zoom ni el pan.

> **Nota (SPEC 26):** la descripción de la cima usa el `faceUp` de la propia
> carta; el revelado de la franja (SPEC 25) sigue mandando en el mazo.

> **Nota (SPEC 22):** las zonas muestran variantes de descripción con flechas anterior/siguiente y etiquetas; el contrato sigue usando campos nombrados.

## Por qué existe este spec

El `README.md` ya describe la información contextual como parte del producto:

- Con la carta boca arriba, se muestra su significado.
- En la pantalla de la tirada, el usuario puede consultar información de la carta y de la tirada.

Sin embargo, el código solo representa esa información en el contrato (`card.description` y `spread.description`) y no la muestra. La franja superior actual de la pantalla del mazo es un esquema de la tirada, no una descripción; la barra de debug inferior es información interna, no contenido de producto.

Este spec separa dos fuentes que no deben mezclarse:

- **La carta:** qué carta es y qué significa. Va en la zona inferior.
- **La posición de la tirada:** qué representa esa posición dentro de la tirada. Va en la zona superior de la pantalla de tiradas.

La jerarquía resultante es coherente por pantalla:

| Pantalla | Zona superior | Zona inferior |
| --- | --- | --- |
| Mazo | Esquema de la tirada (sin cambios) | Descripción de la cima si está boca arriba |
| Tirada | Descripción de la posición seleccionada | Descripción de la carta seleccionada si está boca arriba |
| Administrador | — | — |

La franja superior del mazo y la zona superior de la tirada nunca coexisten: pertenecen a pantallas distintas.

## Alcance

**In:**

- Extender el contrato de posición con `description` opcional, validada como string.
- Copiar `description` en `copySpread` para que el estado activo de la tirada la conserve.
- Añadir descripciones de posición a las tiradas de producto en `public/spreads/`, empezando por `celtic-cross` y las variantes de `three-cards`. El fallback embebido es el onboarding definido en SPEC 18.
- Añadir selectores derivados para la carta visible y la posición seleccionada.
- Añadir una capa global de descripciones con:
  - Zona inferior de carta en la pantalla del mazo y en la pantalla de tiradas.
  - Zona superior de posición en la pantalla de tiradas.
- Añadir dos preferencias persistentes: `showCardDescription` y `showPositionDescription`, ambas con valor por defecto `true`.
- Añadir sus dos interruptores en «Ajustes» y restaurarlos con «Restaurar valores por defecto».
- Añadir estilos, comportamiento de scroll, selección de texto y accesibilidad.
- Dejar el CRUD futuro de mazos y tiradas en SPEC 19; la renumeración de la documentación se hace en SPEC 18.
- Actualizar `README.md`, `AGENTS.md`, `PLAN.md` y `KNOWLEDGE.md` al cerrar el spec.

**Fuera de alcance (para specs futuros):**

- Mostrar la descripción del mazo cuando la carta está boca abajo. El `README.md` lo menciona, pero no forma parte de esta petición.
- Editar, crear, importar o exportar descripciones desde el administrador. Pertenece al CRUD de SPEC 19.
- Renderizar Markdown, HTML o enlaces en las descripciones. Se muestran como texto plano.
- Cargar descripciones por HTTP de forma independiente o desde un servicio externo.
- Cambiar el contrato de cartas o el contenido de `public/decks/rws/deck.json`.
- Cambiar la franja superior del mazo, la barra de debug o el esquema de la tirada.
- Añadir eventos, bus, store, colas o trabajadores.
- Tests automatizados, toolchain o bundler.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

### Contrato de posición

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `name` | sí | string no vacío; dato visible en español |
| `description` | no | string; descripción de la posición dentro de la tirada |
| `location` | sí | objeto `{ x: number, y: number }`; relativo al centro de la tirada, en anchos de hueco |
| `rotation` | sí | número en grados: `0` vertical, `90` cruzada horizontal |

Ejemplo:

```json
{
  "name": "CORAZON",
  "description": "El centro de la consulta: la situación actual y lo que realmente importa.",
  "location": { "x": 0.0, "y": 0.0 },
  "rotation": 0
}
```

Convenciones:

- `description` es opcional: una tirada antigua o externa sin descripciones sigue siendo válida.
- No se normaliza ni se completa: si falta, la zona superior no se muestra.
- El texto debe ser plano, en español y describir la función de la posición, no el significado de una carta concreta.
- La descripción de posición no se duplica en el mazo ni en la carta; pertenece a la definición de la tirada.
- Los campos desconocidos se conservan, como hasta ahora.

### `validateSpread`

Añadir, junto a la validación de `name`:

```js
if (position.description !== undefined && typeof position.description !== 'string') {
  errors.push(`${label}.description debe ser un string`);
}
```

Se mantiene el mismo patrón que `spread.description` (`index.html:1638`) y `card.description` (`index.html:1533`).

### `copySpread`

La copia del estado debe conservar el campo nuevo:

```js
positions: definition.positions.map((position) => ({
  name: position.name,
  description: position.description,
  location: { ...position.location },
  rotation: position.rotation,
  card: null,
})),
```

Sin este cambio, `validateSpread` aceptaría la descripción pero `spread.value.positions` la perdería y la zona superior nunca tendría contenido.

### Datos que hay que completar

Las tiradas de producto viven solo en `public/spreads/`. SPEC 18 elimina `embeddedSpreads` y deja como único fixture embebido la tirada `onboarding`.

| Tirada | Posiciones |
| --- | --- |
| `celtic-cross` | `CORAZON`, `CRUZ`, `BASE`, `PASADO`, `CORONA`, `FUTURO`, `CONSULTANTE`, `AMBIENTE`, `DESEO`, `RESULTADO` |
| `three-cards` | `PRESENTE`, `PASADO`, `FUTURO` |
| `three-cards-*` | las posiciones que declare cada variante |

Hay que actualizar los JSON externos que se quieran usar con la zona superior. `celtic-cross` ya tiene descripciones; las variantes de `three-cards` también. El `three-cards.json` antiguo, si se conserva, debe recibir sus descripciones o quedar fuera de la lista de tiradas de producto.

Por `file://`, la zona superior funciona con la posición `QUIEN SOY` del onboarding de SPEC 18. Por HTTP, funciona con la tirada externa que se cargue.

### Preferencias persistidas

`DEFAULT_SETTINGS` pasa a incluir:

```js
const DEFAULT_SETTINGS = {
  version: 1,
  activeDeckId: DEFAULT_DECK_ID,
  activeSpreadId: DEFAULT_SPREAD_ID,
  defaultSpreadId: DEFAULT_SPREAD_ID,
  showDebugBar: true,
  showSpreadStrip: true,
  showCardDescription: true,
  showPositionDescription: true,
};
```

- `version: 1` no cambia.
- `readSettings()` acepta cada campo solo si es booleano.
- `writeSettings({ showCardDescription })` y `writeSettings({ showPositionDescription })` escriben solo el campo que cambia.
- `restoreDefaults` vuelve a `true` en ambos y borra la clave.
- Un valor ausente o inválido conserva el default.

### Selectores derivados

Se añaden dentro del `setup`, después de que existan `selectedPosition`, `isExiting`, `outgoingCard`, `outgoingFaceUp`, `activeScreen` y las preferencias.

```js
// Carta cuya descripción inferior debe mostrarse, o null.
const cardDescriptionCard = computed(() => {
  if (activeScreen.value === 'admin') return null;

  if (activeScreen.value === 'spreads') {
    const selected = selectedPosition.value;
    return selected?.card?.faceUp ? selected.card : null;
  }

  // Pantalla del mazo: no perseguir el ciclo del barajado.
  if (isShuffling.value) return null;

  const card = isExiting.value ? outgoingCard.value : topCard.value;
  const cardIsFaceUp = isExiting.value ? outgoingFaceUp.value : faceUp.value;
  return cardIsFaceUp && card ? card : null;
});

const cardDescriptionText = computed(() =>
  cardDescriptionCard.value?.description?.trim() ?? '');

// Posición seleccionada cuya descripción superior debe mostrarse, o null.
const positionDescription = computed(() => {
  if (activeScreen.value !== 'spreads') return null;
  if (!showPositionDescription.value) return null;
  return selectedPosition.value ?? null;
});

const positionDescriptionText = computed(() =>
  positionDescription.value?.description?.trim() ?? '');

const positionDescriptionTitle = computed(() => {
  const position = positionDescription.value;
  if (!position) return '';
  const index = spread.value.positions.indexOf(position) + 1;
  return `${index}. ${position.name}`;
});
```

Reglas:

- La zona inferior de la tirada depende de `selectedPosition.card.faceUp`. Una carta boca abajo no muestra descripción.
- La zona superior de la tirada depende solo de `selectedPosition`. Se muestra aunque el hueco esté vacío o la carta esté boca abajo.
- La zona superior no existe fuera de la pantalla de tiradas.
- La zona inferior del mazo usa `faceUp`, no `flipAngle`: representa una orientación estable, no cada fotograma del volteo.
- Durante `isExiting` se usa la carta saliente y su orientación (`outgoingCard`, `outgoingFaceUp`) para que la descripción no cambie de golpe mientras la carta aún se ve.
- Durante `isShuffling` se oculta la zona inferior del mazo para evitar cambios cada ~100 ms y ruido en el lector de pantalla.
- Si la descripción está ausente o vacía, la zona correspondiente no se renderiza.
- No se usa `v-html`: las descripciones son datos externos y se interpolan como texto.

### Regla de visibilidad

| Situación | Zona superior de posición | Zona inferior de carta |
| --- | --- | --- |
| Mazo, cima boca abajo | No aplica | No |
| Mazo, cima boca arriba | No aplica | Sí |
| Mazo, carta saliendo | No aplica | Sí, la saliente |
| Mazo, barajando | No aplica | No |
| Mazo, mazo vacío | No aplica | No |
| Tirada, hueco seleccionado vacío | Sí, si tiene descripción | No |
| Tirada, posición seleccionada con carta boca abajo | Sí | No |
| Tirada, posición seleccionada con carta boca arriba | Sí | Sí |
| Tirada, sin selección | No | No |
| Administrador | No | No |
| Carta o posición sin descripción | No | No |

## Interfaz

### Capa de descripciones

Las dos zonas viven en una capa global, fuera de `.spreads-screen`, para no interferir con los manejadores de gestos de la pantalla de tiradas: `onWheel`, `onPointerDown`, `onPointerMove` y `onPointerUp`. Si los paneles estuvieran dentro de la pantalla, habría que excluirlos también del zoom y del pan, como ya se hace con los botones de esquina.

```html
<div class="description-layer">
  <aside
    v-if="positionDescriptionText"
    class="position-description"
    role="status"
    aria-live="polite">
    <div class="description-title">{{ positionDescriptionTitle }}</div>
    <p class="description-text">{{ positionDescriptionText }}</p>
  </aside>

  <aside
    v-if="cardDescriptionText"
    class="card-description"
    :class="{ 'above-debug': activeScreen === 'deck' && showDebugBar }"
    role="status"
    aria-live="polite">
    <div class="description-title">{{ cardDescriptionCard.name }}</div>
    <p class="description-text">{{ cardDescriptionText }}</p>
  </aside>
</div>
```

```css
.description-layer {
  position: fixed;
  inset: 0;
  z-index: 35;
  pointer-events: none;
}

.position-description,
.card-description {
  pointer-events: auto;
}
```

### Zona inferior de carta

- `position: fixed`, `left: 0`, `right: 0`, `bottom: 0`.
- Ancho completo, fondo tenue, texto claro.
- `max-height: 22dvh`, `overflow-y: auto`.
- `user-select: text`, `touch-action: pan-y`.
- `z-index: 35`.
- En la pantalla del mazo, si la barra de debug está visible, `.above-debug` la desplaza por encima de ella con `bottom: 34px`.
- En la pantalla de tiradas queda en el borde inferior; la barra de debug no se ve allí por su `z-index: 20`.
- El título es el nombre de la carta.
- El texto se muestra con `white-space: pre-line` para respetar posibles saltos de línea.

### Zona superior de posición

- `position: fixed`, centrada horizontalmente.
- `top: 64px` para dejar libres los botones «← Mazo» y «⚙ Admin», que ocupan la franja superior.
- `width: min(680px, calc(100vw - 32px))`.
- `max-height: 18dvh`, `overflow-y: auto`.
- Fondo más opaco y esquinas redondeadas, como tarjeta informativa.
- El título incluye el número de orden y el nombre: `2. CRUZ`.
- No se muestra en la pantalla del mazo ni en el administrador.

### Orden de capas

| Elemento | `z-index` |
| --- | --- |
| Puntero | 10 |
| Franja superior del mazo / barra de debug | 20 |
| Pantalla de tiradas | 30 |
| Capa de descripciones | 35 |
| Feedback de gesto | 36 |
| Administrador | 40 |

> **Nota (SPEC 24):** el feedback de gesto (cuadrantes, semicírculos y
> puntero arrastrado) ocupa la capa 36, por encima de las descripciones y por
> debajo del administrador; la escala vigente vive en `:root` como tokens
> `--z-*`.

### Accesibilidad

- Ambas zonas llevan `role="status"` y `aria-live="polite"`.
- El texto es seleccionable y copiable.
- No se usa `aria-live="assertive"`: los cambios no son urgentes.
- La zona inferior del mazo se oculta durante el barajado para no anunciar decenas de cartas.
- Si dos regiones `aria-live` resultan verbosas al seleccionar una carta boca arriba, se puede dejar `aria-live` solo en la zona inferior y convertir la superior en texto estático. La decisión final se validará en la prueba manual.
- No hay controles interactivos dentro de las zonas; solo texto y scroll.

## Plan de implementación

1. **Contrato y copia.** Añadir `position.description` a `validateSpread` y copiarla en `copySpread`. Prueba manual: una tirada con `description` en una posición pasa la validación; tras `changeSpread`, la descripción sigue en `spread.value.positions`; una descripción numérica se rechaza con aviso.
2. **Contenido de las tiradas.** Completar las descripciones en los JSON externos de producto. Prueba manual: las posiciones de `celtic-cross` y de las variantes de `three-cards` tienen descripción; el JSON del administrador las muestra; `parseSpread` acepta los archivos; por `file://` la zona superior funciona con `QUIEN SOY` del onboarding.
3. **Zona inferior del mazo.** Añadir `cardDescriptionCard` y `cardDescriptionText`, la capa de descripciones y el CSS de `.card-description`. Prueba manual: con la cima boca arriba se ve la descripción; boca abajo desaparece; al navegar cambia con la nueva cima; al barajar no parpadea; con la barra de debug visible no se solapan; con el mazo vacío no aparece.
4. **Zonas de la tirada.** Añadir `positionDescription`, `positionDescriptionText`, `positionDescriptionTitle` y el bloque `.position-description`. Prueba manual: seleccionar un hueco vacío muestra la descripción de la posición; seleccionar una carta boca abajo muestra la posición y no la carta; voltearla a cara muestra ambas; deseleccionar oculta ambas; con el administrador abierto no se ve ninguna.
5. **Ajustes y persistencia.** Añadir los dos booleanos a `DEFAULT_SETTINGS`, lectura, setters, interruptores y restauración. Prueba manual: cada interruptor oculta su zona al instante; el cambio persiste tras recargar; «Restaurar valores por defecto» vuelve a mostrar ambas y borra la clave; un JSON antiguo sin los campos arranca con ambas visibles.
6. **Documentación y numeración.** Actualizar `README.md`, `AGENTS.md`, `PLAN.md` y `KNOWLEDGE.md`. El CRUD futuro queda en SPEC 19; la renumeración de referencias se hace en SPEC 18. Prueba manual: buscar `SPEC 17` y comprobar que apunta a este spec; buscar `SPEC 18` y comprobar que apunta al onboarding; buscar `SPEC 19` y comprobar que apunta al CRUD; buscar `showCardDescription`, `showPositionDescription` y `position.description` en la documentación.
7. **Verificación final.** Recorrer las tres pantallas por HTTP y por `file://`; probar móvil y escritorio; comprobar que no hay errores en consola; revisar que no se ha tocado `specs/.spec-config.yml`.

## Criterios de aceptación

- [x] `validateSpread` acepta `position.description` como string opcional y rechaza valores no string.
- [x] `copySpread` conserva `description` en cada posición del estado activo.
- [x] Las posiciones de `celtic-cross` y de las variantes de `three-cards` tienen una descripción no vacía en sus JSON externos.
- [x] Por `file://`, la posición `QUIEN SOY` del onboarding de SPEC 18 muestra su descripción en la zona superior.
- [x] Con la cima del mazo boca arriba, la zona inferior muestra el nombre y la descripción de la carta.
- [x] Con la cima boca abajo, la zona inferior no se muestra.
- [x] Durante el barajado la zona inferior del mazo no parpadea ni cambia de carta.
- [x] Con una carta saliendo de pantalla, la zona inferior mantiene la carta saliente y su orientación.
- [x] En la tirada, seleccionar una posición con carta boca arriba muestra la posición arriba y la carta abajo.
- [x] En la tirada, seleccionar una posición con carta boca abajo muestra solo la posición.
- [x] En la tirada, seleccionar un hueco vacío con descripción muestra solo la posición.
- [x] Sin selección, no se muestra ninguna zona de la tirada.
- [x] Al deseleccionar o al reiniciar la tirada, las zonas desaparecen.
- [x] En el administrador no se muestra ninguna de las dos zonas.
- [x] La zona superior no aparece en la pantalla del mazo.
- [x] La zona inferior respeta la barra de debug cuando está visible y no se solapa con ella.
- [x] La capa de descripciones no bloquea el zoom, el pan ni los dobles toques fuera de los paneles.
- [x] Las descripciones largas hacen scroll dentro de su zona y no desbordan la pantalla.
- [x] `showCardDescription` y `showPositionDescription` existen, valen `true` por defecto, persisten y se restauran.
- [x] `version: 1` y la clave `tarot:settings:v1` no cambian.
- [x] Las zonas usan `role="status"`, `aria-live="polite"` y no usan `v-html`.
- [x] No se añaden eventos, bus, store ni colas.
- [x] El CRUD futuro queda referenciado como SPEC 19 en `README.md`, `AGENTS.md`, `PLAN.md`, SPEC 15 y SPEC 16.
- [x] No hay errores en la consola del navegador.
- [x] Los identificadores están en inglés; comentarios, textos de interfaz y descripciones, en español.

## Decisiones

- **Sí:** dos zonas con responsabilidades distintas. Arriba, la posición; abajo, la carta. Evita mezclar el significado de la carta con el papel de la posición.
- **Sí:** `position.description` dentro del contrato de tirada. Es contenido estático de la posición y no debe duplicarse en cada mazo ni en cada carta.
- **Sí:** mantener las tiradas de producto solo en `public/spreads/`. SPEC 18 elimina `embeddedSpreads` y deja el onboarding como único fallback offline.
- **Sí:** mostrar la zona superior aunque el hueco esté vacío o la carta esté boca abajo. La posición se puede consultar antes de colocar o revelar la carta.
- **Sí:** una capa global de descripciones fuera de `.spreads-screen`. Evita tocar `onWheel`, `onPointerDown` y el resto de la lógica de gestos.
- **Sí:** `faceUp` y no `flipAngle` en la zona inferior. La descripción representa una orientación estable, no un volteo a medias.
- **Sí:** usar `outgoingCard` y `outgoingFaceUp` durante la salida. La zona no cambia de carta antes de que la anterior termine de salir.
- **Sí:** ocultar la zona inferior durante el barajado. La cima cambia cada ~100 ms y la información sería ilegible.
- **Sí:** dos toggles independientes. La zona inferior también se usa en el mazo; la superior solo en la tirada. En móvil puede interesar ocultar una sin la otra.
- **Sí:** mantener `version: 1`. La lectura tolerante ignora campos ausentes sin migración.
- **Sí:** el CRUD queda en SPEC 19. Este spec ocupa el 17 y SPEC 18 el onboarding; las referencias existentes deben dejar de apuntar al CRUD.
- **No:** mostrar la descripción del mazo cuando la carta está boca abajo. El `README.md` lo menciona, pero queda para otro spec.
- **No:** renderizar Markdown o HTML. Las descripciones se muestran como texto plano.
- **No:** cargar descripciones de forma asíncrona. Ya vienen en el dato de la tirada.
- **No:** EventBus, store, colas o trabajadores. El estado derivado con `computed` cubre el caso.
- **No:** editar descripciones desde el administrador. Pertenece a SPEC 19.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `copySpread` no copia `description` y la zona superior queda vacía | Añadir el campo al mapeo y comprobar `spread.value.positions` después de un reinicio. |
| Se actualizan solo los JSON externos y el arranque por `file://` usa el onboarding | Es el comportamiento esperado de SPEC 18: sin red solo está el onboarding. |
| `three-cards.json` antiguo se queda sin descripciones | Actualizarlo o retirarlo de las tiradas de producto. |
| Una descripción se confunde con el significado de una carta concreta | Redactar en términos de la función de la posición; evitar nombres de cartas y predicciones. |
| La zona superior tapa cartas o los botones en móvil | `top: 64px`, `max-height: 18dvh`, scroll y toggle independiente. |
| La zona inferior tapa la barra de debug | Clase `.above-debug` con `bottom: 34px` cuando ambas están visibles en la pantalla del mazo. |
| Las zonas bloquean el zoom o el pan de la tirada | Capa externa con `pointer-events: none`; solo los paneles capturan punteros. |
| Dos regiones `aria-live` anuncian demasiado al seleccionar una carta boca arriba | Validar en lector de pantalla; si molesta, dejar `aria-live` solo en la zona inferior. |
| Una descripción larga desborda la pantalla | `max-height` y `overflow-y: auto` en ambas zonas. |
| La zona inferior cambia durante el barajado | Ocultarla mientras `isShuffling` y volver a mostrarla al soltar. |
| `selectedPosition` apunta a una posición de una tirada anterior | `restartGame` ya limpia `selectedPosition`; no añadir estado nuevo. |
| Cambiar la versión de preferencias borra los valores guardados | Mantener `version: 1`; los campos nuevos se leen solo si son booleanos. |
| Las referencias al CRUD siguen diciendo SPEC 17 | Buscar `SPEC 17` y actualizar `README.md`, `AGENTS.md`, `PLAN.md`, SPEC 15 y SPEC 16 a SPEC 19. |

## Lo que **no** está en este spec

- Mostrar la descripción del mazo con la carta boca abajo.
- Editar, crear, importar o exportar tiradas o descripciones desde el administrador.
- Renderizar Markdown, HTML, enlaces o imágenes dentro de las descripciones.
- Cargar descripciones desde una fuente remota o asíncrona.
- Cambiar el contrato de cartas, `public/decks/rws/deck.json` o el arte del mazo.
- Cambiar la franja superior del mazo, la barra de debug o el esquema de la tirada.
- Añadir eventos, bus, store, colas o trabajadores.
- Tests automatizados, toolchain o bundler.
- Cambios en `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

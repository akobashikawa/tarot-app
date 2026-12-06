# SPEC 18 — Datos de arranque y onboarding

> **Estado:** Implementado
> **Depende de:** SPEC 12, SPEC 13, SPEC 15, SPEC 16
> **Fecha:** 2026-12-05
> **Objetivo:** Sacar de `public/index.html` los datos de producto (`celtic-cross`, `three-cards*`, `french` y `rws`) y dejar como único fixture embebido un par mínimo de onboarding: un mazo de una carta y una tirada de una posición, ambos guardados como islas JSON y usados como respaldo por `file://`.
>
> **Nota (SPEC 20):** la cadena de arranque ya no lee `defaultSpreadId`; pasa de la tirada activa a `DEFAULT_SPREAD_ID` y al onboarding.

## Por qué existe este spec

Hoy conviven dos fuentes para las mismas tiradas:

- `embeddedSpreads` en `public/index.html`, con `three-cards` y `celtic-cross`.
- `public/spreads/three-cards.json` y `public/spreads/celtic-cross.json`.

La copia embebida compite con la externa y se desincroniza: el arranque normal de `celtic-cross` usa la definición embebida, así que actualizar solo el JSON externo no cambia lo que ve el usuario. Con las descripciones de posición de SPEC 17, esa duplicación sería todavía más visible.

La app necesita arrancar por `file://` sin red y sin build. Por eso no se pueden eliminar todos los datos embebidos: hace falta al menos una tirada y un mazo de respaldo. La solución es reducir ese respaldo a un **fixture de onboarding**, separado de los datos de producto y guardado como dato, no como código.

El onboarding también sirve como primera experiencia: una carta llamada «Virtual Tarot» y una posición llamada «Quien soy» permiten probar el volteo, la colocación, la descripción de carta y la descripción de posición con el mínimo contenido posible.

## Alcance

**In:**

- Exportar la baraja francesa a `public/decks/french/deck.json` y eliminar su bloque incrustado de `public/index.html`.
- Sustituir `#built-in-deck` por una isla JSON de onboarding con un mazo de una sola carta.
- Sustituir `embeddedSpreads` por una isla JSON de onboarding con una tirada de una sola posición.
- Parsear ambas islas con `parseDeck` y `parseSpread`, igual que el resto de recursos.
- Inicializar `availableDecks` y `availableSpreads` con esos dos fixtures.
- Añadir `ONBOARDING_DECK_ID = 'onboarding'` y `ONBOARDING_SPREAD_ID = 'onboarding'`.
- Añadir el onboarding como último eslabón de las cadenas de arranque de mazo y tirada.
- Mantener `DEFAULT_DECK_ID = 'rws'` y `DEFAULT_SPREAD_ID = 'celtic-cross'` para el arranque por HTTP.
- Verificar que por `file://` la app arranca con el onboarding y que por HTTP sigue arrancando con `rws` y `celtic-cross`.
- Actualizar `README.md`, `AGENTS.md`, `PLAN.md` y `KNOWLEDGE.md`.
- Renumerar el CRUD futuro de mazos y tiradas de SPEC 17 a SPEC 19 en `README.md`, `AGENTS.md`, `PLAN.md`, `specs/15-administrador-general.md` y `specs/16-renombrar-zona-debug.md`.
- Ajustar SPEC 17: ya no debe pedir descripciones en definiciones embebidas de producto; su fallback es este onboarding y las tiradas de producto son solo externas.

**Fuera de alcance (para specs futuros):**

- Onboarding de varias cartas o varias posiciones.
- Tutorial interactivo, globos, pasos guiados o primera ejecución obligatoria.
- Descubrimiento automático de `public/spreads/` o `public/decks/`.
- Selector de tiradas o mazos en la interfaz.
- CRUD de mazos y tiradas (SPEC 19).
- Mostrar `description-alt`, `description-inverted` o `description-extra`; por ahora solo se usa `description`.
- Cambiar los contratos de mazo o de tirada.
- Cambiar las zonas de descripción de SPEC 17.
- Tests automatizados, toolchain o bundler.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

### Mazo de onboarding

```json
{
  "id": "onboarding",
  "name": "VIRTUAL TAROT",
  "description": "Mazo de bienvenida para aprender los gestos básicos de la aplicación.",
  "cards": [
    {
      "id": "virtual-tarot",
      "name": "VIRTUAL TAROT",
      "symbol": "✦",
      "description": "La carta de bienvenida. Voltea la carta, colócala en la tirada y lee su descripción para conocer cómo funciona la aplicación."
    }
  ]
}
```

Convenciones:

- Una sola carta: el mazo cumple el contrato (`cards` no vacío) y no necesita imágenes.
- Sin `backImage`: el dorso usa el degradado y el borde actuales.
- `symbol` permite que la cara se vea sin depender de archivos.
- El id `onboarding` no debe existir en `public/decks/onboarding/`; el fixture vive solo en la isla JSON.

### Tirada de onboarding

```json
{
  "id": "onboarding",
  "name": "PRIMEROS PASOS",
  "description": "Una sola posición para empezar: quién eres en este momento.",
  "location": { "x": 0, "y": 0 },
  "positions": [
    {
      "name": "QUIEN SOY",
      "description": "El punto de partida. Aquí puedes colocar la carta de bienvenida y leer qué te dice en este momento.",
      "location": { "x": 0, "y": 0 },
      "rotation": 0
    }
  ]
}
```

Convenciones:

- Una sola posición: el hueco queda centrado y el ajuste de vista la encaja sin zoom extra.
- Sin rotación: no hay posición cruzada.
- `QUIEN SOY` sigue el estilo de los nombres de posición existentes, en mayúsculas y sin tildes.
- La descripción de la posición es la que verá SPEC 17 en la zona superior.

### Islas JSON

En `public/index.html`:

```html
<script type="application/json" id="built-in-onboarding-deck">
{ ...mazo... }
</script>

<script type="application/json" id="built-in-onboarding-spread">
{ ...tirada... }
</script>
```

En el script principal:

```js
const builtInDeck = (() => {
  const raw = document.getElementById('built-in-onboarding-deck')?.textContent ?? '';
  try {
    return parseDeck(raw);
  } catch (err) {
    throw new Error(`Mazo de onboarding inválido: ${err.message}`);
  }
})();

const builtInSpread = (() => {
  const raw = document.getElementById('built-in-onboarding-spread')?.textContent ?? '';
  try {
    return parseSpread(raw);
  } catch (err) {
    throw new Error(`Tirada de onboarding inválida: ${err.message}`);
  }
})();

const availableDecks = ref([builtInDeck]);
const availableSpreads = ref([builtInSpread]);
```

No se crea un array `embeddedSpreads`: el onboarding es la única definición embebida y se referencia directamente.

### Constantes y arranque

```js
const DEFAULT_DECK_ID = 'rws';
const DEFAULT_SPREAD_ID = 'celtic-cross';
const ONBOARDING_DECK_ID = 'onboarding';
const ONBOARDING_SPREAD_ID = 'onboarding';
```

Cadena de arranque:

```js
const deckIds = uniqueIds([
  getRequestedDeckId(),
  initialSettings.activeDeckId,
  DEFAULT_DECK_ID,
  ONBOARDING_DECK_ID,
]);

const spreadIds = uniqueIds([
  getRequestedSpreadId(),
  initialSettings.activeSpreadId,
  initialSettings.defaultSpreadId,
  DEFAULT_SPREAD_ID,
  ONBOARDING_SPREAD_ID,
]);
```

Comportamiento:

| Contexto | Mazo activo | Tirada activa |
| --- | --- | --- |
| HTTP, primera visita | `rws` externo | `celtic-cross` externo |
| HTTP con preferencias válidas | el persistido | la persistida |
| `file://` | `onboarding` | `onboarding` |
| HTTP sin red | `onboarding` tras fallar `rws` | `onboarding` tras fallar `celtic-cross` |
| `restoreDefaults` por HTTP | `rws` | `celtic-cross` |
| `restoreDefaults` por `file://` | `onboarding` | `onboarding` |

Notas:

- `currentDeckId` y `spread` se inicializan con el onboarding antes del arranque asíncrono; la cadena los reemplaza si encuentra recursos externos.
- `getSpreadDefinition()` sigue cayendo a `availableSpreads[0]`, que ahora es el onboarding.
- El administrador lista solo los recursos registrados. Por HTTP se registran `rws` y `celtic-cross`; las demás tiradas de `public/spreads/` no aparecen solas y deben cargarse por id, como hasta ahora.
- Por `file://` el administrador solo lista el onboarding; «Cargar por id» de un recurso externo falla con aviso, que es el comportamiento esperado sin red.

### Migración de la baraja francesa

`public/decks/french/deck.json` contiene las 52 cartas de la baraja francesa con `id`, `name` y `symbol`, sin imágenes. Se obtiene del bloque `#built-in-deck` actual.

Ese bloque se elimina de `public/index.html`; la baraja francesa deja de ser el respaldo offline. Por HTTP sigue disponible como `?deck=french` o mediante «Cargar por id» en el administrador.

## Plan de implementación

1. **Exportar la baraja francesa.** Verificar que `public/decks/french/deck.json` contiene las 52 cartas con sus nombres y símbolos y que pasa `parseDeck`. Prueba manual: por HTTP, `?deck=french` carga la baraja; por `file://` no se intenta.
2. **Crear las islas de onboarding.** Añadir los bloques `built-in-onboarding-deck` y `built-in-onboarding-spread`; sustituir las lecturas de `#built-in-deck` y `embeddedSpreads`; inicializar `availableDecks` y `availableSpreads` con un solo elemento cada una. Prueba manual: por `file://`, la app arranca con el mazo de una carta y la tirada de una posición; el administrador muestra ambos.
3. **Arranque y fallback.** Añadir las constantes de onboarding y los ids al final de las cadenas de `bootDeck` y `bootSpread`. Prueba manual: por HTTP sigue arrancando `rws` y `celtic-cross`; con `?spread=unknown` y `?deck=unknown` cae al siguiente recurso de la cadena (el default por HTTP o el onboarding si no hay red); por `file://` arranca directamente con el onboarding.
4. **Eliminar datos de producto del HTML.** Borrar el bloque `#built-in-deck` de la baraja francesa y el array `embeddedSpreads`; comprobar que no quedan definiciones de `three-cards` ni `celtic-cross` en `public/index.html`. Prueba manual: las tiradas de producto solo se cargan desde `public/spreads/`.
5. **Documentación y numeración.** Actualizar `README.md`, `AGENTS.md`, `PLAN.md` y `KNOWLEDGE.md`; reescribir las referencias al CRUD de SPEC 17 a SPEC 19 en `README.md`, `AGENTS.md`, `PLAN.md`, `specs/15-administrador-general.md` y `specs/16-renombrar-zona-debug.md`; ajustar SPEC 17 para que dependa de este spec y no pida descripciones embebidas de producto.
6. **Verificación final.** Probar por HTTP y por `file://`; comprobar que no hay errores en consola; revisar que `public/index.html` no contiene datos de producto y que `specs/.spec-config.yml` no se ha tocado.

## Criterios de aceptación

- [x] `public/decks/french/deck.json` existe con las 52 cartas, sin imágenes y con el mismo contenido que el bloque incrustado anterior.
- [x] `public/index.html` ya no contiene la baraja francesa incrustada.
- [x] `public/index.html` ya no contiene `embeddedSpreads` ni definiciones de `three-cards` o `celtic-cross`.
- [x] Existen las islas `built-in-onboarding-deck` y `built-in-onboarding-spread` y pasan `parseDeck` / `parseSpread`.
- [x] `availableDecks` y `availableSpreads` arrancan con un único elemento de onboarding.
- [x] El mazo de onboarding tiene una sola carta, `VIRTUAL TAROT`, con descripción y símbolo.
- [x] La tirada de onboarding tiene una sola posición, `QUIEN SOY`, con descripción.
- [x] Por HTTP, la app sigue arrancando con `rws` y `celtic-cross` externos.
- [x] Por `file://`, la app arranca con el onboarding sin errores.
- [x] Si `?spread` o `?deck` piden un id inexistente, se avisa y la cadena continúa con el default o, si no hay red, con el onboarding.
- [x] `restoreDefaults` usa `rws`/`celtic-cross` por HTTP y el onboarding por `file://`.
- [x] El administrador muestra el onboarding y los recursos registrados; no descubre carpetas.
- [x] Las tiradas de producto (`celtic-cross`, `three-cards*`) solo existen en `public/spreads/`.
- [x] El CRUD futuro queda referenciado como SPEC 19 en `README.md`, `AGENTS.md`, `PLAN.md`, SPEC 15 y SPEC 16.
- [x] SPEC 17 ya no pide actualizar definiciones embebidas de producto.
- [x] No hay errores en la consola del navegador.
- [x] Los identificadores están en inglés; los datos visibles, en español.

## Decisiones

- **Sí:** onboarding de una sola carta y una sola posición. Es el mínimo que permite probar volteo, colocación, descripción de carta y descripción de posición, y mantiene el arranque simple.
- **Sí:** el onboarding es el único fixture embebido. Los datos de producto viven en `public/`.
- **Sí:** islas JSON en lugar de objetos JS. La data sigue en el HTML por la limitación de `file://`, pero separada del código y validada con el mismo contrato.
- **Sí:** `DEFAULT_DECK_ID = 'rws'` y `DEFAULT_SPREAD_ID = 'celtic-cross'` se mantienen. El onboarding es respaldo y recurso de aprendizaje, no el default de producto por HTTP.
- **Sí:** añadir `ONBOARDING_DECK_ID` y `ONBOARDING_SPREAD_ID` al final de las cadenas de arranque. Deja explícito el fallback y evita depender de que el estado inicial ya sea el onboarding.
- **Sí:** exportar la baraja francesa a `public/decks/french/deck.json`. Conserva el mazo como recurso externo y elimina su bloque del HTML.
- **Sí:** renumerar el CRUD a SPEC 19. El 17 son las descripciones y el 18 el onboarding.
- **No:** onboarding de varias cartas o posiciones por ahora. Se puede ampliar en otro spec cuando el flujo de primera ejecución exista.
- **No:** primera ejecución obligatoria o tutorial interactivo. El onboarding es un recurso disponible y el fallback offline.
- **No:** descubrimiento automático de carpetas o manifiesto. El administrador sigue cargando por id.
- **No:** mostrar `description-alt`, `description-inverted` o `description-extra` en este spec.
- **No:** EventBus, store, colas o trabajadores. El arranque sigue siendo una cadena de ids.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `availableSpreads` vacío rompe la inicialización de `spread` | Mantener siempre el onboarding como único elemento embebido; no vaciar el array. |
| El onboarding de una carta deja el mazo vacío tras colocarla | Es el comportamiento esperado; recargar o restaurar vuelve a empezar. |
| Por `file://` el usuario espera `rws` o `celtic-cross` y ve el onboarding | Documentar que sin HTTP solo están disponibles los fixtures embebidos; el resto requiere red. |
| El bloque embebido de onboarding se rompe y la app no arranca | Se parsea al inicio con `parseDeck` / `parseSpread`; un error debe detener el arranque con mensaje claro. |
| Quedan restos de la baraja francesa o de `embeddedSpreads` en el HTML | Auditar `built-in-deck`, `embeddedSpreads`, `three-cards` y `celtic-cross` en `public/index.html`. |
| El id `onboarding` choca con un archivo externo | No crear `public/decks/onboarding/` ni `public/spreads/onboarding.json`; el fixture es solo embebido. |
| `restoreDefaults` intenta cargar recursos externos por `file://` | Mantener la guardia de protocolo actual y caer a `availableDecks[0]` / `availableSpreads[0]`. |
| Las referencias al CRUD siguen diciendo SPEC 17 | Buscar `SPEC 17` y actualizar README, AGENTS, PLAN, SPEC 15, SPEC 16 y SPEC 17 a SPEC 19. |
| SPEC 17 sigue pidiendo descripciones embebidas de `celtic-cross` | Ajustar SPEC 17 para que las tiradas de producto sean solo externas y el fallback sea el onboarding. |

## Lo que **no** está en este spec

- Onboarding de varias cartas o posiciones.
- Tutorial interactivo o primera ejecución obligatoria.
- Descubrimiento automático de tiradas o mazos.
- Selector de recursos en la interfaz.
- CRUD de mazos y tiradas (SPEC 19).
- Zonas de descripción de SPEC 17.
- Mostrar campos de descripción alternativos.
- Cambios en los contratos de mazo o de tirada.
- Tests automatizados, toolchain o bundler.
- Cambios en `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

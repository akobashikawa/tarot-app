# SPEC 27 — Copiar la lectura como Markdown

> **Estado:** Implementado
> **Depende de:** SPEC 06, SPEC 13, SPEC 17, SPEC 22, SPEC 26
> **Fecha:** 2026-12-06
> **Objetivo:** Copiar la lectura actual de la tirada al portapapeles como Markdown legible, con un botón en la pantalla de tiradas y sin persistir nada.

## Por qué existe este spec

Guardar, exportar e importar lecturas es un objetivo mayor que mezcla
persistencia, versionado de datos y validación de archivos ajenos. Este spec
recorta el primer paso útil: **copiar** la lectura actual para que el usuario la
pegue en un editor o en un prompt de IA.

El corte no es solo una simplificación: obliga a definir el contrato Markdown
de una lectura, que después reutilizarán la persistencia, la exportación y la
importación. No se añade ninguna clave en `localStorage`, ningún formato nuevo
de partida y ninguna pantalla de historial.

La copia refleja lo que está visible en la tirada: la variante principal de cada
descripción, la lectura alternativa de la posición como referencia, el nombre
de las cartas boca arriba y una marca explícita para las cartas que siguen boca
abajo.

## Alcance

**In:**

- Añadir un botón `📋 Copiar` en la pantalla de tiradas, en el grupo de acciones
  de la esquina superior derecha, junto a `⚙ Admin`.
- Añadir `formatReadingMarkdown`, una función pura que recibe el mazo, la tirada
  y la fecha, y devuelve el Markdown.
- Añadir `formatReadingDate` para el título, en hora local con formato
  `YYYY-MM-DD HH:mm`.
- Incluir el nombre y el id del mazo y de la tirada como metadatos.
- Incluir todas las posiciones de la tirada, en orden, con su número y nombre.
- Copiar la descripción principal de cada posición (`description`). Si no
  existe, `—`.
- Copiar las cartas boca arriba con su nombre, la etiqueta de la variante
  principal (`Al derecho`) y su descripción.
- Copiar los datos extra de la carta (`description-extra`) en una línea aparte
  entre corchetes, con el prefijo `[Datos: ...]`.
- Copiar la lectura alternativa de la posición (`description-alt`) en una línea
  aparte entre corchetes, con el prefijo `[Alternativa: ...]`.
- Copiar las cartas boca abajo como `(boca abajo, sin revelar)`, sin nombre ni
  descripción.
- Copiar las posiciones vacías como `**Carta:** —`.
- Deshabilitar el botón cuando no hay ninguna carta colocada.
- Copiar con `navigator.clipboard.writeText` y un fallback con `textarea` y
  `document.execCommand('copy')`.
- Mostrar `✓ Copiado` durante ~2,4 s; si falla, mostrar un mensaje de error.
- Anunciar el resultado con `role="status"` y `aria-live="polite"`.
- Excluir `.copy-button` de `onPointerDown` para que el clic no inicie un pan,
  un zoom ni un doble toque de la tirada.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Guardar lecturas en `localStorage` o en cualquier otro almacenamiento.
- Exportar la lectura como archivo `.md` o `.json`.
- Importar lecturas desde un archivo o desde texto pegado.
- Un visor o historial de lecturas guardadas.
- Un campo de pregunta o nota para la lectura.
- Copiar la variante invertida de la carta (`description-inverted`).
- Copiar la descripción general de la tirada.
- Restaurar cartas o estado de partida desde una lectura.
- Recordar por carta la variante que el usuario estaba viendo.
- Cambiar el administrador, sus pestañas o la persistencia de preferencias.
- Añadir una ventana flotante, una pantalla nueva o una capa global de
  `z-index`.
- Eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

No introduce datos persistidos. Añade un estado efímero y un contrato de salida
en forma de cadena Markdown:

```js
// Estado efímero de la pantalla de tiradas; no se persiste
const copyStatus = ref(''); // '' | '✓ Copiado' | 'No se pudo copiar'
let copyStatusTimer = null;

// Derivado: habilita o deshabilita el botón
const placedCardCount = computed(() =>
  spread.value.positions.filter((position) => position.card).length
);
```

El formateador no crea una estructura intermedia: construye el texto
directamente. La selección de variante es explícita por clave, no por posición
en el array:

```js
const getPrimaryDescription = (entity, definitions) => {
  const variants = buildDescriptionVariants(entity, definitions);
  return variants.find((variant) => variant.key === 'description') ?? variants[0] ?? null;
};
```

### Contrato del Markdown

````markdown
# Lectura 2026-12-06 11:25

- **Mazo:** Rider-Waite-Smith (rws)
- **Tirada:** CRUZ CELTA (celtic-cross)

## 1. CORAZON

**Posición:** El núcleo de la situación: lo que rodea a la persona en este momento y el tema central de la consulta.

**Carta:** 0: EL LOCO · Al derecho

Joven al borde de un precipicio, con la mirada en el cielo, un hatillo al hombro y un perro a sus pies...

[Datos: Elemento: Aire. Astro: Urano (en la tradición Golden Dawn, el Aire). Zodiaco: sin signo fijo; es la carta que no pertenece a ninguno.]

## 2. CRUZ

**Posición:** Lo que se cruza: el obstáculo, desafío o fuerza que complica la situación...

[Alternativa: Variantes de lectura: el obstáculo principal, el desafío a superar o una influencia que modifica o complementa al corazón.]

**Carta:** (boca abajo, sin revelar)

## 3. BASE

**Posición:** El fundamento: la raíz o causa profunda de la situación...

**Carta:** —
````

Reglas del contrato:

- El título usa la fecha local en el momento de copiar, con el formato
  `# Lectura YYYY-MM-DD HH:mm`.
- Los metadatos son dos viñetas: `**Mazo:**` y `**Tirada:**`, con nombre e id.
- Cada posición empieza por `## N. NOMBRE`, en el orden de la tirada.
- `**Posición:**` usa `description`; si está vacía, `—`.
- La lectura alternativa de la posición (`description-alt`) va en una línea
  aparte, tal cual, entre corchetes y con el prefijo `[Alternativa: `. Si el
  campo no existe o está vacío, la línea no aparece.
- Una carta boca arriba usa `**Carta:** NOMBRE · ETIQUETA`, donde `ETIQUETA` es
  la etiqueta de la variante principal (`Al derecho`). Debajo va su texto, si
  existe.
- Los datos extra van en una línea aparte, tal cual, entre corchetes y con el
  prefijo `[Datos: `. Si el campo no existe o está vacío, la línea no aparece.
- Una carta boca abajo usa `**Carta:** (boca abajo, sin revelar)`. No se copia
  el nombre, la descripción ni los datos extra.
- Una posición vacía usa `**Carta:** —`.
- No se copia `description-inverted`.
- El texto termina con un salto de línea y sin espacios al final.
- No se añade ningún marcador HTML ni frontmatter YAML.

## Interfaz y gestos

- **Botón:** `📋 Copiar`, en un contenedor `.spreads-actions` fijo arriba a la
  derecha, con `⚙ Admin` al lado. El botón `← Mazo` sigue solo arriba a la
  izquierda.
- **Estado deshabilitado:** sin cartas colocadas, el botón se muestra atenuado y
  no responde. El título accesible explica que hace falta colocar al menos una
  carta.
- **Feedback:** al copiar, el texto del botón pasa a `✓ Copiado` y vuelve a
  `📋 Copiar` a los ~2,4 s. Si falla, muestra `No se pudo copiar` el mismo
  tiempo. Un elemento `.sr-only` con `role="status"` anuncia el mismo mensaje.
- **Portapapeles:** se intenta primero la API moderna. Si no existe o falla, se
  usa el fallback. La construcción del Markdown es síncrona dentro del clic,
  antes de cualquier `await`, para conservar la activación del usuario.
- **Gestos:** el botón queda excluido en `onPointerDown` junto a
  `.back-button` y `.admin-button`. Usa `touch-action: manipulation` y
  `type="button"`.
- **Capas:** el botón vive dentro de `.spreads-screen`, con el mismo `z-index`
  local que los botones de esquina. No se añade una capa global.

## Plan de implementación

1. **Formateador puro.** Añadir `formatReadingDate`, `getPrimaryDescription` y
   `formatReadingMarkdown` en la zona de utilidades, junto a
   `buildDescriptionVariants`. Prueba manual: invocar la función desde la
   consola con el mazo y la tirada actuales y comprobar el Markdown de una
   tirada completa, una a medias, una vacía, una con carta boca abajo y una con
   lectura alternativa de posición. La app sigue funcionando sin cambios
   visibles.
2. **Adaptador de portapapeles.** Añadir `copyTextToClipboard` con la API
   moderna y `fallbackCopyToClipboard` con `textarea` y `execCommand`. Prueba
   manual: copiar una cadena desde la consola por HTTP y por `file://`, y
   comprobar el resultado pegando en un editor.
3. **Botón y estado.** Añadir `placedCardCount`, `copyStatus`,
   `copyReadingMarkdown` y el temporizador; crear `.spreads-actions` con el
   botón nuevo y mover `⚙ Admin` dentro del contenedor; añadir el CSS y excluir
   `.copy-button` de `onPointerDown`. Prueba manual: sin cartas el botón está
   deshabilitado; con cartas copia y muestra `✓ Copiado`; un clic no inicia pan,
   zoom ni doble toque.
4. **Documentación.** Actualizar `README.md` (pantalla de la tirada),
   `AGENTS.md` (SPEC 27), `KNOWLEDGE.md` y `PLAN.md`. Prueba manual: revisar que
   los documentos describen el botón, el formato y la ausencia de persistencia.

## Criterios de aceptación

- [x] El botón `📋 Copiar` aparece solo en la pantalla de tiradas, en la
      esquina superior derecha, junto a `⚙ Admin`.
- [x] Sin cartas colocadas, el botón está deshabilitado y no copia nada.
- [x] Con al menos una carta, el botón copia el Markdown y muestra
      `✓ Copiado` durante ~2,4 s.
- [x] El Markdown copiado contiene el título con la fecha local, el mazo y la
      tirada con sus ids, y todas las posiciones en orden.
- [x] Una posición vacía aparece como `**Carta:** —`.
- [x] Una carta boca arriba aparece con su nombre, `· Al derecho` y su
      descripción principal.
- [x] Una carta boca abajo aparece como `(boca abajo, sin revelar)`, sin nombre
      ni descripción.
- [x] Los datos extra aparecen en una línea `[Datos: ...]` cuando existen y se
      omiten cuando no.
- [x] La lectura alternativa de la posición aparece como `[Alternativa: ...]`
      cuando existe y se omite cuando no.
- [x] El Markdown no contiene `description-inverted`.
- [x] El texto pegado conserva los saltos de línea y termina con un salto de
      línea.
- [x] La API moderna del portapapeles funciona; si se deniega, el fallback
      copia igualmente.
- [x] Un clic en el botón no inicia pan, zoom ni doble toque de la tirada.
- [x] No se crea ninguna clave nueva en `localStorage` ni se modifica
      `tarot:settings:v1`.
- [x] Recargar la página no conserva ninguna lectura copiada: no hay
      persistencia.
- [x] Arranque por HTTP y por `file://` sin errores de JavaScript; en
      `file://` solo los CORS esperados de los `fetch` externos.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` describen el
      comportamiento.
- [x] `specs/.spec-config.yml` no cambia.

## Decisiones

- **Sí:** Markdown como formato de copia. Es legible por una persona, natural
  para un prompt de IA y no exige parser ni dependencia.
- **No:** YAML. Los párrafos largos necesitan bloque escalar y la indentación es
  frágil para edición manual.
- **Sí:** copiar la variante principal por la clave `description`, no por el
  índice del array. Hoy es la única lectura en uso y el cambio futuro a la
  invertida solo afecta al resolutor.
- **Sí:** incluir `description-extra` entre corchetes y en una línea aparte. Es
  contexto útil para una IA y no se confunde con el significado de la carta.
- **Sí:** copiar las cartas boca abajo como `(boca abajo, sin revelar)`. La
  copia refleja lo visible y no revela una carta que el usuario no ha volteado.
- **Sí:** incluir todas las posiciones, también las vacías. La estructura de la
  tirada se entiende mejor y las posiciones pendientes quedan explícitas.
- **Sí:** deshabilitar el botón sin cartas. Copiar solo cabeceras no aporta una
  lectura.
- **Sí:** agrupar `📋 Copiar` y `⚙ Admin` en `.spreads-actions`. Evita offsets
  mágicos y deja espacio para futuras acciones.
- **Sí:** usar la API moderna del portapapeles con fallback. La API no está
  garantizada en todos los contextos ni navegadores.
- **Sí:** feedback en el propio botón y anuncio con `role="status"`. No hace
  falta un toast ni una capa nueva.
- **No:** `localStorage`, exportación a archivo, importación, visor o campo de
  pregunta. Cada uno merece su propio paso.
- **Sí:** copiar `description-alt` de la posición en `[Alternativa: ...]`. Es
  contexto útil y el corchete lo separa de la lectura principal.
- **No:** copiar `description-inverted` de la carta. La app todavía no usa la
  orientación invertida como estado de lectura.
- **No:** recordar por carta la variante elegida. Se pospone hasta que la app
  use la invertida como estado real.
- **No:** eventos, bus, store o colas. Es una función pura más un adaptador.
- **No:** tests automatizados ni toolchain. La verificación es manual, como en
  el resto del proyecto.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `navigator.clipboard` no existe o requiere contexto seguro | Fallback con `textarea` y `execCommand`; probar HTTP y `file://`. |
| El navegador deniega el permiso de portapapeles | Intentar el fallback y mostrar `No se pudo copiar` si ambos fallan. |
| `document.execCommand` está obsoleto | Se usa solo como fallback, nunca como vía principal. |
| El clic del botón inicia un gesto de la tirada | Excluir `.copy-button` en `onPointerDown` y usar `touch-action: manipulation`. |
| Los botones de la esquina se pisan en pantallas estrechas | Contenedor flex con `gap`; probar en móvil y ajustar el texto si hace falta. |
| Una descripción contiene corchetes o markdown | El texto se copia tal cual; no se interpreta en la app y el formato no depende de escaparlo. |
| La alternativa de la posición se confunde con la lectura principal | Va en una línea aparte entre corchetes con el prefijo `[Alternativa: `. |
| El usuario espera que la copia se guarde | Documentar que no hay persistencia; el portapapeles es el único destino. |
| La fecha de copia no coincide con el inicio de la lectura | Es la fecha de la instantánea; se documenta en el formato. |

## Lo que **no** está en este spec

- Guardar lecturas en el navegador.
- Exportar la lectura a un archivo.
- Importar lecturas.
- Ver o gestionar un historial de lecturas.
- Añadir una pregunta o nota a la lectura.
- Copiar la variante invertida de las cartas.
- Restaurar la tirada desde una lectura.
- Cambiar el administrador o la persistencia de preferencias.
- Añadir una ventana flotante o una capa global nueva.
- Añadir eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

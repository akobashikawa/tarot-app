# SPEC 52 — Terminología «baraja» en la interfaz

> **Estado:** Implementado
> **Depende de:** SPEC 10, SPEC 15, SPEC 27, SPEC 31, SPEC 41, SPEC 42, SPEC 46, SPEC 49, SPEC 51
> **Fecha:** 2026-12-31
> **Objetivo:** Sustituir el término visible «mazo»/«Mazos» por «baraja»/«Barajas» en toda la interfaz, sus mensajes, la ayuda, la guía, la copia de lectura y las descripciones de datos, sin cambiar identificadores, contratos ni comportamiento.

## Por qué existe este spec

«Mazo» no es un identificador del dominio: todo el código usa `deck` (`activeDeckId`, `deckGrid`, `openDeckScreen`, `DECK_KEYMAP`, etc.). El término solo aparece en texto visible, mensajes de error, datos descriptivos, comentarios y documentación vigente.

El cambio parece mecánico, pero no lo es:

1. **Concordancia de género.** «Mazo» es masculino y «baraja» es femenino: `el mazo` → `la baraja`, `del mazo` → `de la baraja`, `al mazo` → `a la baraja`, `Mazos` → `Barajas`. Un reemplazo global produce textos incorrectos.
2. **Fuentes únicas y textos duplicados.** Las etiquetas de comandos viven en `COMMAND_CATALOG` y la ayuda se deriva de ahí; en cambio, los dos botones `← Mazo` de la plantilla están escritos a mano junto a `backLabel.deck` en `app.js`.
3. **Pruebas que fijan textos.** `reading.test.js`, `deck-contract.test.js` y `resource-loader.test.js` afirman literalmente `**Mazo:**`, `Mazo inválido` y `Mazo de onboarding inválido`.
4. **El loader de recursos ya tenía un desajuste de género con `tirada`.** Sus plantillas usan `el ${kind.noun}` e `inválido`; al cambiar `mazo` por `baraja` conviene corregirlo para ambos recursos.
5. **Las specs históricas son un registro.** No se reescriben las specs 01–51, `LESSONS.md` ni las secciones pasadas de `PLAN.md`; el cambio se documenta en esta SPEC 52.

No hay cambios de arquitectura, eventos, colas, estado, estilo ni persistencia.

## Alcance

**In:**

- Texto visible de `public/index.html`:
  - botones `← Mazo` de tiradas y cuadrícula → `← Baraja`;
  - pestaña `Mazos` → `Barajas`;
  - encabezado `Mazos disponibles` → `Barajas disponibles`;
  - acción `Usar este mazo` → `Usar esta baraja`;
  - nota de restauración «vuelve al mazo…» → «vuelve a la baraja…»;
  - estado vacío de la cuadrícula «No quedan cartas en el mazo.» → «…en la baraja.»;
  - `<caption>Mazo</caption>` de la tabla de teclas → `<caption>Baraja</caption>`;
  - descripción de la isla de onboarding «Mazo de bienvenida…» → «Baraja de bienvenida…».
- Texto visible y mensajes de `public/js/app.js`:
  - `backLabel.deck: '← Mazo'` → `'← Baraja'`;
  - confirmaciones de reinicio, cambio de tirada y cambio de baraja;
  - errores inline de carga de baraja en el administrador («Escribe un id de baraja», «El id de la baraja debe usar…», «No se pudo cargar la baraja…») y sus avisos de consola equivalentes;
  - fila global de `Esc` («volver a la baraja»);
  - glosario: término `Mazo` → `Baraja` y definición de `Cuadrícula` («Vista de la baraja…»).
- Etiquetas de `public/js/core/command-catalog.js` (fuente única de la ayuda):
  - `Volver al mazo` → `Volver a la baraja`;
  - `Voltear el mazo` → `Voltear la baraja`;
  - `Cortar el mazo en la carta seleccionada` → `Cortar la baraja en la carta seleccionada`.
- Copia de lectura en `public/js/core/reading.js`: `- **Mazo:** …` → `- **Baraja:** …`.
- Mensajes del contrato y del loader:
  - `public/js/core/deck-contract.js`: `'el mazo debe ser un objeto'` → `'la baraja debe ser un objeto'`; `Mazo inválido:` → `Baraja inválida:`;
  - `public/js/ui/resources.js`: `DECK_KIND.noun: 'baraja'`; plantillas con artículo femenino `la ${kind.noun}` para cargar/registrar y error de onboarding reformulado como `Error en la ${kind.noun} de onboarding: …` (corrige también el caso de `tirada`).
- Guía estática `public/guia.html`: título, prosa y ejemplos con «baraja» y concordancias.
- Datos descriptivos:
  - `public/decks/rws/deck.json`: descripción y `description-extra` que menciona «algunos mazos»;
  - `public/decks/marseille/deck.json`: descripción;
  - isla de onboarding en `public/index.html`.
- Comentarios vigentes de `public/js/` y `public/styles/` que usan «mazo» como término del producto.
- Pruebas que fijan los textos: `tests/reading.test.js`, `tests/deck-contract.test.js`, `tests/resource-loader.test.js`; se actualizan también los nombres de prueba que citan «mazo».
- Documentación vigente: `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y nueva sección de SPEC 52 en `PLAN.md`.

**Fuera de alcance:**

- Renombrar identificadores, archivos, rutas, clases CSS, funciones, comandos, teclas o campos del contrato (`deck`, `activeDeckId`, `deckGrid`, `openDeckScreen`, `decks/<id>/deck.json`, `rws`, `french`, `marseille`, `celtic-cross`, `tarot:settings:v1`, etc.).
- Cambiar el comportamiento, los gestos, el teclado, la ayuda derivada, la persistencia o los estilos.
- Introducir una capa de internacionalización o un diccionario de textos centralizado.
- Cambiar los nombres propios de las barajas (`Rider-Waite-Smith`, `Tarot de Marsella`, etc.).
- Reescribir las specs 01–51, `LESSONS.md` ni las secciones históricas de `PLAN.md`.
- Añadir o quitar funcionalidades de la pantalla de baraja, la cuadrícula, el administrador o la guía.

## Modelo de datos

No se introducen estructuras de datos nuevas. Solo cambian valores de texto; las claves, los tipos y la persistencia permanecen intactos.

| Contexto | Antes | Después |
| --- | --- | --- |
| Botón de volver | `← Mazo` | `← Baraja` |
| Comando de volver | `Volver al mazo` | `Volver a la baraja` |
| Comando de giro | `Voltear el mazo` | `Voltear la baraja` |
| Comando de corte | `Cortar el mazo en la carta seleccionada` | `Cortar la baraja en la carta seleccionada` |
| Pestaña y sección del admin | `Mazos`, `Mazos disponibles` | `Barajas`, `Barajas disponibles` |
| Acción principal del admin | `Usar este mazo` | `Usar esta baraja` |
| Tabla de teclas de la ayuda | `<caption>Mazo</caption>` | `<caption>Baraja</caption>` |
| Glosario de la ayuda | término `Mazo` | término `Baraja` |
| Markdown de la lectura | `- **Mazo:** …` | `- **Baraja:** …` |
| Error de contrato | `el mazo debe ser un objeto` | `la baraja debe ser un objeto` |
| Error de parseo | `Mazo inválido: …` | `Baraja inválida: …` |
| Loader de baraja | `noun: 'mazo'` | `noun: 'baraja'` |

Contratos que **no** cambian:

```js
// Persistencia (SPEC 15/17/20/50)
'tarot:settings:v1' // mismas claves: activeDeckId, activeSpreadId, ...
```

```json
// deck.json
{ "id": "rws", "name": "Rider-Waite-Smith", "description": "La baraja clásica…" }
```

Los textos del loader pasan de `No se pudo cargar el ${kind.noun}` a `No se pudo cargar la ${kind.noun}`, y el error de arranque de `Mazo de onboarding inválido` a `Error en la baraja de onboarding: …`. `baraja` y `tirada` son femeninas, así que la plantilla genérica queda correcta para ambos recursos.

## Plan de implementación

1. Actualizar las fuentes de texto en `public/js/core/command-catalog.js`, `public/js/core/reading.js`, `public/js/core/deck-contract.js` y `public/js/ui/resources.js`; ajustar `tests/reading.test.js`, `tests/deck-contract.test.js` y `tests/resource-loader.test.js`; verificar con `npm test`.
2. Actualizar `public/index.html` y `public/js/app.js` (botones, administrador, confirmaciones, errores, ayuda y glosario). Comprobar la navegación entre pantallas, el administrador y la ayuda.
3. Actualizar `public/guia.html`, las descripciones de `public/decks/rws/deck.json` y `public/decks/marseille/deck.json`, y la descripción de la isla de onboarding. Revisar la guía y la vista JSON del administrador.
4. Actualizar los comentarios vigentes de `public/js/` y `public/styles/`, y comprobar que no queda ninguna mención visible a «mazo» en `public/`.
5. Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y añadir la sección de SPEC 52 en `PLAN.md`; ejecutar `npm test` y `node --check public/js/app.js`.

## Criterios de aceptación

- [x] El botón de volver de tiradas, cuadrícula, ayuda y administrador dice `← Baraja` cuando el origen es la baraja.
- [x] El administrador muestra la pestaña `Barajas`, el encabezado `Barajas disponibles` y la acción `Usar esta baraja`.
- [x] Las confirmaciones de reinicio y cambio de tirada/baraja dicen «la baraja».
- [x] Los errores del administrador al cargar una baraja dicen «id de baraja» y «No se pudo cargar la baraja».
- [x] La ayuda muestra `← Baraja`, `Volver a la baraja`, `Voltear la baraja`, `Cortar la baraja en la carta seleccionada`, la tabla con `<caption>Baraja</caption>`, la fila de `Esc` con «volver a la baraja» y el glosario con el término `Baraja`.
- [x] La cuadrícula vacía muestra «No quedan cartas en la baraja.».
- [x] El Markdown copiado incluye `- **Baraja:** <nombre> (<id>)`.
- [x] `validateDeck(null)` devuelve `['la baraja debe ser un objeto']` y `parseDeck` lanza `Baraja inválida: …`.
- [x] El loader de baraja usa `noun: 'baraja'`; sus errores y avisos usan `la baraja` y `Error en la baraja de onboarding: …`.
- [x] Las descripciones de `rws`, `marseille` y onboarding usan «baraja»/«barajas».
- [x] `public/guia.html` usa «baraja»/«barajas» con concordancias correctas.
- [x] No quedan apariciones de `mazo`/`Mazo` en el texto visible de `public/` ni en los comentarios vigentes de `public/js/` y `public/styles/`.
- [x] Los identificadores, claves JSON, rutas, ids y `tarot:settings:v1` no cambian.
- [x] No cambian gestos, comandos, teclas, estilos, comportamiento ni persistencia.
- [x] `npm test` pasa con las pruebas actualizadas.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` reflejan el cambio.

## Pruebas

| Archivo | Qué verifica |
| --- | --- |
| `tests/reading.test.js` | La cabecera de la lectura copiada usa `**Baraja:**`. |
| `tests/deck-contract.test.js` | El error de objeto y el de parseo usan «baraja»/«inválida». |
| `tests/resource-loader.test.js` | El loader conserva isla, carga, boot y preload con mensajes de `baraja`. |

### Pruebas manuales

| # | Caso | Esperado |
| --- | --- | --- |
| 1 | Abrir tiradas y pulsar `← Baraja` | Vuelve a la pantalla de la baraja |
| 2 | Abrir la cuadrícula y pulsar `← Baraja` | Vuelve a la baraja; con la baraja agotada se lee «No quedan cartas en la baraja.» |
| 3 | Abrir la ayuda desde la baraja y pulsar `← Baraja` | Vuelve a la baraja; la tabla de gestos y teclas usa «baraja» |
| 4 | Abrir el administrador desde tiradas | Volver dice `← Tiradas`; la pestaña y el encabezado dicen `Barajas`/`Barajas disponibles`; el botón dice `Usar esta baraja` |
| 5 | Intentar cargar una baraja con id vacío o inválido | Errores inline con «id de baraja» / «id de la baraja» |
| 6 | Restaurar valores por defecto | La nota de Ajustes dice «vuelve a la baraja y la tirada por defecto» |
| 7 | Copiar una lectura | El Markdown incluye `**Baraja:**` |
| 8 | Ver la guía pública | Títulos y prosa usan «baraja»/«barajas» |
| 9 | Cambiar de baraja con cartas colocadas y cancelar | La confirmación dice «baraja»; cancelar no cambia nada |
| 10 | Recargar | Persistencia y arranque sin cambios |

## Decisiones

- **D1 — Solo cambia el texto, no los identificadores.** El código de dominio sigue en inglés (`deck`) y las claves persistidas/JSON permanecen iguales; así el cambio no rompe contratos ni datos guardados.
- **D2 — Sin capa de i18n ni diccionario central.** El proyecto es estático y las fuentes únicas existentes (`COMMAND_CATALOG`, `backLabel`, `kind.noun`) ya cubren lo derivado; centralizar ahora sería sobredimensionado.
- **D3 — Concordancia explícita, sin reemplazo global.** Se revisan artículo y género en cada frase; el loader pasa a artículo femenino para `baraja` y `tirada` y reformula el error de onboarding para evitar adjetivos con género.
- **D4 — Se actualizan datos y documentación vigente.** Las descripciones de producto, la guía pública y `README`/`AGENTS`/`KNOWLEDGE` forman parte de la terminología visible y del conocimiento actual.
- **D5 — Las specs históricas no se reescriben.** Se conservan como registro; esta SPEC 52 documenta el cambio y se añade a `PLAN.md`.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Queda alguna concordancia incorrecta (`el baraja`, `del baraja`, `Mazos` suelto) | Revisión por archivo con `grep` de `mazo`/`Mazo` y lectura de los textos tocados; pruebas manuales de las pantallas |
| Los textos duplicados `← Mazo` de `index.html` y `backLabel.deck` divergen | Se actualizan juntos y se verifica en las cuatro pantallas que muestran el botón |
| Las pruebas de contrato fallan por mensajes actualizados | Se actualizan en el mismo paso que el código y se ejecuta `npm test` |
| Algún cambio se cuela en identificadores o contratos | Revisión del diff: las claves JSON, rutas y `tarot:settings:v1` no aparecen modificadas |

## Lo que **no** está en este spec

- Renombrar `deck`, `deckGrid`, `openDeckScreen`, archivos o ids de barajas.
- Añadir i18n, selector de idioma o sinónimos configurables.
- Cambiar la mecánica, los gestos, el teclado o la ayuda derivada.
- Modificar la persistencia o el contrato de datos.
- Reescribir specs anteriores, `LESSONS.md` o el historial de `PLAN.md`.
- Rediseñar pantallas o cambiar estilos.

Cada uno de esos puntos, si llega, va en su propia spec.

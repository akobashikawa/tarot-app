# SPEC 13 — Carga genérica de tiradas y definición incrustada

> **Estado:** Implementado
> **Depende de:** SPEC 03, SPEC 08, SPEC 10, SPEC 12
> **Fecha:** 2026-10-27
> **Objetivo:** Convertir la app en un consumidor genérico de tiradas: cualquier tirada que cumpla el contrato se carga desde `public/spreads/[spreadId].json` sin tocar código, y las dos definiciones actuales (`three-cards` y `celtic-cross`) pasan a ser dato junto al mazo incrustado, en lugar de constantes en el script principal.

## Por qué existe este spec

Hoy `SPREADS` (líneas 1264-1299 de `public/index.html`) es un array en código que define `three-cards` y `celtic-cross`. El código no es genérico: añadir una tirada requiere editar el script, y no hay forma de cargar definiciones externas. `getSpreadDefinition` busca en `SPREADS` y el administrador (`spreads`) apunta a ese array estático.

Este spec corrige el enfoque, en paralelo a SPEC 12 para los mazos:

- El código solo conoce un **contrato de tirada** y un **cargador genérico**.
- Cada tirada es **dato**: las dos actuales se extraen del código a `public/spreads/[spreadId].json`; el código puede seguir cargando desde JSON cualquier tirada que cumpla el contrato sin cambios de código.
- `getSpreadDefinition`, `spreads` y el administrador se alimentan de una lista reactiva (`availableSpreads`) en lugar del array estático.
- `three-cards` y `celtic-cross` quedan disponibles offline como definiciones embebidas (respaldo), al igual que el mazo francés es respaldo de `rws`.

## Alcance

**In:**

- Definir el contrato de tirada (campos obligatorios y opcionales) y validarlo al cargar.
- Añadir `SPREAD_ID_PATTERN`, `validateSpread`, `parseSpread`, `registerSpread` y `loadSpread` como único camino de carga de tiradas.
- Extraer `three-cards` y `celtic-cross` de `public/index.html` a `public/spreads/three-cards.json` y `public/spreads/celtic-cross.json` con el mismo contenido de hoy (`id`, `name`, `location`, `positions[]`).
- Mantener las dos definiciones actuales como respaldo incrustado en `public/index.html` para arrancar sin red (paralelo a `built-in-deck`).
- Cargar por defecto `celtic-cross` desde `spreads/celtic-cross.json` y permitir cualquier otra tirada con `?spread=<id>` como gancho de prueba.
- Activar la tirada cargada si la app todavía no fue manipulada; si falla la carga o la tirada es inválida, mantener la tirada activa anterior.
- `getSpreadDefinition(id)` busca en `availableSpreads` en lugar de en `SPREADS`; el array estático `SPREADS` deja de existir.
- `spreads` (administrador) alimenta de `availableSpreads`, así las tiradas cargadas desde JSON aparecen en la lista y en la vista JSON.
- Actualizar los comentarios de `public/index.html` y el resumen de arquitectura de `AGENTS.md`.
- Auditar que no quedan constantes, fábricas ni derivaciones específicas de una tirada en el código.

**Fuera de alcance (para specs futuros):**

- Selector, administrador, importador o exportador de tiradas en la interfaz.
- Descubrimiento automático de carpetas o un manifiesto de tiradas disponibles.
- Cambiar el formato, los campos o los valores de `public/spreads/three-cards.json` ni `public/spreads/celtic-cross.json`.
- Añadir imágenes, dorso o arte para las tiradas.
- Cambiar el comportamiento de los gestos, el barajado, el mazo o el administrador.
- Reescribir `README.md` o las specs 01–12.
- Traducir textos, nombres de posiciones o descripciones.
- Persistencia en `localStorage`, toolchain, tests automatizados o bundler.

## Modelo de datos

### Contrato de tirada

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `id` | sí | string no vacío, `^[a-z0-9-]+$`; en tiradas externas debe coincidir con `spreads/[id].json` |
| `name` | sí | string no vacío |
| `description` | no | string |
| `location` | sí | objeto `{ x: number, y: number }`; ubicación absoluta centrada en la vista |
| `positions` | sí | array no vacío de posiciones |

### Contrato de posición

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `name` | sí | string no vacío (en español, p. ej. `PRESENTE`, `CORAZON`, `CRUZ`) |
| `location` | sí | objeto `{ x: number, y: number }`; relativo al centro de la tirada, en anchos de hueco |
| `rotation` | sí | número en grados: `0` vertical, `90` cruzada horizontal |

Los campos desconocidos se conservan y se ignoran: el contrato no impone cantidad de posiciones, significado ni tipo de tirada. Una tirada de tres cartas, la cruz celta o un oráculo entran mientras cumplan la tabla.

### Rutas y convenciones

- Definición externa: `spreads/[spreadId].json`, relativa a `public/index.html`.
- `id` viaja a rutas, así que solo admite minúsculas, dígitos y guiones.
- Identificadores en inglés (`id`, `name`, `description`, `location`, `rotation`, `positions`); datos visibles en español (`name` de tirada y de posición).

### Cargador genérico

```js
const SPREAD_ID_PATTERN = /^[a-z0-9-]+$/;
const DEFAULT_SPREAD_ID = 'celtic-cross'; // único id de tirada que queda en el código

const validateSpread = (spread, expectedId = null) => { /* devuelve errores */ };
const parseSpread = (raw, expectedId = null) => { /* JSON.parse si hace falta + validateSpread; lanza Error */ };
const registerSpread = (spread) => { /* reemplaza o inserta en availableSpreads por id */ };
const loadSpread = async (id) => {
  /* valida id, fetch(`spreads/${id}.json`), parseSpread(json, id), registerSpread */
};
```

Flujo de arranque:

1. `availableSpreads` se inicializa con las dos definiciones embebidas (`three-cards` y `celtic-cross`) como respaldo.
2. Se lee `?spread=<id>`; si falta o está vacío, se usa `DEFAULT_SPREAD_ID`; si no cumple `SPREAD_ID_PATTERN`, se avisa y se usa el default.
3. Si el id pedido ya está registrado, se activa sin `fetch`, con el mismo guardia de tirada vacía y sin gesto en curso. Si no, se intenta `loadSpread(id)`.
4. La tirada descargada se valida con `expectedId = id` y se registra. Se activa solo si la tirada está vacía y no hay gesto en curso.
5. Ante cualquier error (404, JSON inválido, `id` distinto del archivo, campos faltantes), se escribe un aviso en consola y se mantiene la tirada activa anterior.
6. No hay descubrimiento ni manifiesto: una tirada se conoce porque se pide por id, y `spreads/[id].json` debe existir.

`?spread=<id>` es una ayuda de desarrollo y prueba; no se enlaza desde la interfaz ni reemplaza al futuro selector de tiradas.

### Estado de juego

- `spread` es la instancia activa de la tirada: copia de la definición con `positions[]` que parten vacías (`card: null`).
- Al colocar una carta se copia: `position.card = { ...card, faceUp }`. El volteo y el barajado mutan la copia y el orden del mazo de juego, nunca la definición de la tirada.
- Los reinicios de tirada (cambio de default, `changeSpread`) reconstruyen `spread` desde la definición activa.
- `getSpreadDefinition(id)` busca en `availableSpreads`; si el id no existe, devuelve la primera.
- `copySpread(definition)` conserva `id`, `name`, `location` y mapea `positions` con `card: null`.

## Plan de implementación

1. **Contrato y validación.** Añadir `SPREAD_ID_PATTERN`, `validateSpread`, `parseSpread` y `registerSpread`. Validar: tirada objeto, `id` con patrón, `name`, `positions` no vacío; por posición, `name`, `location {x, y}` numéricos y `rotation` numérico; `expectedId` cuando venga de un archivo. Prueba manual: `node --check` sobre el script; validación positiva al completar los pasos 2 y 5, y caso negativo con un archivo temporal inválido en el paso 5.
2. **Definiciones como dato.** Extraer `three-cards` y `celtic-cross` de `public/index.html` a `public/spreads/three-cards.json` y `public/spreads/celtic-cross.json`, respectivamente, con el mismo contenido de hoy. Eliminar el array estático `SPREADS`. Prueba manual: por `file://` y por HTTP la app arranca con `celtic-cross` y las mismas posiciones que antes.
3. **Lista reactiva y respaldo incrustado.** Añadir `availableSpreads` inicializada con las dos definiciones embebidas (respaldo offline) y `registerSpread` para añadir/reemplazar. `getSpreadDefinition` busca en `availableSpreads`; `spreads` del administrador apunta a `availableSpreads`. Prueba manual: en el administrador aparecen `TRES CARTAS` y `CRUZ CELTA` con su definición JSON; la tirada activa mantiene su nombre y posiciones.
4. **Carga genérica y activación.** Implementar `loadSpread` y el flujo de arranque: `?spread=<id>` o `DEFAULT_SPREAD_ID`; id ya registrado sin `fetch`; validación con `expectedId`; registro; activación solo con la tirada vacía y sin gesto en curso; aviso y tirada anterior ante error. Prueba manual: por HTTP arranca con `celtic-cross` desde `spreads/celtic-cross.json`; `?spread=three-cards` carga la de tres cartas; `?spread=unknown` avisa y conserva `celtic-cross`; renombrar `spreads/celtic-cross.json` deja la tirada embebida.
5. **Extensibilidad y documentación.** Crear temporalmente `public/spreads/demo.json` con una tirada de una posición y abrirla con `?spread=demo`: debe cargarse sin tocar código. Actualizar `AGENTS.md` y los comentarios de `public/index.html`; ejecutar `node --check`; validar los JSON con `JSON.parse`; buscar `SPREADS` (el array estático) y eliminar la carpeta/archivo de prueba. Prueba manual final: recorrer las tres pantallas y el administrador por HTTP y por `file://`.

## Criterios de aceptación

- [ ] El contrato de tirada y posición está implementado y validado en un único punto (`validateSpread` / `parseSpread`).
- [ ] Una tirada inválida (sin `name`, sin `positions`, `id` con barras, posición sin `name` o con `location` no numérico, `id` distinto del archivo) se rechaza con un aviso y no reemplaza a la tirada activa.
- [ ] Existe `DEFAULT_SPREAD_ID = 'celtic-cross'` como única referencia a una tirada en la lógica (sin contar las definiciones embebidas); el cargador no conoce tipos de tirada ni posiciones específicas.
- [ ] `SPREADS` (array estático en código) ya no existe; `getSpreadDefinition` busca en `availableSpreads`.
- [ ] `availableSpreads` se inicializa con `three-cards` y `celtic-cross` como respaldo embebido y se alimenta de `registerSpread`.
- [ ] `spreads` (administrador) se deriva de `availableSpreads`, así las tiradas cargadas desde JSON aparecen en la lista y en la vista JSON.
- [ ] Existen `public/spreads/three-cards.json` y `public/spreads/celtic-cross.json` con el mismo contenido que tenían las definiciones en código (`id`, `name`, `location`, `positions[]`).
- [ ] Los JSON de las tiradas son estrictos: sin comentarios ni comas finales; se leen con `JSON.parse` y pasan por `parseSpread`.
- [ ] Por HTTP, la app carga `spreads/celtic-cross.json`, lo valida con `expectedId = 'celtic-cross'` y lo deja activo al arrancar.
- [ ] Si la carga falla o el JSON es inválido, se mantiene la tirada activa anterior y no se rompe la app.
- [ ] `?spread=<id>` carga cualquier tirada que cumpla el contrato desde `spreads/<id>.json`, sin cambios de código.
- [ ] Un `?spread` con formato inválido avisa y usa el default; un JSON inválido produce un aviso y conserva la tirada anterior.
- [ ] Si la carga llega con una carta ya colocada, no se borra la tirada ni se cambia la tirada activa.
- [ ] `changeSpread` y la aplicación del default reconstruyen `spread` desde `getSpreadDefinition(id)` y `copySpread`.
- [ ] Los gestos, el barajado, las tiradas y el administrador funcionan igual que antes.
- [ ] `AGENTS.md` describe el cargador genérico de tiradas, el respaldo embebido y menciona SPEC 13.
- [ ] No cambian `README.md`, las specs 01–12 ni `specs/.spec-config.yml`.
- [ ] Los identificadores nuevos están en inglés y los datos visibles en español.

## Decisiones

- **Sí:** cargador y contrato genéricos. La app no sabe qué es una tirada de tres cartas ni una cruz celta; solo valida y consume tiradas.
- **Sí:** extraer `three-cards` y `celtic-cross` a `public/spreads/[id].json` con el mismo contenido de hoy. Los nombres de posición (`PRESENTE`, `CORAZON`, `CRUZ`, etc.) se mantienen en español.
- **Sí:** respaldo embebido en `public/index.html` para arrancar sin red, paralelo a `built-in-deck`. Sirve por `file://` y si falla la red.
- **Sí:** `DEFAULT_SPREAD_ID = 'celtic-cross'` como única referencia a una tirada en el código.
- **Sí:** `?spread=<id>` como gancho de prueba, sin selector ni descubrimiento.
- **Sí:** validar antes de registrar y degradar con aviso. Una tirada rota nunca reemplaza a la activa ni rompe la app.
- **Sí:** exigir que el `id` del JSON coincida con el archivo pedido. Evita ambigüedades al resolver definiciones.
- **Sí:** activar la tirada cargada solo con la tirada vacía y sin gesto en curso. El `fetch` es local y resuelve al arrancar; el guardia evita borrar una tirada en una red lenta.
- **No:** fábricas o constantes por tipo de tirada en código. Las tiradas son datos.
- **No:** selector, editor, importador o exportador de tiradas, descubrimiento de carpetas o manifiesto. Siguen fuera de alcance hasta su propio spec.
- **No:** cambiar `public/spreads/*.json`, sus campos o sus valores. El campo `description` es opcional y las definiciones actuales no lo necesitan.
- **No:** normalizar, traducir o completar datos de una tirada. Se valida la forma y se conserva lo que declara.
- **No:** reescribir `README.md` ni las specs 01–12. El comportamiento por HTTP no cambia; SPEC 13 documenta el contrato, el cargador y el respaldo.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El JSON embebido o externo tiene un error de sintaxis y la app no arranca (embebido) | El bloque/archivo se valida al cargar; el embebido es un error de desarrollo y debe impedir el arranque con un mensaje claro. El externo solo avisa y conserva la tirada anterior. |
| Un `?spread` malicioso o un `id` con barras intenta salir de `public/spreads/` | Validar `id` con `^[a-z0-9-]+$` antes de construir la URL. |
| Un JSON inválido reemplaza a la tirada activa y deja la app inutilizable | Validar y registrar solo si no hay errores; ante un fallo, avisar y conservar la tirada anterior. |
| El `id` del JSON no coincide con el archivo y las referencias se pierden | Pasar `expectedId` a `parseSpread` al cargar desde un archivo y rechazar la discrepancia. |
| El `fetch` resuelve después de que el usuario colocó cartas y el cambio borra la tirada | Activar solo con la tirada vacía y sin gesto en curso; si hay cartas, registrar la tirada sin cambiar la activa. |
| `copySpread` o `getSpreadDefinition` comparten referencias y mutan la definición | Copiar `location` y `positions` en `copySpread`; probar que la definición conserva sus posiciones tras reiniciar. |
| Quedan referencias a `SPREADS` o al array estático | Auditar con búsqueda de texto además de `node --check`. |

## Lo que **no** está en este spec

- Selector, editor, importador o exportador de tiradas.
- Administrador de tiradas, descubrimiento de carpetas o manifiesto de tiradas disponibles.
- Imágenes, dorso o arte para las tiradas.
- Cambios en `public/spreads/three-cards.json`, `public/spreads/celtic-cross.json` o sus valores.
- Normalización, traducción o enriquecimiento de los datos de una tirada.
- Cambios de comportamiento en gestos, tiradas, barajado o administrador.
- Persistencia en `localStorage`, tests automatizados, toolchain o bundler.
- Cambios en `README.md`, las specs 01–12 o `specs/.spec-config.yml`.

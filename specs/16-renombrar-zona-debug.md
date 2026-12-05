# SPEC 16 — Renombrar la zona de coordenadas como zona de debug

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 03, SPEC 15
> **Fecha:** 2026-12-05
> **Objetivo:** Renombrar la zona inferior de coordenadas como zona de debug —clase, estado, ajuste persistido, textos y documentación— sin perder las preferencias guardadas.

## Por qué existe este spec

La zona inferior nació en SPEC 01 como un indicador de las coordenadas del puntero. SPEC 02 y SPEC 03 le añadieron la carta de la cima y el estado de la tirada. Hoy muestra tres datos de estado interno y el nombre «coordenadas» ya no la describe: nombra el contenedor por uno solo de sus contenidos.

El ajuste persistido `showCoordinates` arrastra el mismo problema: describe la zona por su primer dato. «Debug» comunica mejor su función real: información de solo lectura para ver lo que la interfaz normal oculta.

La franja superior no cambia. Es una vista de producto e interactiva (su doble toque abre la pantalla de tiradas), no una zona de depuración.

## Alcance

**In:**

- **Clase y comentarios:** renombrar `.coordinates` a `.debug-bar` en `public/index.html`, incluidos el bloque CSS y los comentarios que llaman «zona de coordenadas» a la barra inferior.
- **Estado y ajuste:** renombrar `showCoordinates` a `showDebugBar`, `setShowCoordinates` a `setShowDebugBar` y `DEFAULT_SETTINGS.showCoordinates` a `showDebugBar`.
- **Persistencia:** `readSettings()` lee solo `showDebugBar`; las escrituras guardan ese campo. La clave `tarot:settings:v1` y `version: 1` no cambian. Un `showCoordinates` antiguo se ignora y desaparece del JSON en la primera escritura.
- **Línea de debug:** extraer el texto del template a un `computed` `debugLine` y marcar el contenedor con `aria-hidden="true"`. Con el mazo vacío, la cima se muestra como `—`.
- **Textos visibles:** el interruptor de «Ajustes» pasa a «Zona de debug inferior».
- **Documentación viva:** actualizar `README.md`, `AGENTS.md`, `PLAN.md` y `KNOWLEDGE.md`.
- **SPEC 15:** reescribir en línea sus referencias a la zona y al campo persistido, sin nota de compatibilidad.
- **Renumeración:** el CRUD futuro de mazos y tiradas pasa de SPEC 16 a SPEC 17 en `README.md`, `AGENTS.md`, `PLAN.md` y `specs/15-administrador-general.md`.

**Fuera de alcance (para specs futuros):**

- Renombrar `coordinateX` y `coordinateY`: son coordenadas reales del puntero y conservan su nombre.
- Renombrar la franja superior o su ajuste `showSpreadStrip`.
- Añadir, quitar o reordenar datos de la barra de debug.
- Hacer la barra interactiva o convertirla en panel plegable.
- Cambiar la clave `tarot:settings:v1`, subir `version` o crear una clave nueva.
- Reescribir las specs 01–14 y la tabla de renombrados de SPEC 10.
- Implementar el CRUD de mazos y tiradas (SPEC 17).
- Tests automatizados, toolchain o bundler.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

No hay estructuras nuevas. Cambia un campo persistido y se añade un `computed` de presentación.

```js
// Antes
const DEFAULT_SETTINGS = {
  version: 1,
  activeDeckId: DEFAULT_DECK_ID,
  activeSpreadId: DEFAULT_SPREAD_ID,
  defaultSpreadId: DEFAULT_SPREAD_ID,
  showCoordinates: true,
  showSpreadStrip: true,
};

// Después
const DEFAULT_SETTINGS = {
  version: 1,
  activeDeckId: DEFAULT_DECK_ID,
  activeSpreadId: DEFAULT_SPREAD_ID,
  defaultSpreadId: DEFAULT_SPREAD_ID,
  showDebugBar: true,
  showSpreadStrip: true,
};

// Lectura del campo nuevo; showCoordinates ya no se consulta
if (typeof parsed.showDebugBar === 'boolean') {
  settings.showDebugBar = parsed.showDebugBar;
}

// Texto único de la barra; se declara después de spreadStatus
const debugLine = computed(() =>
  `(${coordinateX.value}, ${coordinateY.value}) · ` +
  `${topCard.value?.name ?? '—'} · ${spreadStatus.value}`);
```

Convenciones:

- `readSettings()` devuelve siempre la forma nueva. Un `showCoordinates` antiguo no se lee ni se escribe: se ignora y el campo nuevo conserva su valor por defecto.
- `writeSettings({ showDebugBar })` fusiona el parche con `storedSettings`. Como `storedSettings` se construye desde la forma normalizada, la primera escritura elimina `showCoordinates` del JSON guardado.
- `version: 1` no cambia. Subirla haría que `readSettings()` descartara todas las preferencias por su comprobación estricta de versión.
- `debugLine` depende de `coordinateX`, `coordinateY`, `topCard` y `spreadStatus`; se declara después de `spreadStatus` para que el orden del archivo refleje sus dependencias.
- `aria-hidden="true"` es deliberado: la barra se actualiza en cada movimiento y no es interactiva; anunciarla con un lector de pantalla sería ruido constante.
- El guion largo `—` de la cima vacía es el mismo marcador que ya usa `spreadStatus` para los huecos.

## Plan de implementación

1. **Clase y estructura visual.** Renombrar `.coordinates` a `.debug-bar` en el CSS y en el template; actualizar los comentarios que describen la barra. Prueba manual: la barra conserva posición fija inferior, fondo tenue, tipografía monoespaciada y `z-index: 20`.
2. **Estado y ajuste.** Renombrar el campo de `DEFAULT_SETTINGS`, la `ref`, el setter, la etiqueta del interruptor y las referencias del template y del `return` del `setup`; `readSettings()` lee solo `showDebugBar`. Prueba manual: el interruptor oculta y muestra la barra al instante y el cambio persiste tras recargar; con `{"version":1,"showCoordinates":false}` sembrado, la barra arranca visible y, al cambiar el interruptor, la clave guarda `showDebugBar` y ya no contiene `showCoordinates`.
3. **Línea de debug.** Añadir el `computed` `debugLine`, usarlo en el template y marcar la barra con `aria-hidden="true"`. Prueba manual: arrastrar el puntero y la carta actualiza la línea; vaciar el mazo muestra `—` en el lugar de la cima; el resto del texto no cambia.
4. **Documentación y numeración.** Actualizar `README.md`, `AGENTS.md`, `PLAN.md` y `KNOWLEDGE.md` al nuevo nombre y al campo `showDebugBar`. Reescribir en línea las referencias de SPEC 15 sin nota de compatibilidad. Renumerar el CRUD futuro a SPEC 17 en `README.md`, `AGENTS.md`, `PLAN.md` y SPEC 15. Prueba manual: buscar `showCoordinates`, `.coordinates`, «zona de coordenadas» y «SPEC 16» y comprobar que solo quedan las menciones históricas permitidas.

## Criterios de aceptación

- [x] El interruptor de «Ajustes» dice «Zona de debug inferior»; no queda «Zona de coordenadas» en la interfaz.
- [x] `public/index.html` no contiene `.coordinates`, `showCoordinates` ni `setShowCoordinates`; usa `.debug-bar`, `showDebugBar` y `setShowDebugBar`.
- [x] `DEFAULT_SETTINGS` guarda `showDebugBar: true` y conserva `version: 1`.
- [x] Con `tarot:settings:v1` que solo contiene `"showCoordinates": false`, la barra arranca visible porque el campo antiguo se ignora.
- [x] Al cambiar el interruptor, la clave guarda `showDebugBar` y deja de contener `showCoordinates`.
- [x] «Restaurar valores por defecto» vuelve a mostrar la barra y borra la clave.
- [x] La barra muestra `(X, Y) · <cima> · [1: …]`; con el mazo vacío muestra `—` en el lugar de la cima.
- [x] La barra conserva `position: fixed`, `bottom: 0` y `z-index: 20`.
- [x] La barra lleva `aria-hidden="true"` y no contiene elementos interactivos.
- [x] `coordinateX` y `coordinateY` siguen existiendo con su cálculo actual.
- [x] No se añaden eventos, bus ni colas; el estado sigue en una `ref` y un `computed`.
- [x] `README.md`, `AGENTS.md`, `PLAN.md` y `KNOWLEDGE.md` usan «zona/barra de debug» y `showDebugBar`.
- [x] SPEC 15 describe el nuevo nombre y mantiene `version: 1`, sin nota de compatibilidad.
- [x] Las referencias al CRUD futuro dicen SPEC 17 en `README.md`, `AGENTS.md`, `PLAN.md` y SPEC 15.
- [x] Las specs 01–14 y la tabla de renombrados de SPEC 10 no se modifican.
- [x] No hay errores en la consola del navegador.
- [x] Los identificadores están en inglés; comentarios, textos de interfaz y datos visibles, en español.

## Decisiones

- **Sí:** `.debug-bar` y `showDebugBar`. «Debug» describe el contenido real y mantiene la simetría con `.spread-strip` / `showSpreadStrip` (decisión del usuario).
- **No:** `.debug` o `showDebug` a secas; son nombres demasiado genéricos y no indican que es una barra.
- **No:** compatibilidad con `showCoordinates`. Se ignora el campo antiguo: la barra es de debug y recuperar su visibilidad por defecto una vez no justifica arrastrar un nombre muerto. El proyecto está en desarrollo y no hay usuarios de versiones previas (decisión del usuario).
- **No:** subir a `version: 2`. No hace falta para ignorar un campo desconocido y, además, `readSettings()` descartaría todas las preferencias.
- **No:** una clave nueva. Duplicaría el estado y dejaría preferencias huérfanas.
- **Sí:** extraer `debugLine` a un `computed`. Centraliza el formato, evita concatenaciones en el template y hace que añadir un dato de debug no toque la plantilla.
- **Sí:** `aria-hidden="true"`. La barra es informativa, no interactiva y cambia con cada movimiento; `aria-live` o `role="status"` saturarían al lector de pantalla.
- **Sí:** `—` cuando el mazo está vacío. Coherente con el marcador de hueco de `spreadStatus` y más legible que un hueco doble.
- **No:** renombrar `coordinateX` y `coordinateY`; siguen siendo coordenadas reales.
- **No:** renombrar la franja superior. Es interactiva y forma parte de la vista de producto.
- **Sí:** SPEC 16 para este renombrado y SPEC 17 para el CRUD futuro del administrador (decisión del usuario). Se actualizan las referencias existentes.
- **Sí:** actualizar los documentos vivos y SPEC 15 en línea; las specs 01–14 quedan como registro histórico.
- **No:** bus de eventos, colas o un store nuevo. Una `ref` y un `computed` cubren el caso.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Una preferencia local antigua con `showCoordinates` se ignora | Comportamiento esperado: el proyecto está en desarrollo y no hay usuarios de versiones previas; el campo desaparece en la primera escritura. |
| Subir la versión de la clave borra todas las preferencias | Mantener `version: 1`; el campo desconocido se ignora sin migración. |
| El campo antiguo permanece en `localStorage` hasta la primera escritura | `storedSettings` se reconstruye desde la forma normalizada; verificar el JSON tras cambiar el interruptor. |
| `debugLine` se declara antes que sus dependencias | Declararlo después de `spreadStatus`; los `computed` son perezosos, pero el orden debe leerse de arriba abajo. |
| `aria-hidden` oculta la barra a tecnologías de asistencia | Es información de desarrollo, no interactiva; la UI de producto no depende de ella. |
| Quedan referencias a «SPEC 16» apuntando al CRUD | Buscar `SPEC 16` y actualizar `README.md`, `AGENTS.md`, `PLAN.md` y SPEC 15 a SPEC 17. |
| El renombrado de clase deja un selector suelto | Buscar `.coordinates` en `public/index.html`; hoy solo aparece en el bloque CSS y en el template. |

## Qué **no** está en este spec

- Cambiar el nombre de `coordinateX`, `coordinateY` o de la franja superior.
- Añadir, quitar o reordenar datos de la barra, ni hacerla interactiva.
- Cambiar la clave, la versión o el formato de las preferencias.
- Reescribir las specs 01–14 o la tabla de SPEC 10.
- Implementar el CRUD de mazos y tiradas (SPEC 17).
- Tests automatizados, toolchain o bundler.
- Cambios en `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

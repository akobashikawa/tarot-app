# SPEC 20 — Simplificar la tirada por defecto

> **Estado:** Implementado
> **Depende de:** SPEC 08, SPEC 13, SPEC 15, SPEC 17, SPEC 18
> **Fecha:** 2026-12-05
> **Objetivo:** Eliminar «Usar como default» y el estado persistido `defaultSpreadId`, dejando una sola acción para activar tiradas y un único respaldo `celtic-cross` / onboarding.

## Por qué existe este spec

El administrador de tiradas mantiene dos acciones que en el uso normal hacen lo mismo:

- «Usar esta tirada» activa la fila seleccionada y persiste `activeSpreadId`.
- «Usar como default» activa la fila seleccionada y persiste `activeSpreadId` y `defaultSpreadId`.

El arranque prioriza la tirada activa sobre la default. `defaultSpreadId` solo cambia el resultado cuando la tirada activa no se puede cargar, y para ese caso ya existe `DEFAULT_SPREAD_ID = 'celtic-cross'` y, después, el onboarding. El botón añade un estado, un distintivo `DEFAULT`, una confirmación duplicada y documentación para un escenario poco frecuente.

Este spec elimina esa duplicación y deja una única idea: la tirada activa. El respaldo de arranque es fijo y no se configura desde la interfaz.

## Alcance

**In:**

- Eliminar el botón «Usar como default» y la función `applyDefaultSpread`.
- Eliminar el distintivo `DEFAULT` de la lista de tiradas y del estado.
- Eliminar `defaultSpreadId` de `DEFAULT_SETTINGS`, de la lectura de preferencias y del objeto que devuelve el `setup`.
- Inicializar la tirada y la selección del administrador con `DEFAULT_SPREAD_ID` o con la tirada activa, sin leer una default persistida.
- Simplificar la cadena de arranque a: URL → tirada activa persistida → `DEFAULT_SPREAD_ID` → onboarding.
- Mantener `version: 1` y la clave `tarot:settings:v1`; un `defaultSpreadId` antiguo se ignora y desaparece en la siguiente escritura.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.
- Dejar constancia en SPEC 15 y SPEC 18 de que la default persistida queda superada.

**Fuera de alcance:**

- Cambiar el CRUD de mazos y tiradas (SPEC 19).
- Cambiar la tirada activa, la carga por id, la confirmación con cartas o `restartGame`.
- Añadir una tirada favorita, una casilla de default o cualquier preferencia equivalente.
- Cambiar los mazos, la tirada por defecto del mazo (`DEFAULT_DECK_ID`) o el onboarding.
- Cambiar `specs/.spec-config.yml`.

## Modelo de datos

`DEFAULT_SETTINGS` deja de incluir `defaultSpreadId`:

```js
const DEFAULT_SETTINGS = {
  version: 1,
  activeDeckId: DEFAULT_DECK_ID,
  activeSpreadId: DEFAULT_SPREAD_ID,
  showDebugBar: false,
  showSpreadStrip: true,
  showCardDescription: true,
  showPositionDescription: true,
};
```

`readSettings` sigue aceptando solo `version === 1`, ids válidos y booleanos. El campo antiguo `defaultSpreadId` no se lee ni se completa.

Clave `tarot:settings:v1` después del cambio:

| Campo | Persistido |
| --- | --- |
| `version` | sí, siempre `1` |
| `activeDeckId` | sí |
| `activeSpreadId` | sí |
| `defaultSpreadId` | no; se ignora si existe |
| `showDebugBar` | sí |
| `showSpreadStrip` | sí |
| `showCardDescription` | sí |
| `showPositionDescription` | sí |

Cadena de arranque de la tirada:

1. `?spread=<id>` de la URL.
2. `activeSpreadId` persistido.
3. `DEFAULT_SPREAD_ID = 'celtic-cross'`.
4. `onboarding`.

`restoreDefaults` vuelve a `celtic-cross` por HTTP o al onboarding por `file://`, como hasta ahora, pero sin tocar ninguna default. Para que `celtic-cross` esté disponible aunque la tirada activa sea una variante, se registra también en la precarga del administrador.

## Interfaz

La pestaña «Tiradas» muestra solo:

- El distintivo `ACTIVA` en la tirada en uso.
- El botón «Usar esta tirada», deshabilitado si la fila seleccionada ya es la activa.
- El JSON de la definición y «Cargar por id» sin cambios.

Desaparecen el distintivo `DEFAULT` y el botón «Usar como default». El texto de ayuda de la lista y de restauración se ajusta para no mencionar una tirada por defecto configurable.

## Plan de implementación

1. **Contrato y estado.** Quitar `defaultSpreadId` de `DEFAULT_SETTINGS`, de `readSettings`, de los refs, de `restoreDefaults`, del arranque y del retorno del `setup`. Inicializar la tirada activa con `DEFAULT_SPREAD_ID` y la selección con la tirada activa. Prueba manual: la app arranca; no queda ninguna referencia a `defaultSpreadId`.
2. **Administrador y respaldo.** Quitar `applyDefaultSpread`, el botón y el distintivo; registrar `celtic-cross` en `PRELOAD_SPREAD_IDS` para que restaurar y la lista del administrador lo tengan disponible aunque la activa sea una variante. Prueba manual: la pestaña «Tiradas» muestra solo `ACTIVA` y «Usar esta tirada»; activar una tirada reinicia mazo y tirada y persiste solo `activeSpreadId`; restaurar vuelve a `celtic-cross` por HTTP.
3. **Persistencia.** Comprobar que un JSON antiguo con `defaultSpreadId` se ignora, que la siguiente escritura no lo conserva, que `version` sigue en `1` y que restaurar borra la clave. Prueba manual: recargar con un JSON antiguo; cambiar de tirada; inspeccionar la clave.
4. **Documentación.** Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`; añadir una nota de superación en SPEC 15 y SPEC 18. Prueba manual: buscar `defaultSpreadId`, «Usar como default» y `DEFAULT` en la documentación actual.
5. **Verificación final.** Probar por HTTP y por `file://`, comprobar consola, `node --check`, `git diff --check` y que `specs/.spec-config.yml` no cambió.

## Criterios de aceptación

- [x] `DEFAULT_SETTINGS` no incluye `defaultSpreadId`.
- [x] `readSettings` ignora `defaultSpreadId` aunque sea un id válido.
- [x] La app no expone `defaultSpreadId` ni `applyDefaultSpread` en el `setup`.
- [x] La tirada activa inicial se obtiene de `DEFAULT_SPREAD_ID`, no de una default persistida.
- [x] La cadena de arranque es URL → activa → `DEFAULT_SPREAD_ID` → onboarding.
- [x] La pestaña «Tiradas» no muestra «Usar como default» ni el distintivo `DEFAULT`.
- [x] «Usar esta tirada» sigue activando, reiniciando y persistiendo solo `activeSpreadId`.
- [x] `restoreDefaults` no modifica ninguna default y sigue volviendo a `celtic-cross` por HTTP u onboarding por `file://`.
- [x] `celtic-cross` está precargado por HTTP aunque la tirada activa sea una variante.
- [x] Un JSON antiguo con `defaultSpreadId` arranca sin errores y la siguiente escritura ya no contiene el campo.
- [x] `version: 1` y `tarot:settings:v1` no cambian.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` describen el comportamiento nuevo.
- [x] SPEC 15 y SPEC 18 indican que la default persistida queda superada.
- [x] El CRUD futuro sigue referenciado como SPEC 19.
- [x] No hay errores de JavaScript ni cambios en `specs/.spec-config.yml`.
- [x] Los identificadores están en inglés; los textos visibles, en español.

## Decisiones

- **Sí:** una sola acción, «Usar esta tirada». Activar ya persiste la tirada y el arranque la prioriza.
- **Sí:** respaldo fijo `celtic-cross` / onboarding. Cubre el caso de un id activo que ya no se puede cargar sin añadir un estado configurable.
- **Sí:** mantener `version: 1` y la misma clave. La lectura tolerante permite ignorar el campo antiguo sin migración.
- **Sí:** eliminar el distintivo `DEFAULT`. Sin una default configurable, sería permanente y engañoso.
- **No:** sustituirlo por una estrella o casilla de favorita. Repetiría el mismo estado con otra interfaz.
- **No:** cambiar la confirmación, `restartGame`, la carga por id o el CRUD de SPEC 19.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un JSON antiguo conserva `defaultSpreadId` y se reescribe | `readSettings` no lo lee y `storedSettings` parte de `DEFAULT_SETTINGS`; la siguiente escritura lo elimina. |
| Alguien espera que la tirada marcada como default siga mandando al arrancar | Documentar que el respaldo es `celtic-cross` u onboarding; la tirada activa sigue siendo la preferida. |
| Queda una referencia al botón o al estado en la documentación | Buscar `defaultSpreadId`, `Usar como default` y `DEFAULT` en los documentos actuales. |
| Se rompe la restauración al quitar el ref | `restoreDefaults` ya usa `DEFAULT_SPREAD_ID`; solo hay que eliminar la asignación. |
| Cambiar la selección inicial del administrador altera el JSON mostrado | La selección se fija con la tirada activa al abrir el administrador; el valor inicial solo aplica antes de abrirlo. |

## Lo que **no** está en este spec

- Elegir una tirada favorita o predeterminada desde la interfaz.
- Cambiar la tirada activa, la confirmación con cartas o la ruta de reinicio.
- Modificar mazos, `DEFAULT_DECK_ID`, onboarding o carga por id.
- CRUD, editor JSON o gestión de imágenes (SPEC 19).
- Cambios en `specs/.spec-config.yml`.

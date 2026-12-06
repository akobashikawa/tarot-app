# SPEC 21 — Ajustes de visibilidad y nombres de las franjas

> **Estado:** Implementado
> **Depende de:** SPEC 15, SPEC 16, SPEC 20
> **Fecha:** 2026-12-05
> **Objetivo:** Ocultar la franja de debug por defecto y simplificar los nombres de sus dos interruptores en «Ajustes».

## Por qué existe este spec

La franja de debug es una ayuda de desarrollo, pero arranca visible y
«Restaurar valores por defecto» vuelve a mostrarla. Además, los nombres de los
interruptores indican una posición que no aporta nada al usuario:

- «Zona de debug inferior».
- «Franja superior de la tirada».

Este spec deja la franja de debug oculta por defecto y usa nombres sin
posición: «Franja de debug» y «Franja de tirada».

## Alcance

**In:**

- Cambiar `DEFAULT_SETTINGS.showDebugBar` a `false`.
- Hacer que «Restaurar valores por defecto» deje `showDebugBar` en `false`.
- Renombrar el interruptor «Zona de debug inferior» a «Franja de debug».
- Renombrar el interruptor «Franja superior de la tirada» a «Franja de tirada».
- Actualizar el texto de restauración para no prometer que ambas franjas se
  muestran.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y el fragmento
  de `DEFAULT_SETTINGS` de SPEC 20.

**Fuera de alcance:**

- Cambiar los identificadores internos `showDebugBar`, `showSpreadStrip`,
  `.debug-bar` o `.spread-strip`.
- Cambiar la posición, el aspecto o el contenido de las franjas.
- Cambiar el comportamiento de la franja de tirada, que sigue visible por
  defecto.
- Cambiar preferencias ya guardadas: un `showDebugBar: true` persistido se
  respeta.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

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

- `version: 1` y la clave `tarot:settings:v1` no cambian.
- `readSettings` sigue aceptando `showDebugBar` solo si es booleano.
- Una preferencia guardada con `true` se conserva.
- `restoreDefaults` fija `showDebugBar` en `false`, `showSpreadStrip` en `true`
  y las descripciones en `true`, y borra la clave.

## Interfaz

En «Ajustes», los cuatro interruptores quedan:

1. Franja de debug — desmarcado por defecto.
2. Franja de tirada — marcado por defecto.
3. Descripción de la carta — marcada por defecto.
4. Descripción de la posición — marcada por defecto.

El texto de restauración pasa a hablar de «restaurar la visibilidad por
defecto de las franjas y las descripciones», sin decir que ambas franjas se
muestran.

## Plan de implementación

1. **Preferencias.** Cambiar el default y la restauración de `showDebugBar` a
   `false`. Prueba manual: con la clave ausente, la franja de debug no aparece;
   con `showDebugBar: true` guardado, sí aparece; restaurar la oculta y borra la
   clave.
2. **Textos.** Renombrar los dos interruptores y ajustar la nota de
   restauración. Prueba manual: «Ajustes» muestra «Franja de debug» y «Franja
   de tirada»; no quedan los nombres antiguos en la interfaz.
3. **Documentación.** Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`,
   `PLAN.md` y SPEC 20. Prueba manual: buscar los nombres antiguos y comprobar
   que solo aparecen en documentación histórica.
4. **Verificación final.** HTTP y `file://`, `node --check`, `git diff --check`
   y `specs/.spec-config.yml` sin cambios.

## Criterios de aceptación

- [x] `DEFAULT_SETTINGS.showDebugBar` vale `false`.
- [x] La franja de debug no aparece con la clave ausente.
- [x] Una preferencia guardada con `showDebugBar: true` sigue mostrándola.
- [x] «Restaurar valores por defecto» deja la franja de debug oculta.
- [x] Los interruptores dicen «Franja de debug» y «Franja de tirada».
- [x] La nota de restauración no promete que ambas franjas se muestran.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y SPEC 20 reflejan el
      nuevo comportamiento.
- [x] No se renombran identificadores internos ni se cambia `version: 1`.
- [x] No hay errores de JavaScript ni cambios en `specs/.spec-config.yml`.

## Decisiones

- **Sí:** `showDebugBar: false` por defecto. Es información de desarrollo y no
  debe ocupar espacio en el uso normal.
- **Sí:** respetar un `true` ya persistido. El cambio afecta al default y a la
  restauración, no a una elección explícita del usuario.
- **Sí:** «Franja de debug» y «Franja de tirada». Son simétricos y no indican
  una posición que no aporta.
- **Sí:** mantener los identificadores internos. El cambio es de producto y de
  textos, no de contrato de código.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Alguien espera ver la franja de debug al arrancar | Sigue disponible en «Ajustes» y se explica que está oculta por defecto. |
| Restaurar muestra la franja por una asignación antigua | Cambiar también `restoreDefaults`, no solo el default. |
| Quedan textos antiguos en la documentación | Buscar «Zona de debug inferior» y «Franja superior de la tirada». |
| El `v-if` no oculta la franja y solo cambia el checkbox | Comprobar el DOM con la clave ausente y tras restaurar. |

## Lo que **no** está en este spec

- Cambiar el diseño o la posición de las franjas.
- Renombrar `showDebugBar`, `showSpreadStrip` o sus clases CSS.
- Cambiar la franja de tirada por defecto.
- Persistir la pestaña del administrador o el estado de la partida.
- Cambios en `specs/.spec-config.yml`.

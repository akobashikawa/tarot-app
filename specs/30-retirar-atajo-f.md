# SPEC 30 — Retirar el atajo `F` y unificar el toggle de overlays

> **Estado:** Implementado
> **Depende de:** SPEC 14, SPEC 17, SPEC 23, SPEC 25
> **Fecha:** 2026-12-07
> **Objetivo:** Dejar el toggle de overlays con un único comando, accionado por el tap de cada pantalla, y retirar la tecla `F` antes de añadir el control por teclado (SPEC 31).

> **Nota (SPEC 30):** habilita SPEC 31. El teclado volverá a ofrecer un atajo de
> overlays (`S`), pero como el tap de la pantalla, sin arrastrar la historia de
> `F`.

## Por qué existe este spec

Hoy `F` (SPEC 23) es el único atajo de la app y alterna el modo enfoque. Al
diseñar el control por teclado aparece un problema de encaje: el mapa natural
pone `S` en el centro de `Q/W/E/A/D/Z/X/C`, es decir, en el tap del puntero. Si
`S` nace como «la tecla que sustituye a `F`», el atajo arrastra una identidad
propia —tecla suelta, excepción en el despachador, historia del modo enfoque— y
deja de ser el tap.

Separar los dos cambios elimina esa deuda:

1. Este spec deja **un solo** comando de overlays y **ningún** atajo.
2. SPEC 31 añade el teclado sobre ese escenario: `S` es el tap, sin excepciones.

Además, retirar `F` no es inocuo por sí solo. Hoy `F` y el tap del puntero
llegan al mismo estado visible por caminos distintos:

| Entrada | Comando | Al ocultar |
| --- | --- | --- |
| `F` | `toggleOverlays` | `overlaysHidden = true` |
| Tap del puntero | `toggleSpreadStripRevealed` | `spreadStripRevealed = false` |

Como `overlaysAreHidden` es `overlaysHidden || (mazo && !spreadStripRevealed)`,
si se ocultan los overlays desde la tirada y se vuelve al mazo, el tap del
puntero no puede recuperarlos: pone `spreadStripRevealed` en `true`, pero
`overlaysHidden` sigue en `true`. Quitar `F` sin unificar el tap dejaría ese
estado sin ninguna salida. Por eso la unificación es parte de este spec, no un
extra.

## Alcance

**In:**

- Eliminar el manejo de `F`: borrar `onKeyDown` y su
  `window.addEventListener('keydown', …)`. No queda ningún atajo de teclado
  hasta SPEC 31.
- Hacer que el tap simple del puntero del mazo llame a `toggleOverlays`, dentro
  de la misma ventana de ~300 ms que lo separa del doble toque de volteo.
- Retirar `toggleSpreadStripRevealed` (queda sin usos).
- Dejar `spreadStripRevealed` como pestillo de un solo sentido: solo pasa de
  `false` a `true` al revelar. El arranque oculto de SPEC 25 se conserva.
- Mantener `overlaysHidden`, `overlayStatus`, el tap del fondo de la tirada y
  las condiciones `overlaysAreHidden` y `showSpreadStripVisible` sin cambios.
- Anunciar también desde el tap del puntero (`overlayStatus`, `aria-live`).
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`, y añadir la
  nota «(SPEC 30)» en SPEC 23 y SPEC 25.

**Fuera de alcance:**

- Añadir cualquier atajo de teclado nuevo (SPEC 31).
- Cambiar el doble toque, el arrastre, el barajado o el reinicio.
- Quitar el modo enfoque, su estado o el tap del fondo de la tirada.
- Cambiar «Ajustes», `showSpreadStrip` o su restauración.
- Persistir `overlaysHidden` o `spreadStripRevealed`.
- Reiniciar los overlays en `restartGame`.
- Reordenar capas o tokens `--z-*`.
- Cambiar `tarot:settings:v1` o los contratos JSON de mazos y tiradas.
- Eventos, bus, store, colas FIFO o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de estado

```js
// El comando no cambia: cambian sus llamadores.
const toggleOverlays = () => {
  if (overlaysAreHidden.value) {
    overlaysHidden.value = false;
    // En el mazo, el primer revelado enciende el pestillo de SPEC 25.
    if (activeScreen.value === 'deck') spreadStripRevealed.value = true;
    overlayStatus.value = 'Franjas visibles';
  } else {
    overlaysHidden.value = true;
    overlayStatus.value = 'Franjas ocultas';
  }
};

// Pestillo: solo false -> true. El arranque oculto depende de que empiece false.
const spreadStripRevealed = ref(false);

// Tap del puntero: se conserva el temporizador de ~300 ms que lo separa del
// doble toque de volteo; solo cambia la accion que vence.
deckTapTimer = setTimeout(() => {
  pendingDeckTap.value = null;
  deckTapTimer = null;
  toggleOverlays();            // antes: toggleSpreadStripRevealed()
}, 300);
```

Estados resultantes:

| Estado | `overlaysHidden` | `spreadStripRevealed` | Mazo | Tirada |
| --- | --- | --- | --- | --- |
| Arranque | `false` | `false` | oculto | oculto |
| Tras revelar | `false` | `true` | visible | visible |
| Tras ocultar | `true` | `true` | oculto | oculto |
| Tras volver a revelar | `false` | `true` | visible | visible |

## Comportamiento

- **Arranque:** la franja del mazo y las descripciones siguen ocultas hasta el
  primer tap (SPEC 25 sin cambios).
- **Tap del puntero:** revela la franja y, si la cima está boca arriba, su
  descripción; el siguiente tap oculta todo. Idéntico a lo que hacía `F`.
- **Doble toque en el puntero:** sigue volteando la cima; la ventana de ~300 ms
  no cambia.
- **Ocultar en la tirada y volver al mazo:** el tap del mazo recupera la
  visibilidad; el estado sin salida desaparece.
- **Ocultar en el mazo y pasar a la tirada:** las descripciones siguen ocultas.
  Es la consecuencia de tener un único toggle; se acepta y se documenta.
- **`F`:** no hace nada en ninguna pantalla; no queda listener de teclado.
- **«Ajustes»:** `showSpreadStrip` sigue mandando. Desmarcada, el tap no muestra
  la franja (sí la descripción de la cima según su preferencia) y el anuncio
  puede decir «visibles» sin que se vea la franja: comportamiento ya existente
  con `F`, que se documenta.
- **`restartGame`:** no toca `overlaysHidden` ni `spreadStripRevealed`; el modo
  enfoque sobrevive al reinicio, como hoy. No se persiste.

## Plan de implementación

1. **Retirar `F`.** Borrar `onKeyDown` y su registro en `onMounted` (el
   `window.addEventListener('keydown', …)`). Prueba manual: `F` no hace nada en
   ninguna pantalla; el resto de la app no cambia y no queda ningún listener
   global de `keydown` huérfano.
2. **Unificar el tap.** Cambiar la acción del temporizador del tap del puntero
   de `toggleSpreadStripRevealed` a `toggleOverlays`; borrar
   `toggleSpreadStripRevealed`; comprobar que `spreadStripRevealed` solo se
   escribe a `true`. Prueba manual: arranque oculto; el tap revela y oculta;
   ocultar en la tirada y recuperar desde el mazo; el doble toque sigue
   volteando; el doble toque en la franja sigue abriendo la tirada.
3. **Anuncio y documentación.** Verificar `overlayStatus` en ambos taps;
   actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y las notas de
   SPEC 23 y SPEC 25. Prueba manual: el lector anuncia el cambio desde el
   puntero; no queda `F` como atajo vigente.

## Criterios de aceptación

- [x] `F` no hace nada en el mazo, la tirada ni el administrador.
- [x] No queda ningún listener global de `keydown` (los `@keydown.enter` de
      los campos del administrador no cuentan).
- [x] Al arrancar, la franja del mazo y las descripciones siguen ocultas.
- [x] Un tap simple en el puntero las muestra; otro las oculta.
- [x] Con la cima boca abajo, el tap muestra la franja y no una descripción
      vacía.
- [x] Ocultar desde la tirada y volver al mazo: el tap recupera la visibilidad.
- [x] Ocultar en el mazo y pasar a la tirada: las descripciones siguen ocultas.
- [x] El doble toque en el puntero sigue volteando la cima (~300 ms).
- [x] El doble toque sobre la franja visible sigue abriendo la tirada.
- [x] `spreadStripRevealed` no vuelve a `false` en la sesión; recargar lo
      reinicia.
- [x] `overlayStatus` anuncia desde el tap del puntero.
- [x] «Franja de tirada» desmarcada sigue impidiendo la franja.
- [x] `restartGame` no reinicia los overlays.
- [x] HTTP y `file://` arrancan sin errores de JavaScript.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md`, SPEC 23 y SPEC 25
      describen el toggle único y la retirada de `F`.
- [x] `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` no
      cambian.

## Decisiones

- **Sí:** retirar `F` antes de implementar el teclado, en una spec propia: el
  cambio es pequeño, revisable y reversible.
- **Sí:** unificar el tap con `toggleOverlays`. Sin `F`, es lo que evita el
  estado sin salida; no es opcional.
- **Sí:** `spreadStripRevealed` como pestillo de un solo sentido; el arranque
  oculto queda como estado inicial, no como alternancia.
- **Sí:** conservar la ventana de ~300 ms del tap para que el doble toque siga
  volteando.
- **Sí:** borrar el listener de teclado entero; SPEC 31 lo reintroduce con su
  capa de entrada.
- **Sí:** aceptar que ocultar en una pantalla se conserve en la otra.
- **No:** alias de `F` ni atajo nuevo aquí.
- **No:** persistir el estado de overlays.
- **No:** tocar el modo enfoque, sus preferencias o sus capas.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Entre SPEC 30 y SPEC 31 no hay ningún atajo | Ventana corta y sin pérdida funcional: el puntero y el fondo siguen alternando. |
| La unificación cambia la visibilidad al cruzar pantallas | Es la consecuencia aceptada; se documenta y es reversible con una línea. |
| El pestillo hace que el arranque oculto ocurra una sola vez | Es el comportamiento de SPEC 25; recargar lo reinicia. |
| Queda alguna mención de `F` en documentos o pruebas | Buscar `F` en `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y SPEC 23/25. |
| Con la franja desmarcada, el anuncio dice «visibles» sin franja | Comportamiento preexistente con `F`; se documenta en el README. |
| `overlaysHidden` sobrevive al reinicio y sorprende | Ya ocurre hoy; este spec lo deja escrito y no lo persiste. |

## Lo que **no** está en este spec

- El control por teclado y su mapa (SPEC 31).
- El modo enfoque: estado, preferencias y anuncio (SPEC 23).
- La franja bajo demanda y su descripción (SPEC 25).
- La franja de debug (SPEC 16) y las capas de feedback (SPEC 24).
- Persistencia, contratos JSON y la configuración del flujo de specs.
- Eventos, bus, store, colas FIFO o tests automatizados.

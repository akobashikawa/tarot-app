# SPEC 57 — Pista de inactividad del puntero

> **Estado:** Implementado
> **Depende de:** SPEC 01, 24, 25, 35, 39, 42, 47
> **Fecha:** 2027-01-02
> **Objetivo:** Enseñar sin texto el gesto del puntero —pulsarlo y arrastrarlo a una esquina— mediante una pista visual que aparece cuando la persona está inactiva ante una baraja intacta.

## Por qué existe este spec

La revisión del tutorial (SPEC 56) mostró que una persona nueva no identifica el puntero central ni descubre que puede arrastrarse: la baraja parece lista y la pantalla no ofrece ninguna entrada. El spec de producto ya describía esta pista —«la primera vez, se muestra el puntero iluminado, emitiendo ondas sutiles» y, tras mucho tiempo sin moverse, «primero empieza a iluminarse, luego emite ondas y luego muestra la guía»—, pero SPEC 01, 14, 15, 24, 26 y 41 la fueron aplazando.

La pista usa el propio vocabulario visual de la app (el puntero, las esquinas y sus tonos) para enseñar un solo gesto: arrastrar el puntero a la esquina de ayuda, que es el centro de navegación (SPEC 42). Sin texto, sin narración, sin comandos nuevos y sin persistencia.

## Alcance

**Dentro:**

- `public/js/core/idle-hint.js`: módulo puro con `IDLE_HINT_DELAY_MS` (6000) y la regla `shouldShowIdleHint({ activeScreen, isDeckBusy, isDragging, hasFreshReading, hintLearned })`, probada con `node --test`.
- `public/js/ui/idle-hint-session.js`: `createIdleHintSession({ timers })`, dueña del estado efímero (SPEC 47), con `isInviting`, `notifyActivity()` (apaga y rearma la cuenta), `markLearned()` y `reset()`; un único temporizador, con clave `idle-hint`, en la bolsa `createTimers`.
- Tres momentos visuales, solo CSS y sin texto:
  1. **Respiración:** a los 6 s sin acción, `.pointer.inviting` respira con un resplandor suave (~2.4 s por ciclo).
  2. **Fantasma:** unos 3 s después, un `.gesture-ghost` —copia tenue del puntero— viaja en diagonal (~45°) hacia la esquina superior derecha (~1.4 s) dentro de una frase de ~8 s que se repite mientras dure la inactividad, y para en el punto de esa diagonal que completa el gesto.
  3. **Destino:** la esquina superior derecha se enciende en tono de ayuda (verde) al llegar el fantasma y se apaga con la frase. Fantasma y esquina comparten la misma frase temporal para no desincronizarse.
- El fantasma y el encendido viven dentro de `.gesture-feedback-layer` (`--z-feedback`, ya existente): la capa sigue siendo `aria-hidden` y `pointer-events: none`. No se añaden tokens `--z-*` ni `--tone-*`: el verde es el `tone-help` existente.
- `hasFreshReading` (computed en `app.js`): la lectura no ha empezado —sin cartas colocadas, sin cartas boca arriba y sin historial de colocaciones—. No mira el orden ni las invertidas. SPEC 58 lo reutiliza para la confirmación del reinicio.
- Condiciones de la pista: pantalla `deck`, `!isDeckBusy`, sin arrastre en curso, `hasFreshReading` y sin esquina completada con el puntero en esta sesión. `markLearned()` se llama la primera vez que un arrastre del puntero completa una esquina; las teclas no la marcan.
- `notifyActivity()` se llama desde los puntos de entrada existentes —`onKeyDown` y un listener de `pointerdown` en `window` (las capas fijas cubren toda la pantalla, pero el contenedor `#app` es solo una columna central)— y `watch(activeScreen)` rearma la cuenta al volver a la baraja. `resetReading` limpia la sesión con su `reset()`. Cualquier entrada apaga la pista al instante.
- `prefers-reduced-motion`: resplandor fijo en el puntero y esquina superior derecha encendida en tono de ayuda, sin viaje del fantasma (mismo criterio que SPEC 39/40: se conserva el estado informativo y se retira el movimiento).
- Actualizar `README.md` (secciones «Guía» y «Puntero»: la pista tal cual se implementa; el globo informativo queda aplazado) y `AGENTS.md`.

**Fuera de alcance:**

- Globo informativo con botón, rótulos o cualquier texto en pantalla.
- Persistir que la pista ya se mostró: ningún cambio en `SETTINGS_FIELDS` ni en `tarot:settings:v1`.
- Pistas en la pantalla de tiradas, la cuadrícula, la ayuda o el administrador; rotación entre esquinas; señalizar el barajado largo o los lados.
- Cambios en `COMMAND_CATALOG`, en los gestos, en el tap del puntero (SPEC 25) o en la franja de debug.
- Sonido, vibración o tutorial interactivo por pasos.

## Modelo de datos

No hay datos nuevos ni persistencia. Solo estado efímero con dueño y fuentes:

```text
public/js/core/idle-hint.js        # IDLE_HINT_DELAY_MS + shouldShowIdleHint (puro)
public/js/ui/idle-hint-session.js  # createIdleHintSession: isInviting, notifyActivity, markLearned, reset
public/js/app.js                   # hasFreshReading, showIdleHint, cableado de actividad y aprendizaje
public/index.html                  # clase inviting en .pointer y .gesture-ghost en la capa de feedback
public/styles/deck.css             # respiración del puntero
public/styles/feedback.css         # fantasma, esquina encendida y bloque de movimiento reducido
tests/idle-hint.test.js
```

## Plan de implementación

1. `core/idle-hint.js` con la constante y la regla pura, y `tests/idle-hint.test.js` con reloj falso: la regla no muestra con pantalla ajena, baraja ocupada, arrastre, lectura empezada o pista aprendida, y muestra en caso contrario.
2. `hasFreshReading` en `app.js` y `createIdleHintSession` conectada a `createTimers`; llamar a `notifyActivity()` desde `onKeyDown` y desde un listener de `pointerdown` en `window`; `watch(activeScreen)` rearma y `resetReading` llama a `reset()`.
3. Marcado y estilos: clase `inviting` en `.pointer`, `.gesture-ghost` y esquina encendida en tono de ayuda dentro de `.gesture-feedback-layer`; frases CSS sincronizadas; bloque `prefers-reduced-motion` en `feedback.css`.
4. `markLearned()` en el punto único donde el arrastre del puntero completa una esquina, y `showIdleHint` como computed que combina la sesión y las condiciones.
5. Documentación (README, AGENTS) y matriz manual.

## Criterios de aceptación

- [x] Tras 6 s sin acción ante una baraja intacta, el puntero respira; unos 3 s después el fantasma viaja a la esquina superior derecha y la enciende en verde; la frase se repite mientras dure la inactividad.
- [x] Cualquier tecla, toque o arrastre apaga la pista al instante y reinicia la cuenta.
- [x] No aparece con cartas colocadas o boca arriba, en otras pantallas, durante barajado o animaciones bloqueantes, ni tras completar una esquina con el puntero en la sesión.
- [x] Con `prefers-reduced-motion`, resplandor fijo y esquina encendida, sin viaje.
- [x] La capa de feedback sigue `aria-hidden` y `pointer-events: none`; no hay tokens `--z-*` ni `--tone-*` nuevos.
- [x] El tap del puntero (SPEC 25), los comandos y la persistencia no cambian; `npm test` pasa.

## Pruebas

| Comprobación | Resultado esperado |
| --- | --- |
| `tests/idle-hint.test.js` | La regla pura decide con y sin cada condición; la sesión arma a los 6 s, rearma con actividad y limpia con `reset()`, todo con reloj falso. |
| `tests/styles.test.js` | El fantasma vive dentro de `.gesture-feedback-layer`, el bloque de movimiento reducido lo cubre y no aparecen tokens nuevos. |
| Navegador tras 6 s de quietud | Respiración, fantasma hacia la esquina de ayuda y esquina verde, repetidos mientras no haya entrada. |
| Navegador con lectura en curso | La pista no aparece aunque la persona esté quieta. |
| Navegador con movimiento reducido | Resplandor fijo y esquina encendida, sin desplazamiento del fantasma. |
| Navegador a 320 px | El viaje del fantasma no desborda y la esquina queda visible. |

## Decisiones

- **D1 — Sin texto ni globo.** La pista enseña con el vocabulario visual que la persona verá al hacer el gesto real; el globo con botón del README queda aplazado a otra spec.
- **D2 — Un solo destino: ayuda, por el camino que funciona.** Es el centro de navegación (SPEC 42): un gesto enseñado destapa el diagrama, las tablas, el glosario, el admin y el reinicio. El fantasma viaja en diagonal (~45°) porque la esquina se completa con arrastres diagonales (pendiente ~0,81–3,25 sobre los umbrales de la carta): apuntar recto al centro del cuadrante dispararía el gesto cardinal derecho.
- **D3 — Efímera y sin memoria.** No se persiste nada: «primera vez» equivale a baraja intacta más inactividad, y volver a ver la pista es inofensivo.
- **D4 — «Intacta» ignora orden e invertidas.** Barajar u ordenar no es empezar una lectura; `hasFreshReading` mira solo colocadas, boca arriba e historial, y SPEC 58 lo reutiliza para la confirmación del reinicio.
- **D5 — Solo el gesto marca «aprendida».** Completar una esquina arrastrando el puntero apaga la pista por el resto de la sesión; el teclado no, porque la pista enseña el puntero.
- **D6 — Dueño único (SPEC 47).** Un temporizador con clave en `createTimers`, `reset()` en `resetReading` y cero `let *Timer` sueltos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La pista distrae durante una pausa para reflexionar | Solo aparece con `hasFreshReading` y se apaga con la primera entrada. |
| El fantasma se lee como algo pulsable | Vive en una capa `aria-hidden` sin `pointer-events` y desaparece al tocar. |
| Fantasma y esquina se desincronizan | Una sola frase temporal compartida por ambos elementos. |
| El viaje es largo en pantallas pequeñas | El fantasma parte del puntero y se desvanece antes del borde; revisar a 320 px. |

## Lo que **no** está en esta spec

Globo informativo con botón «Ver la guía», rótulos de texto, persistencia del «ya vista», pistas en otras pantallas o para otros gestos, rotación de destinos, sonido y tutorial por pasos. Cada uno de esos cambios requiere otra spec.

# SPEC 05 — El barajado por presión larga

> **Estado:** Implementado
> **Depende de:** SPEC 02, SPEC 04
> **Fecha:** 2026-09-26
> **Objetivo:** Añadir el barajado del mazo: mantener pulsado el puntero más de 2 s sin moverse arma el gesto con un círculo que crece hasta el disco completo y titila; moverlo hace rotar la cima en vivo, y al soltar se aplica el barajado real (Fisher-Yates) al mazo restante; soltar sin mover cancela.

> **Nota (SPEC 26):** el barajado conserva la orientación de cada carta; no
> repone dorsos.

## Por qué existe este spec

El barajado fue diferido como «presión larga» en SPEC 02, 03 y 04. Es el primer gesto con dimensión temporal (tiempo de pulsación) en un modelo puramente espacial (desplazamientos desde el centro), y completa el lenguaje visual de los indicadores de SPEC 04: cuarto de disco = esquina, medio disco = lado cardinal, disco completo = barajado. Además refina la línea del README: la presión pasa del mazo al puntero, con armado, cancelación y confirmación por movimiento.

## Alcance

**In:**

- Mantener pulsado el puntero (el «botón central») sin moverse durante más de 2 s arma el barajado: al pulsar aparece un círculo con el mismo diámetro que el puntero (48 px) que crece de forma acelerada durante el conteo hasta el disco completo (radio 88 px, mismo dorado tenue que cuadrantes y semicírculos, hijo del puntero para acompañarlo); al armarse (2000 ms) el disco completo empieza a titilar (~5 veces por segundo).
- Tolerancia de vibración de 10 px (desplazamiento desde el punto de pulsación): superarla antes de armar cancela el conteo y el arrastre es un gesto normal de SPEC 04.
- Armado y soltar sin moverse: cancelación sin efectos — el círculo se apaga, nada ocurre.
- Armado y mover más de 10 px en cualquier dirección: modo barajado — el círculo (titilando desde el armado) acompaña al puntero, la cima rota cartas cada ~100 ms (`push(shift())`, visible en la zona de coordenadas y en la cara si estaba boca arriba) y los gestos e indicadores normales quedan suspendidos (cima neutral, sin semicírculos ni cuadrantes, sin volteo; el `end` no completa ningún gesto de carta).
- El modo barajado continúa, aunque el dedo se detenga, hasta soltar; al soltar se aplica un único Fisher-Yates in situ al mazo restante (la cima actual incluida), la nueva cima aparece con el dorso y el puntero regresa al centro como siempre.
- La tirada no se toca: las cartas colocadas permanecen; el barajado funciona con la tirada completa o incompleta.
- Actualizar la línea de la pulsación larga del README («Pantalla del mazo») con la mecánica final.

**Fuera de alcance (para specs futuros):**

- Acciones de esquina e iconos accionables (spec propio).
- Barajar o resetear las cartas ya colocadas en la tirada.
- Estados del puntero por inactividad en reposo, sin pulsar (iluminación, ondas, guía del README).
- Subconjuntos configurables del mazo y administrador.
- Persistencia entre sesiones (nada se guarda).
- Cualquier cambio en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Barajado por presión larga: la dimensión temporal de los gestos
// (hasta SPEC 04 todos eran espaciales: desplazamientos desde el centro)
const conteando = ref(false); // pulsado: el círculo crece del diámetro del puntero al disco completo
const armado = ref(false);    // 2000 ms sin moverse: disco completo, titilando hasta soltar
const barajando = ref(false); // armado + movimiento: la cima rota cartas en vivo

// Fisher-Yates in situ sobre el mazo restante (incluida la cima actual);
// se aplica una única vez, al soltar en modo barajado
const barajar = (mazo) => { /* … */ };
```

Convenciones:

- Temporizador de armado: 2000 ms desde la pulsación (evento `down` de interact: el `start` del drag no se dispara en una pulsación quieta); se cancela si el puntero supera la tolerancia antes de armar o si se suelta antes.
- Círculo: crece de forma acelerada (`ease-in`) con `transition` (48 px → 176 px durante los 2000 ms) y al armarse titila con `animation` (~5 pulsos por segundo) hasta soltar.
- Tolerancia de vibración: 10 px (`|posX| > 10 || |posY| > 10`): antes de armar cancela el conteo; con el gesto armado dispara el modo barajado.
- Ciclo en vivo: `mazo.value.push(mazo.value.shift())` cada ~100 ms mientras `barajando`; el orden real lo fija Fisher-Yates al soltar.
- Mientras `barajando`, `direccion` devuelve `null` (y con ella `ladoEncendido` y `esquinaEncendida`): gestos e indicadores suspendidos.
- Al soltar en modo barajado: `barajar(mazo.value)` y `bocaArriba.value = false`; el resto del `end` es el regreso habitual del puntero a (0, 0).

## Plan de implementación

1. **Armar: mantener pulsado sin moverse.** En `start` lanzar el temporizador de 2000 ms (limpio en `end` y en `start`, idempotente); en `move`, si `!armado` y el desplazamiento supera 10 px, cancelarlo (gesto normal); al disparar, `armado = true`. Añadir el círculo (disco de radio 88 px, hijo del puntero) encendido con `armado` y prevenir `contextmenu` sobre el puntero. Prueba manual: mantener pulsado 2 s y ver el círculo encendido; moverse antes y comprobar que no se enciende y los gestos siguen igual.
2. **Cancelar: soltar sin mover.** En `end` con `armado && !barajando`: apagar el círculo y no hacer nada más. Prueba manual: armar, soltar: la cima y el orden de `vm.mazo` quedan intactos y el puntero regresa al centro.
3. **Modo barajado: mover con el gesto armado.** En `move` con `armado` y desplazamiento superando 10 px: `barajando = true`, intervalo de ~100 ms que rota la cima (`push(shift())`) y titileo del círculo (pulso de opacidad CSS); `direccion` devuelve `null` mientras `barajando`. Prueba manual: armar, arrastrar: el círculo titila acompañando al puntero, la cima cambia de carta cada ~100 ms en la zona inferior y no se enciende ningún indicador; detener el dedo y comprobar que el titileo y el ciclo continúan.
4. **Barajado real al soltar.** En `end` con `barajando`: limpiar el intervalo, `barajar(mazo.value)`, `bocaArriba = false`, apagar círculo y estados. Prueba manual: comparar `vm.mazo` antes y después (el orden cambia); la nueva cima aparece con el dorso; la franja de la tirada queda intacta y los cuatro gestos siguen funcionando.
5. **Actualizar el README.** Reescribir la línea de la pulsación larga en «Pantalla del mazo»: «Si el usuario mantiene pulsado el puntero, un círculo a su alrededor crece durante 2 segundos hasta completarse y titilar: si lo suelta sin mover no ocurre nada, pero si lo mueve en cualquier dirección la carta de la cima va cambiando en vivo hasta que lo suelta y el mazo queda barajado.» Prueba manual: releer la línea y comprobar que describe lo implementado.

## Criterios de aceptación

- [x] Al pulsar el puntero, el círculo aparece con su mismo diámetro (48 px) y crece de forma acelerada hasta el disco completo (radio 88 px, mismo estilo que cuadrantes y semicírculos) durante los 2000 ms del conteo.
- [x] A los 2000 ms, el círculo ya completo empieza a titilar (pulso de opacidad, ~5 por segundo) y sigue titilando hasta soltar.
- [x] Mover el puntero más de 10 px antes de armar cancela el conteo: el círculo se apaga (deja de crecer) y el arrastre es un gesto normal de SPEC 04.
- [x] Soltar armado sin moverse: no ocurre nada — el círculo se apaga, la cima y el orden del mazo quedan intactos y el puntero regresa al centro.
- [x] Mover armado más de 10 px en cualquier dirección dispara el modo barajado: la cima rota cartas cada ~100 ms (visible en la zona de coordenadas y en la cara si estaba boca arriba), con el círculo titilante acompañando al puntero.
- [x] Durante el modo barajado, la cima queda neutral (no acompaña el arrastre, no se voltea) y no se enciende ningún semicírculo ni cuadrante.
- [x] El modo barajado continúa, aunque el dedo se detenga, hasta soltar.
- [x] Al soltar en modo barajado, el mazo restante queda barajado (Fisher-Yates): el orden cambia respecto al previo (comprobable con `vm.mazo`) y la nueva cima aparece con el dorso.
- [x] El barajado incluye la cima actual (aunque estuviera boca arriba) y no altera las cartas colocadas en la tirada (la franja superior queda intacta).
- [x] El barajado funciona con la tirada completa o incompleta, y los gestos izquierda/derecha/arriba/abajo siguen funcionando igual tras barajar.
- [x] Los arrastres que empiezan y terminan en menos de 2 s funcionan exactamente igual que antes de este spec.
- [x] Al soltar en modo barajado no se completa ningún gesto de carta (izquierda/derecha/arriba/abajo).
- [x] En móvil, la pulsación larga no abre el menú contextual ni hace scroll de la página (`touch-action: none`).
- [x] No hay errores en la consola del navegador.
- [x] Identificadores, comentarios y UI en español.

## Decisiones

- **Sí:** el «botón central» es el puntero (decisión del usuario). **No:** la presión sobre la carta: todo gesto pasa por el puntero desde SPEC 01.
- **Sí:** armar a los 2 s de pulsación sin moverse; moverse antes cancela el conteo y el arrastre es un gesto normal (decisión del usuario).
- **Sí:** soltar armado sin mover cancela sin efectos (decisión del usuario).
- **Sí:** mover armado en cualquier dirección dispara el modo barajado hasta soltar, y el barajado real se aplica una única vez al soltar («en vivo + al soltar», decisión del usuario). **No:** reordenar con Fisher-Yates repetidamente durante el arrastre: el resultado final es el mismo y mutaría el estado sin necesidad.
- **Sí:** gestos e indicadores suspendidos durante el modo barajado; al soltar no se completa ningún gesto de carta (decisión del usuario).
- **Sí:** círculo completo alrededor del puntero, radio 88 px y mismo dorado tenue de SPEC 04 (cuarto de disco = esquina, medio = lado, disco completo = barajado), hijo del puntero para acompañarlo; el titileo es un pulso de opacidad.
- **Sí:** ciclo en vivo rotando la cima al fondo cada ~100 ms: la cima cambia de verdad y reutiliza los renders existentes (zona inferior y cara). **No:** vista aparte con nombres al azar: duplicaría el estado de la cima.
- **Sí:** tolerancia de vibración de 10 px, la misma antes (cancelar el conteo) y después de armar (disparar el modo): evita disparos por temblor sin exigir desplazamientos largos.
- **Sí:** la cima conserva su orientación durante el ciclo (si estaba boca arriba se ven los nombres rotar en la cara); al soltar, `bocaArriba = false`: la nueva cima aparece con el dorso, coherente con SPEC 04 («toda carta que entra en el mazo queda boca abajo, preparado para el barajado futuro»).
- **Sí:** el barajado incluye la cima actual y solo reordena el mazo restante; las cartas colocadas en la tirada no se tocan.
- **Sí:** actualizar la línea del README como paso del plan (decisión del usuario). **No:** tocar nada más del README.
- **Sí:** archivo `05-barajar` (decisión del usuario): numeración secuencial y slug en español como los existentes. **No:** «06-shuffle»: dejaría el 05 sin usar y rompería el idioma de los slugs.
- **No:** persistencia, barajar la tirada colocada, subconjuntos de mazo, acciones de esquina: specs propios si llegan.

**Durante la implementación:**

- **Sí:** el círculo aparece al pulsar con el diámetro del puntero (48 px) y crece hasta el disco completo durante los 2000 ms del conteo, de forma acelerada (`ease-in`, petición del usuario durante el Paso 1), en lugar de encenderse ya completo al armarse: el progreso del armado se ve desde el primer instante.
- **Sí:** el titileo empieza al armarse (a los 2000 ms, con el disco ya completo, a ~5 pulsos por segundo; petición del usuario durante el Paso 1) y continúa durante el modo barajado, en lugar de empezar al moverse: el disco completo titilando indica «listo para barajar».
- **Sí:** el conteo arranca en el evento `down` de interact (la pulsación real) y se limpia en `up`/`cancel`, no en el `start` del drag (corrección del Paso 1): el drag no empieza hasta que el puntero se mueve (down→move), así que una pulsación quieta nunca recibiría `start`; `up`/`cancel` se disparan aunque el drag no llegue a empezar, cubriendo el soltar sin arrastre.
- **No:** el evento `hold` de interact para el armado (considerado a sugerencia del usuario durante el Paso 1): se dispara al cumplirse `holdDuration` desde la pulsación aunque el puntero se haya movido (no cancela con el movimiento), así que exigiría un guard aparte para la tolerancia de 10 px; el temporizador propio se cancela en el instante exacto de la excursión y no añade estado.
- **Sí:** conteo de 2000 ms y titileo a ~5 pulsos por segundo (ajuste manual del usuario durante el Paso 1; originalmente 3000 ms y ~4): el armado llega antes y el titileo es más vivo.
- **Sí:** la cancelación (Paso 2) vive en `up`/`cancel` sin rama propia en `end`, quedando cubierta por la corrección del Paso 1: el soltar sin moverse nunca dispara `end` (el drag no llegó a empezar) y, cuando lo dispara, `up` ya se ejecutó antes (interact lanza `up` y luego `end`), así que `armado` es siempre false en `end` y la rama «`armado && !barajando`» prevista sería código muerto; un micro-arrastre (<10 px) cancela igual: sin superar el umbral del gesto, `direccion` es null y no se completa nada.
- **Sí:** el fin del ciclo en vivo (limpiar el intervalo y apagar `barajando` en `end`) se incorporó ya en el Paso 3 —sin el barajado real del Paso 4— para dejar el sistema funcional entre pasos; la dirección se lee en el `end` antes de apagar `barajando`, porque `direccion` depende de él y apagarlo antes completaría un gesto de carta al soltar.
- **Sí:** la línea final del README (Paso 5) describe también el crecimiento del círculo durante el conteo y el titileo desde el armado, actualizando la cita prevista del plan a la mecánica final: la prueba del paso («comprobar que describe lo implementado») lo exige.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Temporizador o intervalo vivos si el arrastre termina de forma anómala | Limpiar el temporizador en `down`/`up`/`cancel` y el intervalo al dispararse (`move`) y en el `end` del drag (idempotentes) |
| Menú contextual del navegador en la pulsación larga táctil | Prevenir `contextmenu` sobre el puntero |

## Qué **no** está en este spec

- Acciones de esquina e iconos accionables.
- Barajar o resetear las cartas colocadas en la tirada.
- Estados del puntero por inactividad en reposo, subconjuntos de mazo, administrador.
- Persistencia entre sesiones.

Cada uno de esos puntos, si llega, va en su propio spec.

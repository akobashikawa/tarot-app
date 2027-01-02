# SPEC 58 — Baraja lista para tirar

> **Estado:** Implementado
> **Depende de:** SPEC 26, 29, 39, 42, 47, 50, 57
> **Fecha:** 2027-01-02
> **Objetivo:** Que la baraja en juego empiece barajada —como espera quien llega— y que ordenarla pase a ser una acción explícita desde la ayuda.

## Por qué existe este spec

La revisión del tutorial (SPEC 56) mostró que una persona nueva asume que la baraja ya está con las cartas al azar. Empezar ordenada nunca fue una decisión de producto: es el comportamiento por defecto de `buildDeck`, que copia las cartas en el orden de la definición. Este spec invierte el defecto: la baraja arranca barajada y el orden de fábrica pasa a ser una acción («⇅ Ordenar») para quien lo quiera.

## Alcance

**Dentro:**

- La baraja en juego se baraja al empezar. `buildShuffledDeck` —construcción, permutación (Fisher–Yates) y orientación de las cartas ocultas según «Barajar puede invertir» (SPEC 29), en un solo punto— la usan `resetReading` (arranque de la tirada, `?spread=`, cambios desde el administrador, restaurar valores y «⟲ Reiniciar») y `activateDeck`, que en el arranque de la baraja reconstruye directamente sin pasar por `resetReading`. La construcción previa al arranque (isla `onboarding` de una carta) no cambia: barajar una sola carta es inocuo y el arranque la reemplaza.
- Lógica pura extraída a `public/js/core/deck-order.js`:
  - `shuffleCards(cards, random)`: Fisher–Yates, el mismo algoritmo de la sesión de barajado.
  - `resolveHiddenOrientation(cards, { reversedCards, random })`: la regla de SPEC 29 —solo cartas ocultas; 50 % invertidas si la preferencia está activa—, para que arranque y pulsación larga compartan una única implementación y se mantenga el invariante de que la orientación solo se escribe al barajar.
  - `orderCards(cards)`: copia ordenada por `deckIndex` que conserva referencias, `faceUp`, `reversed` y `deckIndex` sin mutar la entrada.
  - La sesión de barajado (SPEC 39) pasa a delegar en estas funciones: su API pública y sus pruebas no cambian.
- Botón «⇅ Ordenar» en `.help-actions`, junto a «⟲ Reiniciar». Sigue el patrón de `resetFromHelp`: fuera de `COMMAND_CATALOG`, sin tecla propia y sin confirmación —ordenar no pierde ninguna carta colocada, porque la tirada guarda copias—. Ordena solo las cartas que quedan en la baraja y aplica la higiene de «Cortar» (SPEC 50): selección a 0, página 0 y scroll arriba; la carta ampliada se conserva.
- `hasGameStateToLose` pasa a ser `!hasFreshReading` (SPEC 57): «⟲ Reiniciar» pide confirmación solo cuando hay lectura en curso —cartas colocadas, cartas boca arriba o historial de colocaciones—. El orden y las invertidas dejan de contar como estado que perder, y el texto de la confirmación se ajusta a lo que de verdad se pierde. Las confirmaciones del administrador (que ya miran solo `hasPlacedCards`) no cambian.
- Actualizar `README.md`, `AGENTS.md` y `guia.html` donde describan el orden inicial o el reinicio.

**Fuera de alcance:**

- Preferencia «empezar ordenada»: no se añade ningún campo a `SETTINGS_FIELDS` ni a `tarot:settings:v1`.
- Animación de barajado al arrancar: la baraja aparece ya barajada, sin anillos ni época.
- Ordenar la tirada o las cartas colocadas; cambiar `turnDeckOver`, «Cortar» o los gestos de rotación.
- Atajo de teclado para ordenar y botón en la cuadrícula (posible futuro, junto a «Cortar»).
- Cambiar las capturas del tutorial (SPEC 56 en espera): solo se documenta la interacción.

## Modelo de datos

Sin persistencia ni datos nuevos. Fuentes:

```text
public/js/core/deck-order.js        # shuffleCards, resolveHiddenOrientation, orderCards (puro)
public/js/ui/shuffle-session.js     # delega en core; API pública sin cambios
public/js/app.js                    # buildShuffledDeck (resetReading + activateDeck), orderFromHelp, hasGameStateToLose
public/index.html                   # botón «⇅ Ordenar» en .help-actions
tests/deck-order.test.js
```

## Plan de implementación

1. `core/deck-order.js` y `tests/deck-order.test.js`: permutación determinista con azar inyectado, `orderCards` restaura el orden original conservando referencias y orientación sin mutar la entrada, casos de 0 y 1 carta.
2. Delegar la sesión de barajado en el core; `tests/shuffle-session.test.js` pasa sin cambios.
3. Barajado inicial en `buildShuffledDeck` (usado por `resetReading` y `activateDeck`) y `hasGameStateToLose = !hasFreshReading`; ajustar el texto de la confirmación del reinicio.
4. Botón «⇅ Ordenar» en `.help-actions` con `orderFromHelp` y la higiene de cuadrícula de «Cortar».
5. Documentación (README, AGENTS, guía) y matriz manual.

## Criterios de aceptación

- [x] Al abrir la app por HTTP, la cuadrícula muestra la baraja desordenada y el arranque no reproduce los anillos del barajado.
- [x] «⇅ Ordenar» deja la baraja en su orden original conservando caras e invertidas, sin tocar la tirada y sin pedir confirmación.
- [x] «⟲ Reiniciar» pide confirmación solo con lectura en curso (colocadas, boca arriba o historial); nunca recién abierta ni tras barajar u ordenar.
- [x] Con «Barajar puede invertir» activa, el arranque resuelve invertidas entre las ocultas y «⟲ Reiniciar» no pide confirmación por ellas.
- [x] Las confirmaciones del administrador no cambian y las pruebas de barajado pasan sin cambios; el azar sigue inyectado.
- [x] Sin cambios de persistencia, `COMMAND_CATALOG` ni teclas; `npm test` pasa.

## Pruebas

| Comprobación | Resultado esperado |
| --- | --- |
| `tests/deck-order.test.js` | Barajado determinista con azar inyectado; ordenar restaura el original sin mutar; 0 y 1 carta son inocuos. |
| `tests/shuffle-session.test.js` | Pasa sin cambios tras delegar en el core. |
| Navegador tras abrir la app | Cuadrícula desordenada; sin VFX de barajado en el arranque. |
| Navegador: ayuda → «⇅ Ordenar» | La baraja vuelve a 1..78 y la tirada colocada sigue intacta. |
| Navegador: «⟲ Reiniciar» | Confirma con lectura en curso; no confirma recién abierta ni tras barajar. |

## Decisiones

- **D1 — Barajada por defecto.** Es lo que espera quien llega; el orden de fábrica deja de ser un defecto implícito del código y pasa a ser una acción explícita.
- **D2 — Sin preferencia nueva.** El botón cubre el caso sin engordar `tarot:settings:v1`.
- **D3 — Una sola implementación del barajado.** Arranque y pulsación larga comparten las funciones puras del core; la orientación sigue escribiéndose solo al barajar (SPEC 29).
- **D4 — Orden e invertidas dejan de ser «algo que perder».** Barajar, cortar u ordenar no destruyen una lectura; la confirmación protege solo el progreso, medido por `hasFreshReading` (SPEC 57).
- **D5 — Sin ritual al arrancar.** Los anillos pertenecen al gesto (SPEC 39), no al arranque: la baraja aparece lista, en silencio.
- **D6 — El botón vive en la ayuda.** Junto a «⟲ Reiniciar» y con su mismo patrón (`resetFromHelp`): acción de ayuda, no comando de pantalla ni tecla.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Quien prefiere la baraja ordenada debe ordenar en cada partida | Aceptado por el usuario: el botón está a un gesto de la esquina de ayuda. |
| La cima tras barajar puede repetir la cima anterior | Irrelevante para la lectura: no hay promesa al respecto. |
| El rótulo del tutorial «Mantén pulsado para barajar» parece obligatorio | Al reanudar SPEC 56, ajustar el rótulo («Vuelve a barajar si quieres») y enseñar el cambio de cima antes y después. |
| Pruebas que asumen el orden inicial | El azar inyectado mantiene el determinismo; revisar las comparaciones de baraja completa. |

## Lo que **no** está en esta spec

Preferencia de arranque, animación de barajado inicial, ordenar la tirada, atajo de teclado, botón en la cuadrícula y cambios en las capturas del tutorial. Cada uno de esos cambios requiere otra spec.

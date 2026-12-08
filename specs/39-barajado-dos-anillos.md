# SPEC 39 — Barajado de dos anillos

> **Estado:** Implementado
> **Depende de:** SPEC 05, 24, 26, 29, 31, 35
> **Fecha:** 2026-12-08
> **Objetivo:** Sustituir el disco titilante del barajado por dos anillos de marcas que crecen, se separan y giran en sentidos opuestos; el barajado real se dispara al completar la carga (sin exigir movimiento) y se repite cada segundo mientras se mantiene, afectando solo a las cartas boca abajo.

> **Nota:** esta spec sustituye la mecánica de SPEC 05 (armado con
> movimiento), el barajado de todas las cartas de SPEC 26/29 y el
> indicador `.armed-circle`. La animación y el estado de la fase 3 se
> detallan más abajo.

## Por qué existe este spec

SPEC 05 comunica el barajado con un disco que crece y titila, y exige mover
el puntero para barajar. El disco no evoca un mazo y el movimiento posterior
es un segundo gesto oculto. Dos anillos que se separan y giran como un riffle
comunican la acción por sí mismos y permiten que mantener pulsado sea la
acción completa.

Además, el barajado virtual puede ofrecer una propiedad que el físico no
tiene: las cartas boca arriba quedan protegidas. Voltear la cima se convierte
así en una forma de «salvarla» del barajado.

## Alcance

**In:**

- Tres fases: `charging` (0–2 s), `shuffling` (≥2 s) y una salida visual
  `leaving` (300 ms) que no bloquea la entrada.
- `charging`: aparecen las marcas, el anillo crece de 48 px a D y se separa
  en dos anillos concéntricos; **sin giro**.
- `shuffling`: a tamaño máximo, dos anillos con solape de ¼ D; giro izquierdo
  horario y derecho antihorario, **una vuelta por segundo**.
- El barajado real se aplica **sincrónicamente al entrar en `shuffling`** y se
  repite cada 1000 ms mientras se mantiene. Al soltar no se vuelve a barajar.
- Barajado protegido: solo se permutan las cartas **boca abajo** entre sus
  posiciones; las boca arriba conservan posición y orientación. Si toda la
  baraja está boca arriba, no cambia ninguna carta pero el ritual visual se
  reproduce.
- Tolerancia de 10 px: mover antes de 2 s cancela la carga y el arrastre sigue
  siendo un gesto espacial normal.
- Después de 2 s no hay reversión: `pointercancel`/`blur` conservan el
  barajado ya aplicado.
- VFX hijo del puntero (lo acompaña); `z-index` del puntero promovido a
  `--z-feedback` mientras hay fase activa o salida.
- CSS con `repeating-conic-gradient` + máscara radial; dos elementos, sin
  nodos por marca.
- Tecla `B` reutiliza el mismo controlador (un barajado + una vuelta).

**Fuera de alcance (para specs futuros):**

- Translucidez de las cartas para ver el barajado por debajo.
- Configurar si las cartas boca arriba están protegidas.
- Cambiar el umbral de 2 s o la tolerancia de 10 px.
- Persistencia de cualquier tipo.
- Administrador, mazos o tiradas.

## Modelo de datos

```js
// FSM de entrada: solo tres estados; la salida es visual y no bloquea
const shufflePhase = ref('idle'); // 'idle' | 'charging' | 'shuffling'
const isShuffleLeaving = ref(false); // clase `leaving`, 300 ms, no bloquea

const isCounting  = computed(() => shufflePhase.value === 'charging');
const isShuffling = computed(() => shufflePhase.value === 'shuffling');
// `isArmed` desaparece

// Barajado protegido: permuta solo las boca abajo entre sus índices
const shuffleUnprotected = (cards) => {
  const indices = [];
  for (let i = 0; i < cards.length; i++) if (!cards[i].faceUp) indices.push(i);
  const subset = indices.map((i) => cards[i]);
  for (let i = subset.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [subset[i], subset[j]] = [subset[j], subset[i]];
  }
  indices.forEach((idx, k) => { cards[idx] = subset[k]; });
};

// Orientación (ya ignora las boca arriba) + permutación protegida
const shuffleNow = () => {
  applyDeckOrientation(deck.value);
  shuffleUnprotected(deck.value);
};
```

Controlador (dueño de los timers, con un único `reset()`):

```js
createShuffleController({
  press(), move(), release(reason), play(), reset()
});
// timers internos: armTimer (2 s), shuffleTickTimer (1 s), leaveTimer (300 ms)
```

Geometría:

| Variable | Valor | Nota |
| --- | --- | --- |
| `--ring-d` | 176 (sin unidad) | `144` ≤ 430 px; `120` ≤ 350 px |
| Crecimiento | `scale: calc(48 / var(--ring-d))` → `1` | 2 s `ease-in` |
| Separación | `translate: ±0.375 · D` | centros a 0,75 D → solape 0,25 D |
| Marcas | 5° dorado / 5° transparente | 36 marcas, banda 60 %–96 % del radio |
| Giro | 1 s/vuelta, `linear` | izquierda CW, derecha CCW |
| Salida | `translate → 0`, `scale → 48/D`, `opacity → 0` | 300 ms |

## FSM y eventos

| Evento | Desde | Efecto |
| --- | --- | --- |
| `down` | `idle` | `charging`; `armTimer` 2 s; VFX visible, crece y se separa |
| `move > 10 px` | `charging` | `idle` + `leaving`; el arrastre sigue como gesto espacial |
| `up` | `charging` | `idle` + `leaving`; sin barajar |
| `armTimer` | `charging` | `shuffleNow()` **sincrónico**; `shuffling`; `shuffleTickTimer` 1 s |
| tick 1 s | `shuffling` | `shuffleNow()` |
| `up` | `shuffling` | parar el tick; `idle` + `leaving`; **sin barajar** |
| `pointercancel` / `blur` | `shuffling` | parar el tick; `idle` + `leaving`; **conserva** el barajado |
| `pointercancel` / `blur` | `charging` | `idle` + `leaving`; sin barajar |
| `reset()` | cualquiera | limpia timers y vuelve a `idle` (restart, cambio de mazo/tirada, resize) |

Orden crítico en `end`: leer `direction` **mientras**
`shufflePhase === 'shuffling'` (devuelve `null`), y solo después pasar a
`idle`. Si se pasa antes, un arrastre con desplazamiento podría disparar un
gesto de carta al soltar.

## Capas

- El VFX es hijo de `.pointer` y no captura punteros (`pointer-events: none`).
- Mientras `shufflePhase !== 'idle'` o `isShuffleLeaving`, el puntero lleva
  una clase `shuffle-active` con `z-index: var(--z-feedback)`, igual que
  `.dragging` (SPEC 24). Así el anillo de hasta 308 px queda por encima de
  las descripciones y las franjas.
- El SVG/los anillos son decorativos: `aria-hidden="true"`.

## Plan de implementación

1. **FSM sin cambiar la UX.** Sustituir `isCounting`/`isArmed`/`isShuffling`
   por `shufflePhase` + derivados, conservando el disparo actual (armar +
   mover). Prueba manual: el barajado actual sigue funcionando y no se rompe
   ningún gesto.
2. **Disparo automático y barajado protegido.** A los 2 s entrar en
   `shuffling` con `shuffleNow()` y tick de 1 s; eliminar el disparo por
   movimiento; implementar `shuffleUnprotected`; quitar el commit en `end`.
   Prueba manual: mantener 2 s y soltar baraja; la cima boca arriba se
   conserva; con todo boca arriba no cambia ninguna carta; mover antes de 2 s
   cancela y el gesto funciona.
3. **VFX estático.** Sustituir `.armed-circle` por `.shuffle-vfx` con dos
   `.shuffle-ring` (conic + máscara), visibles en `shuffling` a tamaño
   completo y separados. Prueba manual: geometría y solape de ¼; el puntero
   sube a `--z-feedback` y el anillo queda sobre las descripciones.
4. **Carga.** Crecimiento y separación durante `charging`, sin giro. Prueba
   manual: a los 2 s el tamaño y el solape son los finales.
5. **Giro y salida.** Dos animaciones opuestas de 1 s; `leaving` con junta,
   encoge y desvanece; mantener el giro durante `leaving` para que no haya
   tirón. Prueba manual: soltar y ver el cierre sin saltos.
6. **Teclado, accesibilidad y docs.** `B` con `play()`: 2 s de carga, 1 s
   de giro y 300 ms de salida, las mismas fases que el puntero;
   `prefers-reduced-motion` mantiene el crecimiento y la separación y
   desactiva solo el giro; README (línea del barajado) y AGENTS (nota
   SPEC 39). Prueba manual: `B` recorre las tres fases; con movimiento
   reducido crece y se separa pero no gira.

## Criterios de aceptación

- [x] Pulsar el puntero muestra las marcas y el anillo crece de 48 px a D en
      2 s, separándose en dos sin girar.
- [x] A los 2 s los dos anillos tienen un solape de ¼ D y empiezan a girar en
      sentidos opuestos, una vuelta por segundo.
- [x] El barajado real ocurre en el mismo instante en que empieza el giro, y
      se repite cada 1 s mientras se mantiene.
- [x] Soltar después de 2 s no vuelve a barajar; los anillos se juntan,
      encogen y las marcas desaparecen a los 48 px.
- [x] Mover más de 10 px antes de 2 s cancela la carga y el arrastre ejecuta
      el gesto espacial normal.
- [x] Mover durante `shuffling` no cancela ni dispara ningún gesto de carta.
- [x] Solo cambian de posición las cartas boca abajo; la cima boca arriba se
      conserva.
- [x] Con toda la baraja boca arriba el orden no cambia, pero el ritual
      visual se reproduce.
- [x] `pointercancel`/`blur` después de 2 s conserva el barajado; antes de 2 s
      lo cancela.
- [x] No hay timers vivos tras `restartGame`, cambio de mazo/tirada o
      `resize`.
- [x] `B` recorre las mismas fases que el puntero: 2 s de carga, 1 s de
      giro y 300 ms de salida.
- [x] Con `prefers-reduced-motion` no hay giro, pero se mantienen el
      crecimiento y la separación; el barajado ocurre igual.
- [x] Sin cambios de persistencia y sin errores en consola.

## Decisiones

- **Sí:** tres fases y el disparo automático a los 2 s (decisión del usuario).
  **No:** exigir movimiento después de armar.
- **Sí:** el barajado se aplica al entrar en `shuffling` y cada 1 s (decisión
  del usuario), porque el algoritmo es instantáneo y así el cambio sería
  perceptible con cartas translúcidas. **No:** commit al soltar.
- **Sí:** solo se permutan las boca abajo; las boca arriba se conservan
  (decisión del usuario). **No:** barajar toda la baraja como SPEC 26/29.
- **Sí:** toda la baraja boca arriba es un no-op con ritual visual, y la
  configurabilidad queda para un spec futuro (decisión del usuario).
- **Sí:** sin reversión tras el primer giro; los ajustes de usabilidad se
  harán después (decisión del usuario).
- **Sí:** el VFX sigue al puntero, que es lo más barato (decisión del usuario).
- **Sí:** `repeating-conic-gradient` + máscara radial en vez de SVG: un nodo
  por anillo y una transformación por giro.
- **Sí:** fase 3 como clase visual `leaving`, no como estado de entrada
  (corrección técnica): evita bloquear los gestos espaciales al cancelar la
  carga.
- **Sí:** giro de 1 s alineado con el tick de barajado (decisión del usuario).
- **Sí:** la tecla `B` recorre las mismas fases que el puntero: 2 s de
  carga, 1 s de giro y 300 ms de salida (decisión del usuario). **No:** el
  VFX instantáneo del paso 6.
- **Sí:** con `prefers-reduced-motion` se mantienen el crecimiento y la
  separación y solo se desactiva el giro continuo (decisión del usuario):
  la animación de los círculos es el feedback esencial del gesto.
- **No:** translucidez en esta spec (decisión del usuario); queda para un spec
  visual posterior.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Timers vivos tras cambio de mazo/tirada, resize o blur | `restartGame`, `onResize`, `onWindowBlur` y `down` limpian `armTimer`, `shuffleTimer`, `shuffleTickTimer` y `shuffleLeaveTimer` |
| Tirón al quitar el giro en la salida | La animación de giro sigue activa durante `leaving`; se retira con el anillo ya invisible |
| Cancelar la carga rompe los gestos espaciales | La cancelación pasa a `idle` + `leaving`, no a un estado que devuelva `direction: null` |
| Halo grisáceo en el conic | Usar `rgba(255, 225, 150, 0)` en vez de `transparent` |
| Máscara que no coincide con el `border-radius` | `radial-gradient(circle closest-side, …)` |
| Safari antiguo sin `mask-image` | Incluir `-webkit-mask-image` |
| Anillo de 308 px en móvil estrecho | `--ring-d` reducido por media query; D = 120/144/176 |
| Barajado accidental tras 2 s | Aceptado; `pointercancel`/`blur` antes de 2 s cancela sin barajar |

## Qué **no** está en este spec

- Translucidez para ver el barajado.
- Configurar la protección de las cartas boca arriba.
- Cambiar el umbral de 2 s o la tolerancia de 10 px.
- Persistencia, administrador, mazos o tiradas.
- Reversión del barajado tras el primer giro.

Cada uno de esos puntos, si llega, va en su propio spec.

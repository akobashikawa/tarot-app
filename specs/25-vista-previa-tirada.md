# SPEC 25 — Franja de tirada bajo demanda

> **Estado:** Implementado
> **Depende de:** SPEC 04, SPEC 06, SPEC 14, SPEC 17, SPEC 21, SPEC 23, SPEC 24
> **Fecha:** 2026-12-06
> **Objetivo:** Ocultar la franja de tirada al arrancar y mostrarla u ocultarla con un tap en el puntero; si la cima está boca arriba, el mismo tap muestra u oculta su descripción.

> **Nota (SPEC 30):** el tap del puntero deja de alternar `spreadStripRevealed`
> y pasa a llamar a `toggleOverlays`; el pestillo solo pasa de `false` a `true`,
> `toggleSpreadStripRevealed` desaparece y `F` se retira. Ver SPEC 30.

## Por qué existe este spec

La franja de tirada conviene oculta por defecto para dejar la pantalla del mazo
limpia, pero no debe desaparecer: el tap sobre el puntero es el control natural
para mostrarla. La primera versión de este spec la ató al gesto de esquina
superior izquierda y la convirtió en un preview de ese arrastre; el tap del
puntero solo alternaba el modo enfoque, así que la franja no aparecía.

Este spec corrige el modelo: la franja arranca oculta y el tap del puntero la
muestra u oculta. En la pantalla del mazo, el mismo tap revela también la
descripción de la cima **si hay una carta visible** (boca arriba); si la cima
está boca abajo, no hay descripción que mostrar. Cuando la franja está visible,
el doble toque sobre ella vuelve a abrir la pantalla de tirada, como antes.

El modo enfoque (`F` y el fondo de la tirada) sigue ocultando de golpe la franja
y las descripciones. El tap del puntero deja de alternar ese modo y pasa a
controlar el revelado de la franja y de la descripción de la cima.

## Alcance

**In:**

- Añadir `spreadStripRevealed`, un estado efímero y no persistido que arranca
  en `false`.
- Mostrar la franja con
  `showSpreadStrip && !overlaysHidden && spreadStripRevealed`.
- En la pantalla del mazo, mostrar la descripción inferior solo si
  `spreadStripRevealed` está activo, la preferencia `showCardDescription` está
  activa, no hay modo enfoque y la cima está boca arriba. En la pantalla de
  tirada, las descripciones siguen su comportamiento actual.
- Alternar `spreadStripRevealed` con un tap simple sobre el puntero, después
  de la ventana de ~300 ms que ya separa el tap del doble toque.
- Mantener el doble toque sobre el puntero para voltear la cima.
- Restaurar el doble toque sobre la franja visible para abrir la pantalla de
  tirada: recuperar `stripRef`, el objetivo `'strip'`, `pointer-events: auto`,
  `touch-action: manipulation` y `cursor: pointer`.
- Mantener el gesto de esquina superior izquierda como otra vía a la pantalla
  de tirada. Quitar el preview de la franja durante ese gesto.
- Mantener `F` y el tap en el fondo de la tirada como alternancia global: si
  no hay nada visible (modo enfoque o franja sin revelar), muestran la franja
  y las descripciones posibles; si hay algo visible, lo ocultan. En el mazo,
  mostrar activa `spreadStripRevealed`. El tap del puntero sigue alternando
  solo el revelado.
- Aplicar el fundido `fade` al aparecer y desaparecer la franja.
- Volver a la etiqueta «Franja de tirada» en «Ajustes», conservando
  `showSpreadStrip`, su valor por defecto `true` y la restauración en `true`.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md`, una nota en
  SPEC 14 y una nota en SPEC 23 sobre el cambio del tap del puntero.

**Fuera de alcance:**

- Persistir `spreadStripRevealed` o el modo enfoque entre recargas.
- Cambiar el contenido, el tamaño, la disposición o el modo compacto de la
  franja.
- Cambiar la descripción de la posición en la pantalla de tirada o su
  preferencia.
- Hacer que el tap del puntero muestre una descripción vacía: si la cima está
  boca abajo, solo aparece la franja.
- Añadir un atajo de teclado nuevo.
- Cambiar la acción de la esquina superior izquierda ni la de la esquina
  inferior derecha.
- El modelo físico del mazo y el nuevo mapa de gestos: SPEC 26.
- Eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

No introduce datos persistidos. Añade un estado efímero y una condición
derivada:

```js
const spreadStripRevealed = ref(false); // arranca oculto; no se persiste

const showSpreadStripVisible = computed(() =>
  showSpreadStrip.value &&
  !overlaysHidden.value &&
  spreadStripRevealed.value
);

// Para que F muestre lo posible cuando todavía no hay nada visible:
const overlaysAreHidden = computed(() =>
  overlaysHidden.value ||
  (activeScreen.value === 'deck' && !spreadStripRevealed.value)
);
```

- `showSpreadStrip` sigue siendo la preferencia persistida y el permiso de la
  franja; su valor por defecto y la restauración no cambian.
- `overlaysHidden` (SPEC 23) tiene prioridad: si el modo enfoque está activo,
  ni la franja ni las descripciones aparecen aunque el revelado esté activo.
- La descripción de la cima en el mazo añade a `cardDescriptionCard` la
  condición `activeScreen === 'deck' && !spreadStripRevealed` → `null`. En
  `'spreads'` no se aplica: las descripciones de la tirada mantienen su regla.
- `spreadStripRevealed` se conserva al navegar entre mazo y tirada y al cambiar
  de mazo/tirada; vuelve a `false` al recargar la página. No se guarda en
  `localStorage`.

## Interfaz y gestos

- **Al arrancar:** la pantalla del mazo muestra solo la carta, el puntero y la
  franja de debug si está activa. La franja de tirada y la descripción de la
  cima no están visibles.
- **Tap simple en el puntero:** activa `spreadStripRevealed`. Aparecen la
  franja con un fundido y, si la cima está boca arriba, su descripción. Si la
  cima está boca abajo, solo aparece la franja. Otro tap oculta ambos.
- **Doble toque en el puntero:** sigue volteando la cima. La ventana de ~300 ms
  separa el tap simple (revelar) del doble toque (voltear).
- **Doble toque sobre la franja visible:** abre la pantalla de tirada, como
  antes. La franja vuelve a capturar punteros mientras está visible; cuando
  está oculta no existe y no bloquea nada.
- **Esquina superior izquierda:** sigue abriendo la pantalla de tirada. Ya no
  muestra un preview de la franja durante el arrastre.
- **Modo enfoque (`F` o tap en el fondo vacío de la tirada):** alterna los
  overlays. Si no hay nada visible (porque el modo enfoque está activo o
  porque la franja aún no se reveló en el mazo), **muestra lo posible**: quita
  `overlaysHidden`, activa `spreadStripRevealed` en el mazo y deja que las
  preferencias y la carta decidan qué aparece. Si hay algo visible, lo oculta.
  En la tirada, la alternancia se limita a `overlaysHidden`.
- **Ajustes:** el interruptor vuelve a llamarse «Franja de tirada». Desmarcado,
  la franja no aparece ni con el tap; la descripción de la cima sigue su propia
  preferencia y el revelado. El texto de restauración vuelve a hablar de la
  visibilidad por defecto de las franjas y las descripciones.

## Plan de implementación

1. **Estado y visibilidad.** Añadir `spreadStripRevealed`, la condición
   `showSpreadStripVisible` y la puerta de la descripción de la cima en el
   mazo; usar la condición en el `v-if` de la franja. Prueba manual: al
   arrancar no hay franja ni descripción; con la cima boca arriba y el revelado
   activo aparece la descripción; con la cima boca abajo, solo la franja.
2. **Tap y doble toque.** Cambiar el tap del puntero para alternar
   `spreadStripRevealed`; restaurar `stripRef`, el objetivo `'strip'` y los
   estilos interactivos de la franja. Prueba manual: tap muestra/oculta la
   franja y la descripción cuando corresponde; doble toque en el puntero
   voltea; doble toque en la franja visible abre la tirada; la esquina superior
   izquierda sigue abriendo la tirada.
3. **Ajustes y documentación.** Volver a la etiqueta «Franja de tirada»,
   revisar la restauración y actualizar `README.md`, `AGENTS.md`,
   `KNOWLEDGE.md`, `PLAN.md`, SPEC 14 y SPEC 23. Prueba manual: el interruptor
   desmarcado desactiva la franja pero no la descripción; el modo enfoque
   oculta ambos; restaurar deja la preferencia en `true`; los documentos
   describen el tap del puntero.

## Criterios de aceptación

- [x] Al arrancar, la franja no está en el DOM y la descripción de la cima no
      se muestra aunque la carta esté boca arriba.
- [x] Un tap simple en el puntero muestra la franja con el fundido.
- [x] Si la cima está boca arriba, ese mismo tap muestra también su
      descripción; si está boca abajo, no se muestra ninguna descripción.
- [x] Otro tap simple oculta la franja y la descripción de la cima.
- [x] El doble toque en el puntero sigue volteando la cima.
- [x] El doble toque sobre la franja visible abre la pantalla de tirada como
      antes; la esquina superior izquierda también.
- [x] Con `showSpreadStrip` desmarcado, el tap no muestra la franja; la
      descripción de la cima sigue su preferencia y el revelado.
- [x] El modo enfoque (`F` y fondo de la tirada) oculta la franja y las
      descripciones; al desactivarlo vuelven según el revelado y las
      preferencias.
- [x] Al presionar `F` al arrancar, sin revelado previo, se muestra la franja;
      si la cima está boca arriba, también su descripción. Otro `F` las oculta.
- [x] En la pantalla de tirada, las descripciones de posición y de carta
      mantienen su comportamiento actual.
- [x] El estado `spreadStripRevealed` no se persiste y vuelve a `false` al
      recargar.
- [x] El interruptor se llama «Franja de tirada» y conserva su valor por
      defecto/restauración en `true`.
- [x] No cambian la persistencia, la versión de la clave ni el contrato JSON.
- [x] Arranque por HTTP y `file://` sin errores de JavaScript.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md`, SPEC 14 y SPEC 23
      describen el comportamiento.
- [x] `specs/.spec-config.yml` sin cambios.

## Decisiones

- **Sí:** la franja arranca oculta y el tap del puntero la muestra u oculta.
  Es el control más directo y no obliga a entrar en «Ajustes».
- **Sí:** la descripción de la cima se muestra con el mismo tap solo si hay una
  carta visible. Si la cima está boca abajo, no se fuerza una descripción vacía.
- **Sí:** la descripción de la cima en el mazo queda ligada al revelado; en la
  pantalla de tirada las descripciones mantienen su regla actual.
- **Sí:** restaurar el doble toque sobre la franja visible para abrir la
  tirada. Vuelve a ser un objetivo útil cuando la franja está a la vista.
- **Sí:** el tap del puntero deja de alternar el modo enfoque. El modo enfoque
  sigue en `F` y en el fondo de la tirada; así el puntero tiene una función
  clara y no hay dos toggles compitiendo.
- **Sí:** `F` muestra lo posible si no hay nada visible, en vez de limitarse a
  invertir `overlaysHidden`. Al arrancar la franja está oculta por el revelado
  pendiente; `F` debe mostrarla, no parecer que no hace nada.
- **Sí:** volver a la etiqueta «Franja de tirada». La franja ya no es un
  preview de un gesto; es una vista que se muestra a demanda.
- **Sí:** mantener `showSpreadStrip` como permiso persistido, por defecto
  `true`, y la restauración en `true`.
- **Sí:** reutilizar la transición `fade` existente para el revelado.
- **No:** persistir `spreadStripRevealed`. Al recargar, la pantalla vuelve a
  arrancar limpia.
- **No:** que el tap muestre una descripción sin carta visible.
- **No:** atar la franja otra vez al gesto de esquina superior izquierda.
- **No:** cambiar el modo enfoque, sus preferencias o la pantalla de tirada.
- **No:** un atajo de teclado nuevo.
- **No:** eventos, bus, store o colas. Es un estado derivado.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El tap simple se confunde con el doble toque de volteo | Mantener la ventana de ~300 ms y la detección por coordenadas; probar ambos. |
| La descripción de la cima queda oculta hasta el tap y sorprende | Es el comportamiento pedido: primero el mazo limpio; el tap muestra la lectura. Documentarlo. |
| El tap del puntero ya no alterna el modo enfoque | `F` y el fondo de la tirada siguen alternando los overlays y, si no hay nada visible, muestran lo posible; actualizar SPEC 23 y la documentación. |
| La franja visible bloquea el arrastre de carta en su banda | Es la misma consecuencia de SPEC 14; la franja ahora está oculta por defecto y solo bloquea cuando se muestra. |
| El doble toque en la franja compite con el tap del puntero | Son objetivos distintos: puntero en el centro, franja en la banda superior. Probar ambos. |
| El revelado se conserva al cambiar de pantalla y no se espera | Es un estado de sesión; recargar lo reinicia. Documentarlo. |
| Desmarcar «Franja de tirada» deja la descripción sin franja | Es coherente: cada preferencia gobierna su zona; el tap revela lo que esté habilitado. |
| El modo enfoque y el revelado se pisan | `overlaysHidden` tiene prioridad; al desactivarlo vuelve el revelado. Probar ambos. |

## Lo que **no** está en este spec

- El modelo físico del mazo (SPEC 26).
- Persistir el revelado o el modo enfoque.
- Añadir un atajo de teclado.
- Cambiar el contenido o el aspecto de la franja.
- Cambiar la descripción de la posición o su preferencia.
- Cambiar la acción de las esquinas superior izquierda o inferior derecha.
- Cambiar el modo enfoque o sus preferencias.
- Añadir eventos, bus, store, colas o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

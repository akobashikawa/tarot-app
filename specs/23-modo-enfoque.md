# SPEC 23 — Modo enfoque para ocultar las franjas

> **Estado:** Implementado
> **Depende de:** SPEC 14, SPEC 17, SPEC 22
> **Fecha:** 2026-12-05
> **Objetivo:** Ocultar y mostrar de golpe la franja de tirada y las dos descripciones con un tap contextual y una tecla, sin tocar las preferencias individuales.

> **Nota (SPEC 25):** el tap simple sobre el puntero del mazo ya no alterna
> `overlaysHidden`; revela u oculta la franja y la descripción de la cima. El
> modo enfoque se sigue alternando con `F` y con el tap en el fondo de la
> tirada; `F`, si no hay nada visible, muestra la franja y la descripción
> posible (activa el revelado del mazo).

> **Nota (SPEC 30):** la tecla `F` se retira. El modo enfoque se alterna solo
> con el tap del puntero en el mazo y el tap en el fondo de la tirada, que
> comparten `toggleOverlays`; `spreadStripRevealed` pasa a ser un pestillo de
> un solo sentido.

## Por qué existe este spec

La franja de tirada y las descripciones ocupan espacio útil. Hoy se ocultan una a una desde «Ajustes», lo que obliga a entrar en el administrador y cambia preferencias persistentes. Falta un gesto rápido de consulta: ocultar todo, mirar la carta o la tirada, y volver a mostrarlo.

El gesto debe ser distinto según la pantalla porque los objetivos libres no son los mismos:

- En el mazo, el puntero central es el único objetivo libre que no compite con el doble tap de la carta.
- En la tirada, el fondo vacío es el objetivo libre; los huecos ya tienen toque y doble toque.
- La carta no sirve como objetivo: su tap simple tendría que esperar a saber si es doble tap de volteo.
- El puntero no sirve en tiradas: está en `z-index: 10` y la pantalla de tiradas en `30`.

## Alcance

**In:**

- Añadir un estado efímero `overlaysHidden`, no persistido.
- Ocultar con él la franja de tirada, la descripción de carta y la descripción de posición.
- Mantener la franja de debug fuera del gesto.
- Alternar el estado con un tap simple sobre el puntero en el mazo.
- Alternar el estado con un tap simple sobre el fondo vacío en la pantalla de tiradas.
- Alternar el estado con la tecla `F`, ignorando campos de texto y el administrador.
- Respetar las preferencias individuales al volver a mostrar: una zona desactivada en «Ajustes» no reaparece.
- Anunciar el cambio con una región `aria-live` discreta.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Persistir el modo enfoque.
- Cambiar `showSpreadStrip`, `showCardDescription` o `showPositionDescription`.
- Ocultar la franja de debug.
- Cambiar el doble tap de la carta, el doble tap de la franja, el barajado o el arrastre.
- Añadir botones visibles, menús o gestos de varios dedos.
- Cambiar las variantes de descripción de SPEC 22.
- Eventos, bus, store, colas o trabajadores.
- Cambios en `specs/.spec-config.yml`.

## Modelo de estado

```js
// Modo enfoque efímero: no se persiste y no altera las preferencias.
const overlaysHidden = ref(false);
const overlayStatus = ref(''); // texto para aria-live
```

- `overlaysHidden` se alterna con el gesto o con `F`.
- Se mantiene al cambiar de pantalla durante la sesión.
- Se pierde al recargar.
- `overlayStatus` pasa a «Franjas ocultas» o «Franjas visibles» para el anuncio accesible.

Visibilidad resultante:

```html
<div v-if="showSpreadStrip && !overlaysHidden" class="spread-strip">…</div>
<aside v-if="positionDescriptionText && !overlaysHidden" class="position-description">…</aside>
<aside v-if="cardDescriptionText && !overlaysHidden" class="card-description">…</aside>
```

Al mostrarse de nuevo, cada zona sigue dependiendo de su preferencia y de sus reglas de SPEC 17/22.

## Interfaz y gestos

| Pantalla | Objetivo | Condición | Acción |
| --- | --- | --- | --- |
| Mazo | Puntero central | Tap simple sin arrastre, sin barajado y sin salida | Alterna `overlaysHidden` tras ~300 ms |
| Tirada | Fondo vacío | Tap sin arrastre, sin hueco, sin botón ni panel | Alterna `overlaysHidden` |
| Cualquiera | Tecla `F` | Fuera de inputs y del administrador | Alterna `overlaysHidden` |

Reglas:

- El tap sobre el puntero se detecta antes que la carta en `findDeckTapTarget`.
- El tap simple sobre el puntero espera la ventana de doble toque (~300 ms) para alternar; un doble tap sobre el puntero sigue volteando la carta.
- Un tap sobre la carta sigue sin hacer nada; solo el doble tap la voltea.
- Un tap sobre un hueco de la tirada sigue seleccionando o deseleccionando, no alterna el modo enfoque.
- Un tap sobre el fondo de la tirada alterna el modo enfoque; un arrastre sigue siendo pan.
- Los botones «← Mazo» y «⚙ Admin» quedan excluidos.
- Los paneles de descripción capturan sus propios punteros: un tap sobre ellos no alterna el modo enfoque.
- Durante `isShuffling` o `isExiting` el gesto del mazo se ignora.
- La tecla `F` no actúa si el foco está en `input`, `textarea`, `select` o un elemento editable.
- No se añaden botones visibles.
- El modo enfoque no cambia las preferencias ni el JSON de configuración.

## Accesibilidad

- Añadir una región `aria-live="polite"` con clase visualmente oculta que anuncie «Franjas ocultas» o «Franjas visibles».
- La tecla `F` es la alternativa sin puntero.
- No se usa `aria-hidden` para las zonas: simplemente dejan de renderizarse con `v-if`.
- El foco no se mueve al alternar.

## Plan de implementación

1. **Estado.** Añadir `overlaysHidden`, `overlayStatus` y `toggleOverlays`; integrarlo en los tres `v-if`. Prueba manual: el estado oculta y muestra las tres zonas sin cambiar «Ajustes».
2. **Mazo.** Detectar el puntero como objetivo de tap y alternar el modo; ignorar barajado y salida. Prueba manual: tap en el puntero oculta; otro tap muestra; el doble tap de la carta sigue volteando.
3. **Tirada.** Alternar con tap en fondo vacío, sin romper huecos, botones, pan ni pellizco. Prueba manual: tap en fondo oculta; tap en hueco selecciona; arrastrar sigue haciendo pan.
4. **Teclado y accesibilidad.** Añadir `F`, la exclusión de inputs y el anuncio `aria-live`. Prueba manual: `F` alterna; escribir `f` en «Cargar por id» no alterna.
5. **Documentación y verificación.** Actualizar documentos, probar HTTP y `file://`, móvil y escritorio, consola, `node --check`, `git diff --check` y `specs/.spec-config.yml`.

## Criterios de aceptación

- [x] `overlaysHidden` es efímero y no se escribe en `localStorage`.
- [x] Un tap simple en el puntero del mazo oculta y muestra las tres zonas.
- [x] Un doble tap en el puntero sigue volteando la carta.
- [x] Un tap en el fondo vacío de la tirada oculta y muestra las tres zonas.
- [x] Un tap en un hueco no alterna el modo enfoque.
- [x] Un tap en los botones de esquina no alterna el modo enfoque.
- [x] Un tap en los paneles de descripción no alterna el modo enfoque.
- [x] El doble tap de la carta sigue volteándola.
- [x] El doble tap de la franja sigue abriendo la pantalla de tiradas.
- [x] El arrastre y el pellizco de la tirada siguen funcionando.
- [x] `F` alterna fuera de inputs y del administrador.
- [x] Al volver a mostrar, las zonas respetan sus preferencias individuales.
- [x] La franja de debug no se ve afectada.
- [x] El cambio se anuncia con `aria-live="polite"`.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md` describen el gesto.
- [x] No hay errores de JavaScript ni cambios en `specs/.spec-config.yml`.

## Decisiones

- **Sí:** estado efímero. Es un modo de consulta, no una preferencia.
- **Sí:** puntero en el mazo con ventana de ~300 ms. Es el único objetivo libre y conserva el doble tap de volteo.
- **Sí:** fondo vacío en la tirada. Es amplio, libre y compatible con el pan por umbral.
- **Sí:** tecla `F` como alternativa accesible.
- **Sí:** mantener la franja de debug fuera. Es información de desarrollo.
- **No:** tap sobre la carta. Obligaría a retrasar el gesto o a convivir con el volteo.
- **No:** puntero en la tirada. Está debajo de la pantalla y subirlo rompería las capas.
- **No:** persistir el modo enfoque. Al recargar se vuelve al estado normal.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El tap del puntero se confunde con el tap de la carta | Detectar el puntero antes que la carta, devolver un objetivo propio y esperar la ventana de doble toque. |
| El tap del fondo interfiere con el pan | Mantener la tolerancia de ~10 px y cancelar el toque al superarla. |
| El tap del fondo interfiere con la selección de huecos | Solo alternar cuando `pointerInfo.slot` es `null`. |
| El modo enfoque oculta una zona que el usuario tenía desactivada | No tocar las preferencias; al mostrar, cada `v-if` conserva su condición. |
| `F` se dispara al escribir en un campo | Ignorar `input`, `textarea`, `select` y editables. |
| Se oculta todo y no se sabe cómo volver | El puntero y el fondo siguen disponibles; `F` también; el anuncio lo confirma. |

## Lo que **no** está en este spec

- Persistir el modo enfoque.
- Añadir un botón visible o un menú.
- Ocultar la franja de debug.
- Cambiar las preferencias de visibilidad.
- Cambiar los gestos de carta, franja, huecos o pan.
- Cambiar las variantes de descripción.
- Eventos, bus, store, colas o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

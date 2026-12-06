# SPEC 25 — Vista previa de la franja de tirada

> **Estado:** Implementado
> **Depende de:** SPEC 04, SPEC 06, SPEC 14, SPEC 17, SPEC 21, SPEC 23, SPEC 24
> **Fecha:** 2026-12-06
> **Objetivo:** Ocultar la franja de tirada en reposo y mostrarla como vista previa al armar el gesto de esquina superior izquierda, sin cambiar la apertura de la pantalla de tirada.

## Por qué existe este spec

La pantalla del mazo arranca con la franja de tirada siempre visible. Es un
esquema útil, pero compite con la carta y convierte el mazo en una pantalla con
chrome permanente. El gesto de esquina superior izquierda ya abre la pantalla
de tirada (SPEC 06); la franja puede ser su **vista previa** durante el armado
del gesto en lugar de un elemento fijo.

Además, la franja es hoy el objetivo de un doble toque para abrir la tirada
(SPEC 14). Si solo existe durante un arrastre, ese doble toque deja de ser
alcanzable: hay que retirarlo y dejar la esquina como única vía. El modo
enfoque (SPEC 23) ya la oculta de forma efímera; este spec añade una segunda
condición efímera, pero con una regla de precedencia explícita.

## Alcance

**In:**

- Derivar `showSpreadStripPreview` con
  `showSpreadStrip && !overlaysHidden && activeScreen === 'deck' &&
  litCorner === 'top-left'`.
- Usar esa condición en el `v-if` de `.spread-strip` y envolver la franja en
  una transición de fundido (~200 ms).
- Ocultar la franja en reposo; solo aparece al cruzar el umbral del cuadrante
  superior izquierdo.
- Al soltar en esa esquina, se abre la pantalla de tirada como hoy y la franja
  queda cubierta por ella. Al cancelar o cambiar de dirección, la franja se
  desvanece.
- Retirar el doble toque sobre la franja: `findDeckTapTarget` deja de
  comprobar `stripRef`, `applyDeckDoubleTap` deja de tratar `'strip'` y se
  elimina `stripRef` si no tiene otro uso.
- Hacer la franja no interactiva: `pointer-events: none`, sin `cursor: pointer`
  ni `touch-action: manipulation`.
- Renombrar el interruptor de «Ajustes» «Franja de tirada» a «Vista previa de
  la tirada», conservando el identificador `showSpreadStrip` y su valor.
- Mantener el valor por defecto `showSpreadStrip: true` (la vista previa está
  permitida) y la restauración en `true`.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y una nota en
  SPEC 14 sobre el doble toque retirado.

**Fuera de alcance:**

- Cambiar el contenido, el tamaño, la disposición o el modo compacto de la
  franja.
- Cambiar la acción de la esquina superior izquierda: sigue abriendo la
  pantalla de tirada.
- Añadir un atajo de teclado para abrir la tirada (el doble toque era táctil,
  no teclado; no hay regresión de teclado, pero tampoco se añade uno).
- Persistir la vista previa o el estado del gesto.
- Cambiar `overlaysHidden`, el modo enfoque o los valores por defecto de las
  demás franjas.
- Cambiar las zonas de descripción o sus variantes.
- El modelo físico del mazo y el nuevo mapa de gestos: SPEC 26.
- Eventos, bus, store, colas, toolchain o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

No introduce datos, estado ni persistencia nuevos. Solo una condición derivada:

```js
const showSpreadStripPreview = computed(() =>
  showSpreadStrip.value &&
  !overlaysHidden.value &&
  activeScreen.value === 'deck' &&
  litCorner.value === 'top-left'
);
```

- `showSpreadStrip` sigue siendo la preferencia persistida y el permiso para la
  vista previa; su valor por defecto y la restauración no cambian.
- `overlaysHidden` (SPEC 23) tiene prioridad: si el modo enfoque está activo,
  la franja no aparece aunque se arme el gesto.
- `litCorner` ya existe y solo vale `'top-left'` durante el arrastre, con el
  desplazamiento mayor pasado el umbral (SPEC 04).
- `stripRef` se retira del template, de `findDeckTapTarget` y del objeto
  devuelto por `setup` si no queda ningún otro consumidor.

## Interfaz

- **En reposo:** la franja no está en el DOM. La pantalla del mazo queda con la
  carta, el puntero, la franja de debug si está activa y las descripciones.
- **Armando el gesto:** al arrastrar hacia la esquina superior izquierda y
  cruzar el umbral, el cuadrante se enciende y la franja aparece con un
  fundido. La franja queda por debajo de la capa de feedback (SPEC 24), así que
  el puntero y el cuadrante siguen visibles.
- **Al soltar:** se abre la pantalla de tirada como hoy; la franja queda
  cubierta por ella. El fundido no debe producir un parpadeo visible.
- **Al cancelar o cambiar de dirección:** la franja se desvanece y la pantalla
  del mazo queda limpia.
- **Ajustes:** el interruptor pasa a «Vista previa de la tirada». Desmarcado,
  el gesto sigue abriendo la tirada pero no muestra la franja. El texto de
  restauración puede seguir hablando de la visibilidad por defecto.
- **Doble toque:** en la franja ya no existe. Un doble toque en la zona superior
  cae en la carta, el puntero o el fondo, según dónde esté; la carta y el
  puntero conservan su acción actual (voltear la cima). La entrada a la tirada
  es la esquina superior izquierda.

## Plan de implementación

1. **Condición y fundido.** Añadir `showSpreadStripPreview`, usarla en el
   `v-if` y envolver la franja en la transición `fade`. Prueba manual: en
   reposo no hay franja; al armar la esquina superior izquierda aparece; al
   cancelar desaparece; al soltar se abre la tirada.
2. **Quitar el doble toque.** Eliminar `stripRef`, la rama `'strip'` de
   `findDeckTapTarget`/`applyDeckDoubleTap` y los estilos de interacción de la
   franja; añadir `pointer-events: none`. Prueba manual: el doble toque en la
   zona superior ya no abre la tirada; la carta y el puntero conservan su doble
   toque; la esquina sigue funcionando.
3. **Ajustes y documentación.** Renombrar el interruptor, revisar el texto de
   restauración y actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`,
   `PLAN.md` y la nota de SPEC 14. Prueba manual: el interruptor desmarcado
   desactiva la vista previa; el modo enfoque también; restaurar deja la
   preferencia en `true`; los documentos describen el comportamiento.

## Criterios de aceptación

- [x] En reposo, `.spread-strip` no está en el DOM y la pantalla del mazo
      queda limpia.
- [x] Arrastrar hacia la esquina superior izquierda por debajo del umbral no
      muestra la franja.
- [x] Al cruzar el umbral, la franja aparece con un fundido y el cuadrante
      superior izquierdo sigue visible por encima.
- [x] Al soltar, se abre la pantalla de tirada y la franja no produce un
      parpadeo.
- [x] Al cancelar o cambiar de dirección, la franja desaparece.
- [x] Con `showSpreadStrip` desmarcado no aparece la vista previa; la esquina
      sigue abriendo la tirada.
- [x] Con el modo enfoque activo no aparece la vista previa.
- [x] El doble toque sobre la zona superior ya no abre la tirada; el doble
      toque sobre la carta y el puntero sigue volteando la cima.
- [x] La franja no captura punteros (`pointer-events: none`) y no bloquea el
      arrastre ni los toques.
- [x] El interruptor se llama «Vista previa de la tirada», conserva
      `showSpreadStrip` y su valor por defecto/restauración en `true`.
- [x] No cambian la persistencia, la versión de la clave ni el contrato JSON.
- [x] Arranque por HTTP y `file://` sin errores de JavaScript.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y SPEC 14 describen
      el comportamiento.
- [x] `specs/.spec-config.yml` sin cambios.

## Decisiones

- **Sí:** vista previa efímera ligada a `litCorner === 'top-left'`, sin un
  estado nuevo ni un gesto nuevo. Reutiliza el lenguaje de los indicadores.
- **Sí:** mantener `showSpreadStrip` como permiso persistido, con valor por
  defecto `true`. El usuario puede desactivar la vista previa sin perder la
  entrada a la tirada.
- **Sí:** retirar el doble toque sobre la franja. Al no existir en reposo, no
  se puede usar; la esquina es la única vía.
- **Sí:** mostrarla solo durante el gesto, no dejar una franja “fijada”. Evita
  volver al chrome permanente y no añade otro gesto para ocultarla.
- **Sí:** reutilizar la transición `fade` existente. Es la misma duración y
  lenguaje que el cambio de pantalla.
- **Sí:** renombrar el interruptor a «Vista previa de la tirada». El
  identificador y la clave no cambian; solo el texto visible.
- **No:** ocultar la franja de forma permanente o eliminarla del código. Sigue
  siendo la vista previa y el resumen de la tirada.
- **No:** un atajo de teclado nuevo. No hay regresión de teclado y añadirlo
  merece su propio spec de accesibilidad.
- **No:** persistir la vista previa. Es un estado del gesto.
- **No:** cambiar la acción de la esquina superior izquierda ni la transición
  de la pantalla de tirada.
- **No:** eventos, bus, store ni colas. Es una condición derivada.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Sin la franja fija, cuesta descubrir la pantalla de tirada | Mantener la esquina superior izquierda y documentarla; el icono del cuadrante ya existe. Una guía de onboarding puede añadirse en otro spec. |
| La franja desaparece justo cuando entra la pantalla de tirada | La pantalla de tirada es opaca y tapa el mazo; la transición de fundido evita el corte. Probar el orden de render. |
| `stripRef` se usa en otro sitio y se rompe al retirarlo | Buscar todas las referencias antes de eliminarlo; solo se usa en `findDeckTapTarget` y en el retorno de `setup`. |
| El doble toque en la zona superior cambia de objetivo | Ahora cae en la carta o el puntero; es el comportamiento natural al no existir la franja. Documentarlo. |
| La franja tapa el cuadrante o el puntero | La capa de feedback (36) sigue por encima de la franja (20); probar el solapamiento en la esquina. |
| El interruptor renombrado confunde a quien tenía la preferencia guardada | La clave y el identificador no cambian; solo el texto. El valor guardado se respeta. |
| El modo enfoque y la vista previa compiten | `overlaysHidden` tiene prioridad en la condición; probar ambos. |

## Lo que **no** está en este spec

- El modelo físico del mazo (SPEC 26).
- Persistir la vista previa o el estado del gesto.
- Añadir un atajo de teclado.
- Cambiar el contenido o el aspecto de la franja.
- Cambiar la acción de la esquina superior izquierda o del doble toque de la
  carta/puntero.
- Cambiar el modo enfoque, las descripciones o sus preferencias.
- Añadir eventos, bus, store, colas o tests automatizados.
- Cambios en `specs/.spec-config.yml`.

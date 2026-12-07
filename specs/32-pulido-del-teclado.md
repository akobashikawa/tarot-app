# SPEC 32 — Pulido del control por teclado

> **Estado:** Implementado
> **Depende de:** SPEC 06, SPEC 07, SPEC 14, SPEC 26, SPEC 31
> **Fecha:** 2026-12-07
> **Objetivo:** Completar el teclado con el volteo de la cima y la inversión de las flechas verticales, y hacer visible la posición seleccionada de la tirada.

## Por qué existe este spec

SPEC 31 dejó el teclado operativo, pero quedaron tres huecos al usarlo:

1. **No hay tecla para voltear la cima.** En el gesto, el doble toque sobre la
   carta la voltea; en el teclado no existe equivalente. Es la acción más
   repetida al leer el mazo.
2. **La selección de la tirada no se ve.** `.slot.selected` solo sube
   `z-index: 5`; con huecos solapados (CORAZON/CRUZ) y posiciones giradas no se
   distingue cuál es la posición actual del cursor.
3. **`↑`/`↓` siguen la convención de lista** (`↓` = siguiente). Con números de
   posición, lo natural es que `↑` suba el número y `↓` lo baje.

El barajado sostenido con `B` y su feedback visual quedan para su propia spec.

## Alcance

**In:**

- `Enter`, `NumpadEnter` y `Espacio` en el mazo voltean la cima (`flipTopCard`),
  con el guard del doble toque y la limpieza de toques pendientes del
  despachador.
- Invertir el eje vertical de la tirada: `↑` siguiente, `↓` anterior. `←`/`→`,
  `N`/`P` no cambian.
- Anillo ámbar visible en `.slot.selected`, con su variante para posiciones
  giradas (`.crossed::before`), sin estado nuevo.
- No robar `Enter`/`Espacio` a un botón enfocado (Copiar, Admin, Volver): el
  despachador deja que el navegador lo active.
- Añadir el volteo a `COMMAND_LABELS` y a la tabla de ayuda de «Ajustes».
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y añadir la
  nota «(SPEC 32)» en SPEC 31.

**Fuera de alcance:**

- Barajar sosteniendo `B`, el anillo girando y su feedback (SPEC 33).
- Cambiar el doble toque, el arrastre, el barajado o el giro del mazo.
- Otras teclas nuevas, reasignación o desactivación de atajos.
- Navegación por `Tab`, `tabindex` o roles.
- Persistir el cursor, la selección o los atajos.
- Cambiar `tarot:settings:v1`, los contratos JSON o `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

## Modelo de datos

```js
// Comando nuevo: reutiliza la funcion existente. Mismo guard que el doble
// toque; no se encola (voltear durante una animacion no tiene sentido).
flipTopCard: { run: flipTopCard, guarded: true, queueable: false },

// KEYMAPS.deck
Enter: 'flipTopCard',
NumpadEnter: 'flipTopCard',
Space: 'flipTopCard',

// KEYMAPS.spreads: solo cambia el eje vertical
ArrowUp: 'moveSelectionNext',      // antes: moveSelectionPrevious
ArrowDown: 'moveSelectionPrevious', // antes: moveSelectionNext
```

No hay estado nuevo: el anillo es CSS sobre el `.selected` que ya existe.

```css
/* Posicion seleccionada (tap o teclado, SPEC 31/32): pinta encima y se
   resalta con el ambar del feedback. La girada dibuja el anillo sobre su
   contorno acostado, no sobre la caja vertical invisible. */
.spreads-screen .slot.selected {
  z-index: 5;
  border-color: rgba(255, 225, 150, 0.85);
  box-shadow: 0 0 0 2px rgba(255, 225, 150, 0.4), 0 0 18px rgba(255, 225, 150, 0.3);
}

.spreads-screen .slot.crossed.selected {
  border-color: transparent;
  background: transparent;
  box-shadow: none;
}

.spreads-screen .slot.crossed.selected::before {
  border-color: rgba(255, 225, 150, 0.85);
  box-shadow: 0 0 0 2px rgba(255, 225, 150, 0.4), 0 0 18px rgba(255, 225, 150, 0.3);
}
```

## Comportamiento

### Mazo

- `Enter`, `NumpadEnter` o `Espacio` voltean la cima y dejan la orientación en
  la carta, como el doble toque.
- Durante la salida, la entrada, el giro o el barajado no hacen nada (mismo
  guard que `applyDeckDoubleTap`).
- `Espacio` no hace scroll ni alterna los overlays (`S` sigue siendo el tap).
- El doble toque sobre la carta o el puntero no cambia.

### Tirada

- `↑` y `N` avanzan a la posición siguiente (número mayor, con vuelta); `↓`,
  `←` y `P` retroceden.
- `Enter`/`Espacio` siguen confirmando (colocar o voltear) y el cursor se
  queda.
- Con un botón enfocado (por ejemplo tras pulsar «📋 Copiar»), `Enter`/`Espacio`
  activan el botón y no la posición: el comando no se dispara.

### Selección

- La posición seleccionada muestra un anillo ámbar, esté vacía u ocupada, y
  también en las posiciones giradas de la cruz celta (sobre el contorno
  acostado).
- El anillo usa el ámbar de la capa de feedback; el blanco de `.slot.active`
  (franja de tirada) no cambia.
- La selección sigue pintando encima (`z-index: 5`) y la descripción superior
  la sigue.

### Ayuda

- «Ajustes» añade la fila `Enter / Espacio — Voltear la cima` en el bloque del
  mazo, generada desde `KEYMAPS` como el resto.

## Plan de implementación

1. **Volteo.** Añadir el comando `flipTopCard` y las tres entradas al mapa del
   mazo; añadir la etiqueta para la ayuda. Prueba manual: `Enter` y `Espacio`
   voltean; el doble toque sigue volteando; durante una animación no pasa nada;
   `Espacio` no hace scroll.
2. **Flechas.** Invertir `ArrowUp`/`ArrowDown` en el mapa de la tirada. Prueba
   manual: `↑` sube el número con vuelta, `↓` lo baja; `←`/`→` y `N`/`P` siguen
   igual.
3. **Anillo.** Añadir el CSS de `.selected` y de `.crossed.selected::before`.
   Prueba manual: se ve con hueco vacío y con carta, en posición vertical y
   girada; el `z-index` se mantiene.
4. **Botones.** Ignorar `Enter`/`Espacio` cuando el foco está en un botón o
   enlace, para que el navegador los active. Prueba manual: tras pulsar
   «📋 Copiar», `Espacio` vuelve a copiar y no confirma una posición.
5. **Documentación.** Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md`,
   `PLAN.md` y la nota de SPEC 31. Prueba manual: la ayuda y el README listan
   el volteo y las flechas nuevas.

## Criterios de aceptación

- [x] `Enter`, `NumpadEnter` y `Espacio` voltean la cima del mazo.
- [x] Durante salida, entrada, giro o barajado no voltean.
- [x] `Espacio` no hace scroll ni alterna los overlays.
- [x] El doble toque sobre la carta o el puntero sigue volteando.
- [x] `↑` avanza a la posición siguiente (número mayor, con vuelta) y `↓` a la
      anterior.
- [x] `←`, `→`, `N` y `P` conservan su comportamiento.
- [x] La posición seleccionada muestra un anillo ámbar con el hueco vacío.
- [x] También con una carta colocada.
- [x] En una posición girada el anillo sigue el contorno acostado, no la caja
      vertical.
- [x] La selección conserva `z-index: 5` y la descripción superior la sigue.
- [x] Con un botón enfocado, `Enter`/`Espacio` activan el botón y no la
      posición.
- [x] La ayuda de «Ajustes» incluye la fila del volteo.
- [x] HTTP y `file://` arrancan sin errores de JavaScript.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md`, `PLAN.md` y SPEC 31 describen
      los cambios.
- [x] `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` no
      cambian.

## Decisiones

- **Sí:** `Enter` y `Espacio` voltean; son la acción principal de la pantalla,
  igual que confirman en la tirada.
- **Sí:** `↑` = siguiente y `↓` = anterior, con el criterio del número de
  posición; `←`/`→` se quedan como estaban.
- **Sí:** el anillo es CSS sobre `.selected`, sin estado ni capas nuevas.
- **Sí:** ámbar del feedback para la selección, distinto del blanco de la
  posición activa de la franja.
- **Sí:** respetar los botones enfocados; el teclado no debe apropiarse de
  `Enter`/`Espacio` cuando el navegador ya tiene un destino.
- **No:** tocar el doble toque, el barajado o el giro.
- **No:** barajar sosteniendo `B` (SPEC 33).
- **No:** persistir la selección ni reasignar teclas.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `↑`/`↓` contradicen la convención de lista | Es deliberado (número de posición); se documenta y `N`/`P` siguen disponibles. |
| El anillo vertical no coincide con una carta girada | Se dibuja sobre `.crossed.selected::before`, que ya representa el contorno acostado. |
| `Enter`/`Espacio` con un botón enfocado | Se ignora el atajo y se deja la activación nativa. |
| `Espacio` hace scroll en algún navegador | El despachador llama a `preventDefault` cuando resuelve un comando. |
| El volteo compite con el doble toque | Ambos comparten el mismo guard y el mismo efecto; no hay estado nuevo. |
| El ámbar del anillo choca con el blanco de «activa» | Son contextos distintos: `.selected` en la tirada, `.active` en la franja. |

## Lo que **no** está en este spec

- El barajado por teclado sostenido y su feedback (SPEC 33).
- El mapa de gestos, el doble toque y el barajado (SPEC 05, 14, 26).
- Otras teclas, reasignación o desactivación de atajos.
- Navegación por foco y accesibilidad completa.
- Persistencia, contratos JSON y `.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

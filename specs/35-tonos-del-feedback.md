# SPEC 35 — Tonos del feedback por comando

> **Estado:** Implementado
> **Depende de:** SPEC 24, SPEC 31, SPEC 34
> **Fecha:** 2026-12-07
> **Objetivo:** Que el cuadrante, el semicírculo y el destello del botón identifiquen el grupo semántico del comando con un color, definido en tokens fáciles de experimentar.

> **Nota (SPEC 42):** el grupo `admin` (turquesa) se retira al quedarse sin
> comandos; la ayuda usa un grupo `help` verde. Los demás tonos no cambian.

## Por qué existe este spec

Hoy todo el feedback usa el mismo dorado: el cuadrante dice *dónde* va el
gesto, pero no *qué* hace. Con ocho comandos de zona y tres naturalezas
distintas (navegar, ordenar el mazo, destruir, configurar), el color añade la
dimensión que falta sin ocupar espacio. Además, el color debe colgar del
**comando** y no de la zona, para que sobreviva a cualquier remapeo y para que
el gesto y la tecla del mismo comando coincidan siempre.

## Alcance

**In:**

- `COMMAND_TONES`: comando→tono, con cuatro grupos (`spreads`, `deck`,
  `danger`, `admin`).
- Tokens `--tone-*-bg` y `--tone-*-glow` en `:root`, con colores tentativos.
- Clases genéricas `.tone-spreads`, `.tone-deck`, `.tone-danger`, `.tone-admin`
  que solo definen los tokens; el consumidor decide qué pinta con ellos.
- `litCorner`, `litSide`, `flashCorner`, `flashSide` y `activeCorner`/
  `activeSide` pasan a llevar `{ zone, tone }`; la plantilla usa un helper
  `zoneClass(kind, zone)` en vez de comparar strings.
- El destello del botón «⚙ Admin» usa `tone-admin`; `.armed-circle`, el puntero
  agarrado y las capas no cambian.
- Muestras de color en las tablas de ayuda de «Ajustes» (una por fila con tono).
- Nota de accesibilidad: el color es redundante con la posición y la dirección
  del gesto.

**Fuera de alcance:**

- Cambiar la asignación de zonas o teclas (SPEC 34).
- Patrones, formas o animaciones nuevas.
- Cambiar el dorado del puntero agarrado o del círculo de barajado.
- Persistir tonos o exponerlos en «Ajustes».
- Cambiar `tarot:settings:v1`, los contratos JSON o `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

## Modelo de datos

```js
// El tono pertenece al comando, no a la zona: un remapeo futuro no lo rompe
const COMMAND_TONES = {
  openSpreadsScreen:    'spreads',   // ir a la tirada
  placeTopCard:         'spreads',   // enviar a la tirada
  recallLastPlacedCard: 'spreads',   // traer de la tirada
  advanceDeck:          'deck',      // orden del mazo
  bringBottomToTop:     'deck',
  turnDeck:             'deck',      // voltear el mazo
  resetDeckAndSpread:   'danger',    // destructivo
  openAdminScreen:      'admin',     // configuración
};

// Gesto y tecla comparten tono porque ambos derivan del comando
const toneOf = (commandId) => COMMAND_TONES[commandId] ?? null;
const zoneTone = (gesture) => toneOf(gestureCommand(gesture));

const litCorner = computed(() => {
  const g = direction.value;
  if (!(g?.kind === 'corner' && g.strength >= 1)) return null;
  return { zone: g.corner, tone: zoneTone(g) };
});

const activeCorner = computed(() => litCorner.value ?? flashCorner.value);
```

```js
// Plantilla: reemplaza activeCorner === 'top-left'
const activeZoneFor = (kind) =>
  kind === 'corner' ? activeCorner.value : activeSide.value;

const zoneClass = (kind, zone) => {
  const active = activeZoneFor(kind);
  return active?.zone === zone ? ['lit', `tone-${active.tone}`] : [];
};
```

```html
<div class="corner-zone top-left" :class="zoneClass('corner', 'top-left')"></div>
```

```css
:root {
  /* Colores tentativos: ajustar aquí y recargar */
  --tone-deck-bg:      rgba(255, 225, 150, 0.38);  /* dorado actual */
  --tone-deck-glow:    rgba(255, 225, 150, 0.30);
  --tone-spreads-bg:   rgba(190, 150, 255, 0.38);  /* morado */
  --tone-spreads-glow: rgba(190, 150, 255, 0.30);
  --tone-danger-bg:    rgba(255, 110, 110, 0.38);  /* rojo */
  --tone-danger-glow:  rgba(255, 110, 110, 0.30);
  --tone-admin-bg:     rgba(120, 255, 226, 0.38);  /* teal */
  --tone-admin-glow:   rgba(120, 255, 226, 0.30);
}

/* Las clases de tono solo definen tokens; cualquier elemento las consume */
.tone-deck    { --tone-bg: var(--tone-deck-bg);    --tone-glow: var(--tone-deck-glow); }
.tone-spreads { --tone-bg: var(--tone-spreads-bg); --tone-glow: var(--tone-spreads-glow); }
.tone-danger  { --tone-bg: var(--tone-danger-bg);  --tone-glow: var(--tone-danger-glow); }
.tone-admin   { --tone-bg: var(--tone-admin-bg);   --tone-glow: var(--tone-admin-glow); }

/* La regla base deja de fijar el dorado: lo toma del tono */
.corner-zone,
.semicircle {
  background: var(--tone-bg, var(--tone-deck-bg));
  box-shadow: 0 0 40px var(--tone-glow, var(--tone-deck-glow));
}
```

## Comportamiento

| Comando | Tono | Dónde se ve |
| --- | --- | --- |
| ir a la tirada | morado | cuadrante arriba-izquierda (gesto y `Q`) |
| colocar la cima | morado | semicírculo arriba (gesto y `W`/`↑`) |
| devolver la última colocada | morado | semicírculo abajo (gesto y `X`/`↓`) |
| pasar la cima al fondo | dorado | semicírculo izquierdo (gesto y `A`/`←`) |
| traer la carta del fondo | dorado | semicírculo derecho (gesto y `D`/`→`) |
| voltear el mazo | dorado | cuadrante abajo-derecha (gesto y `C`) |
| restablecer | rojo | cuadrante abajo-izquierda (gesto y `Z`) |
| administrador | turquesa | cuadrante arriba-derecha (gesto y `E`) y botón «⚙ Admin» en la tirada (`E`) |

- Si hay un gesto en curso y una tecla a la vez, manda el gesto (incluido su
  tono), como hoy.
- Los comandos sin zona (`showOverlays`, `confirmSelection`,
  `moveSelection*`, `copyReading`) no tienen tono ni destello.
- La copia ya tiene su propio feedback (el texto del botón cambia a «Copiado»):
  no se añade destello.
- El puntero agarrado y el círculo de barajado se quedan dorados: son el mazo,
  no un comando de zona.

### Ayuda de «Ajustes»

- Cada fila con tono muestra un punto del color del grupo antes de la acción;
  las filas sin tono no muestran punto.
- La fila de `E` (admin) aparece en el bloque del mazo y en el de la tirada con
  el punto turquesa.

## Dónde ajustar los colores

Todo lo que hace falta para experimentar está en dos bloques:

1. **`:root` (≈ líneas 16-23, ampliado):** los ocho tokens
   `--tone-*-bg` / `--tone-*-glow`. Cambiar solo estos valores y recargar. Es el
   único sitio necesario; las clases `.tone-*` no hay que tocarlas.
   - `bg` es el relleno del cuadrante o del punto de la ayuda; `glow` es el halo
     de 40 px. Se ajustan por separado.
2. **Regla base `.corner-zone, .semicircle` (≈ líneas 637-645):** solo para ver
   cómo se consumen las variables. No requiere cambios al experimentar.

Puntos secundarios, si hace falta afinarlos:

- `.spreads-screen .admin-button.flash` (bloque de acciones de la tirada,
  ≈ líneas 857-927): el destello del botón con el tono turquesa; debe quedar después
  de la regla `:hover`.
- `.key-tone` (bloque de la ayuda, ≈ líneas 1177-1216): el punto de 10 px de las
  tablas.
- `.armed-circle` (≈ 694-707) y el puntero agarrado (≈ 213-231): dorados fijos,
  fuera del sistema de tonos.

Se puede probar en vivo con las herramientas del navegador editando los tokens
sin recargar; el archivo es único y no hay compilación.

## Plan de implementación

1. **Tokens y clases.** Añadir los tokens a `:root` y las cuatro clases
   `.tone-*`; quitar el dorado fijo de la regla base. Prueba manual: sin tocar
   nada más, el feedback sigue dorado.
2. **Derivación.** Añadir `COMMAND_TONES` y `toneOf`; cambiar la forma de los
   computeds de zona a `{ zone, tone }` y actualizar la plantilla con el helper.
   Prueba manual: cada gesto y cada tecla encienden su zona con su color.
3. **Botón y ayuda.** El destello del botón toma `tone-admin`; `keyboardHelp`
   añade `tone` por fila y la plantilla dibuja el punto. Prueba manual: `E` en la
   tirada destella en turquesa; la ayuda muestra ocho puntos.
4. **Ajuste de paleta.** Revisar los cuatro tonos sobre `#1a1a24`, con una carta
   boca arriba en la parte inferior y con el panel de descripción visible;
   ajustar tokens hasta que turquesa y morado se distingan en móvil.
5. **Documentación.** `README.md` y `KNOWLEDGE.md` describen los grupos;
   `AGENTS.md` añade la línea de SPEC 35.

## Criterios de aceptación

- [x] Cada uno de los ocho comandos de zona enciende su cuadrante o semicírculo
      con el tono de su grupo, por gesto y por tecla.
- [x] El gesto y la tecla del mismo comando tienen el mismo tono.
- [x] El tono sigue al comando: si se cambia una zona de sitio, el color viaja
      con ella.
- [x] `E` en el mazo enciende arriba-derecha en turquesa; `E` en la tirada destella
      el botón «⚙ Admin» en turquesa.
- [x] El reset se ve rojo abajo-izquierda y el volteo dorado abajo-derecha.
- [x] Los comandos sin zona no encienden nada y no muestran punto en la ayuda.
- [x] La ayuda de «Ajustes» muestra el punto de color de cada comando con tono.
- [x] El puntero agarrado y el círculo de barajado siguen dorados.
- [x] Cambiar solo los tokens de `:root` cambia los colores sin tocar CSS de
      componentes.
- [x] Los cuatro tonos se distinguen en móvil sobre `#1a1a24`, también sobre el
      panel de descripción.
- [x] No hay texto nuevo que dependa del color: posición y dirección del gesto
      siguen informando por sí solas.
- [x] No cambian las capas `--z-*`, la persistencia, los contratos JSON ni
      `specs/.spec-config.yml`.
- [x] HTTP y `file://` arrancan sin errores de JavaScript.

## Decisiones

- **Sí:** el tono cuelga del comando, no de la zona; así gesto y tecla coinciden
  y un remapeo no deja colores mintiendo.
- **Sí:** morado = relación con la tirada; dorado = orden del mazo; rojo =
  destructivo; turquesa = configuración. Es una partición por naturaleza, no por
  posición.
- **Sí:** tokens en `:root` y clases que solo definen variables; el ajuste de
  paleta no toca componentes.
- **Sí:** puntos de color en la ayuda; es donde se aprende la leyenda.
- **Sí:** el destello del botón usa el mismo tono que su cuadrante.
- **No:** patrones o formas por tono; la posición y la forma ya distinguen
  esquina de lado.
- **No:** cambiar el dorado del puntero agarrado ni del círculo de barajado.
- **No:** persistir tonos ni exponerlos en «Ajustes».
- **Paleta tentativa:** los valores RGB son un punto de partida; el contrato es
  la partición en cuatro grupos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Turquesa y morado se confunden a 0.38 de opacidad | Separar el matiz (≈265° frente a ≈167°) y comprobar en móvil; el punto de la ayuda actúa de leyenda. |
| El rojo abajo-izquierda se lee como error sobre el panel de descripción | Es el tono del destructivo; si molesta, bajar el `glow` antes que el `bg` y comprobarlo con una carta boca arriba. |
| Los puntos de la ayuda añaden ruido | Van dentro de «Ajustes» y solo en filas con tono; se pueden retirar sin afectar al feedback de la app. |
| El color se convierte en el único canal | La posición de la zona y la dirección del gesto siguen informando; el color es redundante a propósito. |
| Cambiar la paleta obliga a reescribir la spec | Los tokens son el contrato; ajustar valores no reabre la spec. |
| El destello del botón compite con el `:hover` | `.flash` se declara después de `:hover` y ambas comparten especificidad. |

## Lo que **no** está en este spec

- La asignación de zonas y teclas (SPEC 34).
- La forma, el umbral y las capas del feedback (SPEC 24).
- El puntero agarrado, el círculo de barajado y el modo enfoque (SPEC 05, 23).
- Persistencia, contratos JSON y `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

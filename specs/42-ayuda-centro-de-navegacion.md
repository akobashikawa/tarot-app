# SPEC 42 — La ayuda como centro de navegación

> **Estado:** Implementado
> **Depende de:** SPEC 06, 08, 15, 23, 24, 25, 31, 33, 34, 35, 37, 41
> **Fecha:** 2026-12-10
> **Objetivo:** Mover la ayuda a la esquina superior derecha y convertirla en el
> centro de navegación, con configuración y reset accesibles desde ella, un
> diagrama del mapa de gestos, las tablas y un glosario breve.

> **Nota:** sustituye parte de SPEC 34 (la esquina superior derecha ya no abre
> el administrador) y de SPEC 41 (la ayuda deja de compartir el tono `admin` y
> absorbe el comando de la esquina). El reset por la esquina inferior izquierda
> se mantiene, de momento, en paralelo al botón de la ayuda.

> **Nota de pulido:** las acciones pasan a una fila fija arriba a la derecha
> (espejo de la pantalla de tirada), el botón de la ayuda se llama «⚙ Admin»
> como el de la tirada, las tablas y el glosario se compactan a una fila por
> ítem sin apilarse en móvil, y el diagrama se replica en `public/guia.html`.

## Por qué existe este spec

Hoy las cuatro esquinas son cuatro destinos equivalentes, y el gesto superior
derecho abre el administrador: un panel de configuración que se usa poco y que
puede alterar la partida. La ayuda, en cambio, es la pantalla que explica el
resto, y solo se alcanza con teclado o con botones: en táctil no tiene gesto.

La ayuda es el mejor candidato a gesto porque es segura, central y didáctica.
Al llegar allí se encuentran las dos acciones que el gesto desplazó
—configuración y reset— y el contenido puede empezar por un mapa visual, seguir
con las tablas y terminar con un glosario. El resultado es un modelo
**hub-and-spoke**: un gesto lleva al sitio que explica y desde allí se va a los
demás, en lugar de cuatro destinos que compiten.

El coste es explícito: el administrador pierde gesto y tecla. Queda en el botón
de la tirada y en el de la ayuda. Es una decisión de producto, no un efecto
colateral.

## Alcance

**In:**

- `ZONE_COMMANDS['top-right'] = 'toggleHelp'`: el gesto superior derecho abre
  la ayuda; `E` (posición física de esa esquina) hace lo mismo en el mazo y en
  la tirada.
- La ayuda se convierte en el punto de entrada de la configuración y del reset:
  botón «⚙ Admin» (abre el administrador encima) y botón «⟲ Reiniciar».
- `resetGame` devuelve si el reinicio se completó; el botón de la ayuda vuelve
  al mazo solo si se confirmó y no si se canceló.
- Grupo de tono `help` en verde (`--tone-help-bg`/`--tone-help-glow`), usado por
  el cuadrante superior derecho, el destello del botón «?» y el punto de la
  tabla.
- Reordenar la pantalla: acciones, diagrama de la carta con las ocho zonas y
  las letras QWERTY, tablas de gestos y teclas, glosario breve y enlace a la
  guía.
- `HELP_GLOSSARY`: glosario de 9–10 términos como datos puros, renderizado con
  `<dl>`.
- Diagrama decorativo (`aria-hidden="true"`): carta 8:13, cuatro cuadrantes,
  cuatro semicírculos, puntero central con `S`; las tablas siguen siendo la
  fuente accesible.
- Limpieza de comandos y clases muertas: `openAdminScreen`, `openHelpScreen` y
  `closeHelpScreen` salen del bus; `adminButtonClass`, su destello y el grupo
  de tono `admin` (`--tone-admin-*`, `.tone-admin`) se retiran, y el fallback
  del destello pasa a `--tone-help-*`.
- `backLabel` aprende `help`: «← Ayuda» al volver del administrador abierto
  desde la ayuda.
- Mantener el reset de la esquina inferior izquierda, documentado como
  duplicación temporal.
- Actualizar `public/guia.html` (la esquina superior derecha ya no abre la
  administración y el diagrama de la carta se replica) y `README.md`,
  `AGENTS.md`, `KNOWLEDGE.md` y las notas de SPEC 34, 35 y 41.
- Matriz manual de pruebas.

**Fuera de alcance:**

- Retirar el reset de la esquina inferior izquierda; se mantiene hasta que el
  modelo de navegación esté asentado.
- Reasignar teclas más allá de la paridad de `E`; el administrador no gana otro
  atajo.
- Reorganizar las pestañas o el contenido del administrador.
- Onboarding, tutorial guiado o globos sobre la interfaz.
- Editar la guía estática desde la aplicación o repetir en ella la tabla de
  atajos.
- Persistir la ayuda, la pila de pantallas o un indicador de «ya visto».
- Internacionalización; todo el texto sigue en español.
- Administrador, mazos, tiradas, contratos JSON, `tarot:settings:v1` y
  `specs/.spec-config.yml`.
- Tests automatizados (el repo no tiene toolchain; matriz manual abajo).

## Modelo de datos

Mapa de gestos y teclado: cambia un destino, no la estructura.

```js
const ZONE_COMMANDS = {
  'top-left':     'openSpreadsScreen',
  'top-right':    'toggleHelp',        // antes: openAdminScreen
  'bottom-right': 'turnDeck',
  'bottom-left':  'resetDeckAndSpread',
  top:            'placeTopCard',
  left:           'advanceDeck',
  right:          'bringBottomToTop',
  bottom:         'recallLastPlacedCard',
};

// KEY_GRID no cambia: KeyE sigue siendo la esquina superior derecha.
// DECK_KEYMAP y KEY_FEEDBACK se derivan, así que E y el gesto quedan
// alineados sin declarar nada a mano.

const KEYMAPS = {
  // ...
  spreads: {
    // ...
    KeyE: 'toggleHelp',                // antes: openAdminScreen
  },
};
```

Tonos y limpieza del bus:

```js
const COMMAND_TONES = {
  // ...
  toggleHelp: 'help',                  // antes: 'admin'
  // openAdminScreen, openHelpScreen y closeHelpScreen se retiran
};

const COMMAND_LABELS = {
  // ...
  toggleHelp: 'Abrir o cerrar la ayuda',
  // se retiran las etiquetas de los tres comandos eliminados
};

const COMMAND_BUTTONS = {
  toggleHelp: 'help-button',           // único comando con botón
};
```

`?`, `F1`, `E` y el gesto superior derecho despachan **`toggleHelp`**. Los
botones («?» de la tirada, «? Ayuda» del administrador y «Ver guía y atajos»)
llaman a `openHelp()` directamente; no necesitan un comando propio.

Reset con resultado:

```js
// Devuelve true solo si la partida se reinició (no si se canceló).
const resetGame = () => {
  if (hasGameStateToLose() && !window.confirm('¿Restablecer…?')) return false;
  restartGame(currentDeckId.value, spread.value.id);
  return true;
};
```

Glosario como datos puros:

```js
const HELP_GLOSSARY = [
  { term: 'Mazo', definition: '…' },
  // ~10 entradas: tirada, posición, puntero, barajar, invertir,
  // al derecho/invertida, boca arriba/abajo, lectura, copiar
];
```

Criterio: **sin estado nuevo**. La pila, `toggleHelp` y el glosario viven en
memoria; `tarot:settings:v1` no gana claves.

## Comportamiento

### Navegación

| Acción | Antes | Después |
| --- | --- | --- |
| Esquina superior derecha (mazo) | administrador | ayuda |
| `E` en el mazo | administrador | ayuda |
| `E` en la tirada | administrador | ayuda (destella el botón «?») |
| `?` / `F1` | abre/cierra ayuda | igual |
| `E` en la ayuda | — | nada (`KEYMAPS.help` vacío) |
| «⚙ Admin» en la tirada | administrador | igual |
| «⚙ Admin» en la ayuda | — | administrador encima de la ayuda |
| Volver desde ese administrador | — | «← Ayuda» |
| `Esc` desde ese administrador | — | vuelve a la ayuda |

Reglas:

- La ayuda sigue apilándose sobre el mazo, la tirada o el administrador y
  vuelve al origen exacto. Si el origen es la ayuda, el admin vuelve a ella.
- `E` en la ayuda no hace nada: para cerrarla están `?`/`F1`, `Esc` y el botón
  de volver.
- El administrador ya no tiene gesto ni tecla: se abre desde «⚙ Admin» en la
  tirada, desde «⚙ Admin» en la ayuda y desde «Ver guía y atajos» para
  ir en sentido contrario.
- Sin estado que perder, el reset no pregunta; con cartas, orden alterado,
  orientaciones o historial, confirma.

### Acciones de la ayuda

- Fijas arriba a la derecha, como el grupo «⚙ Admin» / «?» de la pantalla de
  tirada, dos botones:
  - **«⚙ Admin»**: `openAdmin()`, que apila el administrador encima. Usa la
    misma etiqueta que el botón de la tirada.
  - **«⟲ Reiniciar»**: ejecuta el reset con confirmación. Si se cancela, la
    ayuda sigue abierta y no cambia nada. Si se completa, cierra la ayuda, no
    restaura el foco de origen y muestra el mazo reiniciado.
- Los botones se envuelven en pantallas estrechas, comparten el estilo
  `.help-button` y usan `touch-action: manipulation`.
- La cabecera fija lleva un velo superior (gradiente de 76 px) sobre el
  contenido, por debajo de los botones, para que el texto que pasa al hacer
  scroll no se lea a través de ellos. El mismo velo se aplica a la pantalla
  del administrador, que también tiene el botón de volver fijo; la tirada no lo
  lleva porque debajo hay un lienzo y no texto.
- El reset de la esquina inferior izquierda del mazo sigue funcionando igual y
  comparte `resetGame`; la duplicación es temporal y queda anotada.

### Diagrama

- Representa la carta en su proporción 8:13 con:
  - cuatro cuadrantes en las esquinas, con las letras `Q`, `E`, `Z`, `C`;
  - cuatro semicírculos en los lados, con `W`, `A`, `D`, `X`;
  - el puntero en el centro con `S` (mostrar franjas y descripciones).
- Decorativo: `aria-hidden="true"`, `pointer-events: none`, sin foco ni
  interacción. La tabla de gestos que va debajo es la fuente accesible.
- Colores: los cuadrantes usan los tonos de su comando (morado tirada, verde
  ayuda, dorado mazo, rojo reset) sobre un contorno neutro; el centro y el
  puntero, el dorado del puntero.
- Escala con el ancho disponible (máximo ~300 px) y se mantiene legible a
  400 px.

### Glosario y orden

Orden de la pantalla:

1. Botón de volver y, arriba a la derecha, la fila fija de acciones.
2. `h1` «Ayuda» e intro de teclado físico.
3. Diagrama.
4. Tabla de gestos (generada desde `ZONE_COMMANDS`).
5. Tablas de teclas por pantalla y globales (generadas desde `KEYMAPS`).
6. Glosario breve (`<dl>`).
7. Enlace «Leer la guía completa» y ruta visible.

Las tablas y el glosario son compactos: una fila por ítem, sin apilar la
entrada y su descripción en dos líneas en móvil. La acción puede envolver
dentro de su celda; el término y la definición mantienen dos columnas incluso
a 400 px.

`HELP_GLOSSARY` son datos puros; el `<dl>` usa `<dt>` para el término y `<dd>`
para la definición. Nada de negritas dentro de párrafos: el glosario es una
lista de definiciones, no prosa.

### Feedback y tonos

- `:root` gana `--tone-help-bg` y `--tone-help-glow` (verde, a juego con
  `--surface-help`) y `.tone-help` los asigna.
- El cuadrante superior derecho se ilumina en verde con el gesto y con `E`/`?`
  en el mazo.
- En la tirada, `?` y `E` destellan el botón «?» en verde.
- El punto de la fila de ayuda en las tablas usa el mismo tono.
- El botón «⚙ Admin» de la tirada ya no destella: no hay comando de teclado que
  lo encienda. Se retiran `adminButtonClass` y la clase `.flash` asociada.

### Foco y accesibilidad

- Se mantiene el foco en el `h1` al entrar y la devolución al control de origen
  al cerrar con `Esc`, `?` o el botón de volver.
- El reset con éxito **no** devuelve el foco al origen: la pantalla de origen
  puede haberse ocultado y el destino es el mazo. Se limpia la referencia antes
  de navegar.
- El administrador abierto desde la ayuda conserva su propio foco y su vuelta
  «← Ayuda»; al cerrarlo, el `watch` de `activeScreen` devuelve el foco al `h1`
  de la ayuda, igual que al entrar por primera vez.
- El diagrama no introduce trampas de foco ni elementos enfocables.

### Guía estática

- `public/guia.html` describe las esquinas: la superior derecha pasa a «abre la
  ayuda», y se añade que la configuración y el reinicio viven dentro de la
  ayuda.
- Sigue sin tablas de atajos y sin referencias a `KEYMAPS`; el enlace se abre
  en pestaña nueva y la partida no se pierde.

## Plan de implementación

1. **Mapa, teclado y tonos.** Cambiar `ZONE_COMMANDS['top-right']`, `KeyE` en
   la tirada, `COMMAND_TONES`/`COMMAND_LABELS`, retirar `openAdminScreen`,
   `openHelpScreen` y `closeHelpScreen` del bus, dejar `COMMAND_BUTTONS` con
   `toggleHelp`, añadir los tokens verdes, retirar el grupo `admin` y
   `adminButtonClass`, `backLabel.help` y el fallback verde del destello.
   Prueba manual: gesto y `E` abren la ayuda desde mazo y tiradas; el admin se
   abre solo con botones; el cuadrante y el botón «?» lucen verdes; volver
   desde el admin dice «← Ayuda».
2. **Acciones y reset.** Fila de acciones, `resetGame` con retorno, navegación
   al mazo solo con confirmación, limpieza del foco de origen al reiniciar y
   conservación del reset de la esquina inferior izquierda. Prueba manual:
   cancelar conserva la ayuda; confirmar deja el mazo limpio; el reset del mazo
   sigue pidiendo confirmación igual que antes.
3. **Diagrama y glosario.** Markup y CSS del mapa con cuadrantes, semicírculos,
   letras y puntero central; `HELP_GLOSSARY` y el `<dl>`; reordenar la pantalla
   y compactar tablas y glosario a una fila por ítem. Prueba manual: el
   diagrama no recibe foco ni punteros, las letras coinciden con `KEY_GRID`, la
   tabla sigue siendo la fuente para lectores de pantalla y a 400 px no hay
   desbordamiento ni filas apiladas.
4. **Guía y documentación.** `guia.html` (con el diagrama), `README.md`,
   `AGENTS.md`, `KNOWLEDGE.md`, notas de SPEC 34/35/41 y matriz completa.
   Prueba manual: ninguna documentación dice que la esquina superior derecha
   abre el administrador y `tarot:settings:v1` no cambia.

## Criterios de aceptación

- [x] La esquina superior derecha del mazo abre la ayuda.
- [x] `E` abre la ayuda en el mazo y en la tirada; gesto y tecla comparten
      comando y feedback.
- [x] `?` y `F1` siguen abriendo y cerrando la ayuda desde cualquier pantalla.
- [x] `E` en la ayuda no hace nada; `?`/`F1`, `Esc` y volver la cierran.
- [x] «⚙ Admin» abre el administrador encima de la ayuda y volver dice
      «← Ayuda»; `Esc` vuelve a la ayuda y otro `Esc` al mazo.
- [x] «⚙ Admin» de la tirada sigue abriendo el administrador y usa la misma
      etiqueta que el de la ayuda.
- [x] El administrador ya no se abre con ningún gesto ni tecla, y no quedan
      `openAdminScreen`, `openHelpScreen` ni `closeHelpScreen` en el bus.
- [x] «⟲ Reiniciar» pide confirmación solo si hay estado; cancelar deja la
      ayuda abierta y confirmar cierra la ayuda y muestra el mazo.
- [x] El reset de la esquina inferior izquierda sigue funcionando y
      confirmando igual que antes.
- [x] El cuadrante superior derecho, el destello del botón «?» y el punto de la
      tabla de ayuda usan el tono verde de la ayuda.
- [x] El botón «⚙ Admin» de la tirada ya no destella y `adminButtonClass`,
      `.tone-admin` y `--tone-admin-*` no existen; el fallback del destello usa
      el verde de la ayuda.
- [x] El diagrama muestra cuatro cuadrantes, cuatro semicírculos y `S` en el
      puntero; es decorativo y no recibe foco ni punteros.
- [x] El glosario se renderiza como `<dl>` con 9–10 términos.
- [x] El orden es volver arriba a la izquierda, acciones fijas arriba a la
      derecha, título, diagrama, gestos, teclas, glosario y enlace.
- [x] A 400 px no hay scroll horizontal y las tablas mantienen una fila por
      ítem, sin apilar entrada y descripción.
- [x] `public/guia.html` dice que la esquina superior derecha abre la ayuda, no
      repite atajos y muestra el mismo diagrama de la carta.
- [x] `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y las notas de SPEC 34/35/41
      describen el cambio.
- [x] `tarot:settings:v1` sigue siendo la única clave y no gana campos.
- [x] HTTP y `file://` arrancan sin errores de JavaScript.

## Pruebas manuales

| Caso | Resultado esperado |
| --- | --- |
| Arrastrar el puntero a la esquina superior derecha | Se ilumina en verde y al soltar abre la ayuda |
| `E` en el mazo | Abre la ayuda y el cuadrante se ilumina en verde |
| `E` en la tirada | Abre la ayuda y destella «?» en verde |
| `E` dentro de la ayuda | No hace nada |
| `?` en la ayuda | La cierra y vuelve al origen |
| «⚙ Admin» en la ayuda | Admin encima; volver «← Ayuda»; `Esc` ayuda; `Esc` mazo |
| «⚙ Admin» en la tirada | Admin normal, volver «← Tiradas» |
| «⟲ Reiniciar» con cartas colocadas | Confirma; al aceptar, mazo limpio; al cancelar, ayuda abierta |
| «⟲ Reiniciar» sin estado | Reinicia sin preguntar y muestra el mazo |
| Esquina inferior izquierda con cartas | Confirma y reinicia como siempre |
| Leer la ayuda con teclado | Foco en el título; el diagrama no aparece en el orden de tabulación |
| Leer la ayuda con lector de pantalla | El diagrama se ignora; la tabla de gestos se anuncia |
| 400 px de ancho | Diagrama y acciones caben; tablas apiladas |
| Enlace a la guía | Pestaña nueva; la partida sigue viva |
| Recargar tras usar la ayuda | Arranca en el mazo; sin claves nuevas |

## Decisiones

- **Sí:** la ayuda ocupa la esquina superior derecha (decisión del usuario):
  es el destino que explica y el único que gana con un gesto seguro; el
  administrador es de uso ocasional.
- **Sí:** `E` mantiene la paridad y abre ayuda también en la tirada (decisión
  del usuario): la rejilla QWERTY no puede mentir.
- **Sí:** el administrador pierde gesto y tecla: se llega por botones. Es el
  precio del modelo hub-and-spoke y se documenta.
- **Sí:** configuración y reset dentro de la ayuda (decisión del usuario): el
  gesto deja de ser solo informativo y concentra las acciones de la app.
- **Sí:** el reset de la ayuda vuelve al mazo al confirmar (decisión del
  usuario): reiniciar y quedarse leyendo la ayuda oculta el resultado.
- **Sí:** tono verde propio (decisión del usuario): el color anticipa la
  superficie de destino, como en SPEC 35.
- **Sí:** diagrama anotado con letras QWERTY y `S` en el centro (decisión del
  usuario): enseña la rejilla física de un vistazo, sin sustituir a la tabla.
- **Sí:** `toggleHelp` como único comando de ayuda, despachado por gesto,
  `E`, `?` y `F1`: elimina los alias que ya hacían falta en SPEC 41.
- **Sí:** el reset de la esquina inferior izquierda se mantiene temporalmente:
  cambiarlo ahora mezclaría dos cambios de navegación en un mismo spec.
- **No:** un atajo nuevo para el administrador; no hay hueco en la rejilla y
  los botones cubren el caso.
- **No:** persistir la ayuda o la pila; el glosario y el diagrama no son
  configuración.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El administrador queda menos descubrible | Dos botones visibles (tirada y ayuda) y «Ver guía y atajos» en «Ajustes»; la guía estática lo explica |
| Un reset accidental desde la ayuda | `window.confirm` cuando hay estado y navegación solo tras confirmar |
| Dos caminos de reset con comportamiento distinto | Ambos comparten `resetGame`; el de la ayuda añade solo la navegación posterior |
| El gesto/tecla deja de coincidir si alguien toca `KEY_GRID` | `ZONE_COMMANDS` sigue siendo la fuente única; el criterio exige que gesto y `E` compartan comando |
| El diagrama duplica la tabla y confunde a lectores de pantalla | `aria-hidden` + `pointer-events: none`; la tabla es la fuente accesible |
| Se pierde el foco por navegar al mazo tras el reset | Se limpia `helpReturnFocus` antes de navegar; el criterio lo verifica |
| Referencias cruzadas obsoletas (README, guía, notas) | Paso 4 dedicado a documentación y búsqueda de «superior derecha» |

## Lo que **no** está en este spec

- Retirar el reset de la esquina inferior izquierda.
- Reasignar teclas más allá de `E` o darle otro atajo al administrador.
- Reorganizar las pestañas o el contenido del administrador.
- Onboarding, tutorial guiado, ayuda contextual o búsqueda.
- Editar la guía estática desde la aplicación.
- Persistencia de la ayuda, de la pila o de un indicador de «ya visto».
- Internacionalización.
- Mazos, tiradas, contratos JSON, `tarot:settings:v1` y
  `specs/.spec-config.yml`.
- Tests automatizados: la verificación es la matriz manual de arriba.

Cada uno de esos puntos, si llega, va en su propio spec.

# SPEC 08 — El administrador de tiradas y la tirada por default

> **Estado:** Aprobado
> **Depende de:** SPEC 02, SPEC 03, SPEC 06, SPEC 07
> **Fecha:** 2026-10-26
> **Objetivo:** Añadir el administrador de tiradas —con la tirada de tres cartas y la cruz celta definidas como JSON— que permite elegir la tirada por default, persistida en localStorage, y aplicarla al instante reiniciando mazo, tirada y vista.

## Por qué existe este spec

La selección de la tirada activa y el administrador fueron diferidos en SPEC 03 y SPEC 06. Hasta ahora `TIRADA_TIEMPO` está fijada en el código y la pantalla de tiradas, la franja superior y el zoom asumen tres posiciones. La cruz celta obliga a que la tirada sea un dato (JSON) y a que las vistas midan la tirada activa en vez de suponer su tamaño. Este spec introduce además la primera persistencia de la app: solo la elección de la tirada por default.

## Alcance

**In:**

- Las tiradas como datos: `TIRADAS`, un array de definiciones JSON con `id`, `nombre`, `ubicacion` y `posiciones`; cada posición con `nombre`, `ubicacion` y `rotacion`.
- Dos tiradas iniciales:
  - `tres-cartas`: la tirada de tres cartas ya existente (PRESENTE, PASADO, FUTURO), con sus mismas ubicaciones y sin rotaciones.
  - `cruz-celta`: la cruz celta clásica de 10 posiciones, con la posición 2 (CRUZ) girada 90° sobre la 1 (CORAZON): CORAZON, CRUZ, BASE, PASADO, CORONA, FUTURO, CONSULTANTE, AMBIENTE, DESEO, RESULTADO.
- La tirada activa se inicializa desde la tirada por default; sin valor guardado, `tres-cartas`.
- La tirada por default se guarda en `localStorage` con la clave versionada `tarot:tirada-default:v1`; se guarda solo el `id`, no el JSON de la definición.
- Botón «⚙ Tiradas» en la esquina superior derecha de la pantalla de tiradas (espejo del «← Mazo»): abre el administrador de tiradas.
- Administrador de tiradas a pantalla completa (`pantallaActiva = 'adminTiradas'`), con fundido breve como el resto de pantallas:
  - Lista de tiradas disponibles: nombre, número de posiciones y distintivo DEFAULT en la tirada por default.
  - La fila seleccionada muestra su JSON de definición en solo lectura, con `id`, `nombre`, `ubicacion` y `posiciones` (nombre, ubicación y rotación). No incluye las cartas colocadas.
  - Botón «Usar como default»: guarda la elección, la aplica al instante como tirada activa y se deshabilita si la seleccionada ya es la default.
  - Botón «← Tiradas» para volver.
  - En pantallas anchas, lista y JSON en dos columnas; en móvil, apilados y con scroll.
- Al aplicar una tirada: se reinician el mazo (78 cartas), la tirada (todas las posiciones vacías) y la vista; se cancelan gestos, barajado y animaciones pendientes.
- La vista de la pantalla de tiradas se ajusta a la tirada completa al aplicar una tirada y al entrar por primera vez con una tirada que no es la de tres cartas; la de tres cartas conserva la primera entrada al 100% de SPEC 06.
- La franja superior se adapta a la tirada activa: la de tres cartas mantiene su aspecto actual (con etiquetas); las tiradas de más de tres posiciones se escalan a un recuadro fijo y muestran solo los números, sin etiquetas.
- La pantalla de tiradas soporta posiciones giradas: el hueco vacío y la carta de una posición con `rotacion` se dibujan girados, su etiqueta se coloca encima del contorno acostado para no solaparse con la de la posición inferior, y el volteo 3D de SPEC 07 sigue funcionando. Los límites del zoom y del pan incluyen la rotación y las etiquetas.
- Actualizar el README con el botón del administrador, la selección de la tirada por default y las dos tiradas iniciales.

**Fuera de alcance (para specs futuros):**

- Crear, copiar, editar y borrar tiradas; editar el JSON desde la interfaz; importar o exportar JSON.
- Administrador de mazos, temas, ventanas flotantes y las otras acciones de esquina del README.
- Persistir el mazo, las cartas colocadas, el zoom o el scroll; cada apertura parte de mazo completo y tirada vacía.
- Conservar el estado de cada tirada por separado; cambiar de tirada siempre reinicia.
- Confirmación antes de cambiar de tirada, deshacer o reset manual.
- Información contextual de la tirada o de las cartas y puntero en la pantalla de tiradas.
- Cambios en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Definiciones de tiradas (fuente de verdad, en el código). `carta` no
// forma parte de la definición: es estado de la tirada activa.
const TIRADAS = [
  {
    id: 'tres-cartas',
    nombre: 'TRES CARTAS',
    ubicacion: { x: 0, y: 0 },
    posiciones: [
      { nombre: 'PRESENTE', ubicacion: { x:  0.0, y: 0 }, rotacion: 0 },
      { nombre: 'PASADO',   ubicacion: { x: -1.1, y: 0 }, rotacion: 0 },
      { nombre: 'FUTURO',   ubicacion: { x:  1.1, y: 0 }, rotacion: 0 },
    ],
  },
  {
    id: 'cruz-celta',
    nombre: 'CRUZ CELTA',
    ubicacion: { x: 0, y: 0 },
    posiciones: [
      { nombre: 'CORAZON',     ubicacion: { x:  0.0, y:  0.0 }, rotacion: 0 },
      { nombre: 'CRUZ',        ubicacion: { x:  0.0, y:  0.0 }, rotacion: 90 },
      { nombre: 'BASE',        ubicacion: { x:  0.0, y:  2.0 }, rotacion: 0 },
      { nombre: 'PASADO',      ubicacion: { x: -1.4, y:  0.0 }, rotacion: 0 },
      { nombre: 'CORONA',      ubicacion: { x:  0.0, y: -2.0 }, rotacion: 0 },
      { nombre: 'FUTURO',      ubicacion: { x:  1.4, y:  0.0 }, rotacion: 0 },
      { nombre: 'CONSULTANTE', ubicacion: { x:  3.3, y:  3.0 }, rotacion: 0 },
      { nombre: 'AMBIENTE',    ubicacion: { x:  3.3, y:  1.0 }, rotacion: 0 },
      { nombre: 'DESEO',       ubicacion: { x:  3.3, y: -1.0 }, rotacion: 0 },
      { nombre: 'RESULTADO',   ubicacion: { x:  3.3, y: -3.0 }, rotacion: 0 },
    ],
  },
];

// Elección persistida: solo el id de la definición
const CLAVE_TIRADA_DEFAULT = 'tarot:tirada-default:v1';
const TIRADA_DEFAULT_INICIAL = 'tres-cartas';
const tiradaDefaultId = ref(leerTiradaDefault()); // fallback: tres-cartas

// Tirada activa: copia de la definición con `carta: null` en cada
// posición; las posiciones se llenan con { nombre, bocaArriba }.
// { id, nombre, ubicacion, posiciones: [{ nombre, ubicacion, rotacion, carta }] }
const tirada = ref(copiarTirada(definicionDe(tiradaDefaultId.value)));

// Administrador: fila seleccionada para la vista JSON; no cambia la
// tirada activa hasta pulsar «Usar como default»
const tiradaSeleccionadaId = ref(tiradaDefaultId.value);
```

Convenciones:

- Unidades: la ubicación de la tirada es absoluta (centrada en la vista) y la de cada posición es relativa a ella, en anchos de hueco; `x` positiva a la derecha, `y` positiva abajo. La carta mide 8:13.
- `rotacion` en grados: `0` es la carta vertical; `90` la cruzada horizontal. El giro se aplica al hueco vacío y a la carta colocada, no a la etiqueta ni al número: el contorno acostado y el número/etiqueta siguen legibles.
- La etiqueta de una posición con `rotacion` distinta de `0` se coloca encima del contorno acostado (la de CORAZON, debajo); así CRUZ no comparte línea con CORAZON.
- Los límites del contenido de la pantalla de tiradas (`contenidoTirada`) incluyen la rotación y la etiqueta esté arriba o abajo: para una posición girada 90°, el hueco aporta media altura de carta en horizontal y media anchura en vertical. El zoom mínimo, el máximo de 3× y el clamp del pan usan esos límites.
- La tirada por default se lee al arrancar: si la clave falta, el `id` no existe en `TIRADAS` o `localStorage` falla, se usa `tres-cartas`. Solo se escribe al aplicar una tirada, y se guarda el `id` como cadena.
- La tirada activa se carga desde la default antes del primer render: no hay destello de la tirada de tres cartas cuando la default es la cruz celta.
- Al aplicar una tirada se reinician `mazo` (`[...MAZO]`), `bocaArriba` (`false`), `tirada` (`copiarTirada(definicion)`), el puntero (`posX`/`posY` a 0) y los estados de barajado, toque pendiente y salida de carta.
- La vista se ajusta al volver a la pantalla de tiradas, no mientras el administrador está abierto: con el administrador activo la pantalla de tiradas está oculta y no se puede medir. Una bandera `ajustarVista` hace que la entrada a `'tiradas'` fije `zoom` al `zoomMinimo()` y centre `desplazamiento`.
- La franja superior conserva su maquetación actual para tres posiciones. Para más de tres, el lienzo se escala a un recuadro de como máximo 80vw por 18dvh, con los números visibles y las etiquetas ocultas; la rotación se refleja en la mini carta.
- El JSON del administrador es la definición (`TIRADAS[i]`), no la tirada activa: no contiene `carta`, se muestra en un `<pre>` seleccionable y no se edita.
- El administrador es una tercera pantalla (`'mazo' | 'tiradas' | 'adminTiradas'`). El botón «⚙ Tiradas» y el «← Tiradas» se excluyen de los gestos de pan y doble toque, como el «← Mazo».
- Los nombres de la cruz celta se usan tal como los dio el usuario, en mayúsculas y sin tildes (`CORAZON`, `CRUZ`, etc.).

## Plan de implementación

1. **Tiradas como JSON.** Sustituir `TIRADA_TIEMPO` por `TIRADAS` con las dos definiciones, añadir `id` y `rotacion` a las posiciones, adaptar `copiarTirada` para copiarlos y arrancar la tirada activa desde la definición por default (`tres-cartas` mientras no exista la clave). La tirada de tres cartas debe verse y comportarse igual que antes. Prueba manual: abrir la app; la franja, la pantalla de tiradas, los gestos y el doble toque siguen igual; en consola, `TIRADAS` contiene las dos definiciones.
2. **Posiciones giradas y cruz celta.** Añadir el giro del hueco vacío y de la carta colocada (contorno acostado y rotación en un contenedor exterior con el volteo 3D de SPEC 07 dentro), la etiqueta encima del contorno para las posiciones giradas y el cálculo de límites con rotación y etiquetas. Exponer `cambiarTirada(id)` para activar una tirada desde consola (la usará el administrador). Prueba manual: `vm.cambiarTirada('cruz-celta')` muestra las 10 posiciones en la disposición clásica, CRUZ girada sobre CORAZON, etiquetas sin solaparse, zoom/pan y doble toque funcionando (incluido el volteo de CRUZ).
3. **Franja adaptativa.** Para más de tres posiciones, escalar la tirada completa a un recuadro fijo (máximo 80vw por 18dvh), sin etiquetas y con números; la tirada de tres cartas conserva su franja actual. Prueba manual: con la cruz celta activa, la franja del mazo muestra las 10 posiciones sin desbordar; al volver a tres cartas, la franja es la de siempre.
4. **Administrador: pantalla, lista y JSON.** Añadir `'adminTiradas'` a `pantallaActiva`, el botón «⚙ Tiradas» en la pantalla de tiradas (excluido de los gestos, como «← Mazo»), la pantalla del administrador con la lista (nombre, número de posiciones, DEFAULT), la selección de fila, el JSON de la definición en solo lectura y «← Tiradas». La fila inicial es la default. Prueba manual: el botón abre el administrador con fundido; se ven las dos tiradas; al seleccionar cada una cambia el JSON; «← Tiradas» vuelve; los botones no disparan gestos de la pantalla de tiradas.
5. **Aplicar la tirada por default.** Botón «Usar como default» (deshabilitado en la default): actualiza `tiradaDefaultId`, llama a `cambiarTirada(id)` (mazo a 78, tirada vacía, `bocaArriba` al dorso, puntero al centro, barajado y toques pendientes cancelados) y deja el administrador abierto con el distintivo actualizado. La vista se ajustará al volver a tiradas. Prueba manual: aplicar la cruz celta desde el administrador; al volver, el mazo tiene 78 cartas, la tirada está vacía y la posición activa es CORAZON; aplicar de nuevo la de tres cartas deja PRESENTE activa.
6. **Ajuste de la vista y límites.** Al aplicar una tirada y al entrar por primera vez con una tirada que no es la de tres cartas, ajustar `zoom` al mínimo que encaja la tirada completa y centrar `desplazamiento`; la de tres cartas conserva la primera entrada al 100% de SPEC 06. Recalcular los límites con rotación y etiquetas para que el pan no corte la cruz. Prueba manual: aplicar la cruz celta, volver a tiradas y verla entera; alejar/acercar y arrastrar hasta los bordes; salir y volver: la vista se recuerda.
7. **Persistencia de la default.** Leer la clave `tarot:tirada-default:v1` al arrancar, validar el `id` contra `TIRADAS` y usar `tres-cartas` si falta, es inválido o `localStorage` falla; escribir solo al aplicar. Prueba manual: aplicar la cruz celta, recargar y abrir con la cruz celta; corromper la clave y recargar: vuelve a tres cartas; con `localStorage` bloqueado, la app funciona y la elección dura la sesión.
8. **README.** Añadir a «Pantalla de la tirada» el botón «⚙ Tiradas» y la selección de la tirada por default; añadir a «Administrador» las dos tiradas iniciales y el reinicio al cambiar. Prueba manual: releer y comprobar que describe lo implementado.

## Criterios de aceptación

- [ ] Sin valor guardado, la app abre con la tirada de tres cartas y sus tres posiciones, etiquetas y comportamiento no cambian.
- [ ] El botón «⚙ Tiradas» está visible en la pantalla de tiradas y abre el administrador con fundido; «← Tiradas» vuelve a la pantalla de tiradas.
- [ ] El administrador lista TRES CARTAS (3 posiciones) y CRUZ CELTA (10 posiciones), con el distintivo DEFAULT en la tirada por default.
- [ ] Al seleccionar una fila se muestra su JSON de definición en solo lectura, con `id`, `nombre`, `ubicacion` y cada posición con `nombre`, `ubicacion` y `rotacion`; el JSON no incluye cartas colocadas.
- [ ] «Usar como default» aplica la tirada seleccionada al instante, guarda la elección y queda deshabilitado cuando la seleccionada ya es la default.
- [ ] Tras aplicar la cruz celta, el mazo vuelve a 78 cartas, todas las posiciones están vacías y la posición activa es CORAZON; tras aplicar TRES CARTAS, la activa es PRESENTE.
- [ ] La cruz celta muestra las 10 posiciones en la disposición clásica: CORAZON al centro, CRUZ girada 90° encima (también su hueco vacío), BASE abajo, PASADO a la izquierda, CORONA arriba, FUTURO a la derecha y CONSULTANTE, AMBIENTE, DESEO y RESULTADO en columna a la derecha, de abajo arriba.
- [ ] La etiqueta de CRUZ no se solapa con la de CORAZON y se lee al acercar el zoom.
- [ ] El doble toque funciona en ambas tiradas: coloca en posiciones vacías y voltea las ocupadas, incluida CRUZ girada, con el volteo 3D animado de SPEC 07.
- [ ] El gesto arriba coloca en la posición activa en el orden de la definición; con la cruz celta la zona de coordenadas muestra las 10 entradas.
- [ ] La franja del mazo refleja la tirada activa: la de tres cartas conserva sus etiquetas; la cruz celta se escala para caber con números y sin desbordar.
- [ ] Al aplicar una tirada, la vista de tiradas queda ajustada a la tirada completa y centrada; la primera entrada con la cruz celta como default también la muestra entera.
- [ ] El zoom mínimo, el máximo de 3× y el clamp del pan siguen funcionando con la cruz celta: se ve entera y se puede llevar cualquier parte a la vista.
- [ ] La tirada default sobrevive a una recarga; un `id` desconocido o corrupto vuelve a TRES CARTAS sin errores; con `localStorage` no disponible la app sigue funcionando con la elección en memoria.
- [ ] El administrador se puede usar en móvil: la lista y el JSON se apilan, la pantalla y el JSON tienen scroll y los botones responden.
- [ ] El botón «⚙ Tiradas» y el «← Mazo» no disparan pan ni doble toque de la pantalla de tiradas.
- [ ] Navegar entre mazo, tiradas y administrador no altera el mazo ni la tirada, salvo al aplicar una default.
- [ ] El README describe el botón del administrador, la tirada por default y las dos tiradas iniciales.
- [ ] No hay errores en la consola del navegador.
- [ ] Identificadores, comentarios y UI en español.

## Decisiones

- **Sí:** el administrador se limita a listar las tiradas, mostrar su JSON en solo lectura y elegir la default (decisión del usuario). **No:** crear, copiar, editar o borrar tiradas en este spec: el editor JSON es un spec propio.
- **Sí:** la elección de la default se aplica al instante como tirada activa y se guarda en `localStorage` (decisión del usuario). **No:** aplicar solo al recargar.
- **Sí:** `localStorage` con la clave versionada `tarot:tirada-default:v1` y solo el `id` (decisión del usuario). Es la primera persistencia de la app; la clave versionada deja migrar el formato. **No:** guardar el JSON completo de la definición ni IndexedDB: las definiciones viven en el código.
- **Sí:** al cambiar de tirada se reinician el mazo (78 cartas) y la tirada (posiciones vacías) (decisión del usuario). Evita cartas perdidas y estados por tirada. **No:** conservar cartas por tirada, reponer solo el mazo ni pedir confirmación.
- **Sí:** dos tiradas iniciales, `tres-cartas` y `cruz-celta` (decisión del usuario). La primera conserva sus posiciones y pasa a llamarse TRES CARTAS; su `id` es `tres-cartas`.
- **Sí:** la cruz celta es la clásica de 10 posiciones con la 2 (CRUZ) girada 90° sobre la 1 (CORAZON) (decisión del usuario). Los nombres son los que dio el usuario, en mayúsculas y sin tildes: CORAZON, CRUZ, BASE, PASADO, CORONA, FUTURO, CONSULTANTE, AMBIENTE, DESEO, RESULTADO.
- **Sí:** `rotacion` forma parte de la definición JSON de cada posición (0 o 90), y el giro se aplica al hueco vacío y a la carta colocada, no a la etiqueta ni al número. La etiqueta de una posición girada va encima del contorno acostado: es la forma de que CRUZ no comparta línea con CORAZON.
- **Sí:** cuando CORAZON y CRUZ se solapan, el doble toque sigue la caja visible superior: el centro y la banda horizontal de CRUZ son de CRUZ; los extremos descubiertos y la etiqueta de CORAZON son de CORAZON. Así se pueden colocar y voltear ambas cartas.
- **Sí:** el administrador es una pantalla completa (`'adminTiradas'`), no un modal ni una ventana flotante (decisión del usuario): coherente con las pantallas existentes y sin introducir el sistema de ventanas.
- **Sí:** el botón «⚙ Tiradas» vive en la pantalla de tiradas, arriba a la derecha, espejo del «← Mazo» (decisión del usuario). **No:** usar la esquina inferior derecha del README: las acciones de esquina siguen en spec futuro.
- **Sí:** la franja superior se adapta: tres cartas mantiene el aspecto actual; más de tres se escala a un recuadro fijo con números y sin etiquetas (decisión del usuario). Con 10 etiquetas la franja dejaría de ser legible; el nombre de cada posición queda en el JSON del administrador.
- **Sí:** al aplicar una tirada la vista se ajusta a la tirada completa y se centra (decisión del usuario). La primera entrada con la cruz celta como default también se ajusta, porque a zoom 1 no cabe; la de tres cartas conserva la primera entrada al 100% de SPEC 06.
- **Sí:** el JSON del administrador es la definición, no la tirada activa, y es solo lectura: muestra la estructura que se puede reutilizar y no mezcla el estado de las cartas colocadas.
- **Sí:** el administrador queda abierto tras aplicar la default; la vista se ajusta al volver a tiradas. Con el administrador abierto la pantalla de tiradas está oculta y no se puede medir, así que el ajuste se difiere a la entrada.
- **Sí:** actualizar el README (precedente de SPEC 05 y SPEC 07: el README es la especificación del producto).
- **Sí:** archivo `08-administrador-tiradas` (slug derivado del objetivo): numeración secuencial y slug en español como los existentes.
- **No:** administrador de mazos, temas, ventanas flotantes, otras acciones de esquina, información contextual, puntero en la pantalla de tiradas, persistencia de mazo/tirada/vista, estados por tirada, confirmación/deshacer/reset y cualquier cambio en `specs/.spec-config.yml`: specs propios si llegan.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `localStorage` no disponible (modo privado, permisos) | Lectura y escritura envueltas en `try/catch`; si falla, la elección dura la sesión y la app sigue funcionando. |
| El `id` guardado deja de existir tras un cambio futuro | Validar contra `TIRADAS` y volver a `tres-cartas`; la clave lleva `:v1` para poder migrar. |
| La rotación de CRUZ y su etiqueta encima rompen los límites del zoom/pan y la cruz queda cortada | Calcular `contenidoTirada` con la rotación y la etiqueta arriba/abajo; probar el ajuste y los bordes del pan en móvil. |
| La franja compacta de 10 posiciones queda ilegible o desborda en pantallas estrechas | Recuadro fijo de 80vw por 18dvh, números sin etiquetas; probar a 320 px de ancho. |
| La línea de estado de 10 posiciones ocupa varias líneas en la zona inferior | Aceptar el salto de línea; la zona queda oculta en la pantalla de tiradas, que es donde se juega la cruz. |
| La rotación de la carta y el volteo 3D se pisan y muestran la cara equivocada | Rotación en un contenedor exterior y volteo 3D en el interior; probar CRUZ con dorso y con cara. |
| El ajuste de la vista no se puede medir con el administrador abierto | Bandera `ajustarVista` y cálculo en la entrada a `'tiradas'`, cuando el lienzo ya tiene caja. |
| El nuevo botón «⚙ Tiradas» roba el pan o el doble toque de la vista | Excluir los botones de los punteros de la pantalla de tiradas, como ya se hace con «← Mazo». |

## Qué **no** está en este spec

- Crear, copiar, editar o borrar tiradas; editar el JSON desde la interfaz; importar o exportar JSON.
- Administrador de mazos, temas, ventanas flotantes y las otras acciones de esquina del README.
- Persistir el mazo, las cartas colocadas, el zoom o el scroll.
- Conservar el estado de cada tirada por separado, confirmar el cambio, deshacer o resetear manualmente.
- Información contextual de la tirada o de las cartas, y puntero en la pantalla de tiradas.
- Cualquier cambio en `specs/.spec-config.yml`.

Cada uno de esos puntos, si llega, va en su propio spec.

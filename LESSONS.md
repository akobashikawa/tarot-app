# LESSONS.md — Lecciones del proyecto

> Notas para ti sobre las ideas, estrategias y lecciones de cada avance.
> Cada lección corresponde a una spec y explica **qué se quiso lograr**, **cómo
> se resolvió** y **qué puedes aprender de ello**. Al final hay lecciones
> transversales y el horizonte pendiente.
>
> El proyecto se construye por specs: una rama `spec-NN-slug`, pasos pequeños,
> revisión del diff y verificación manual. Las specs viven en `specs/`.
>
> Estado actual: el código implementa las lecciones 01–05, 07 y 09–14. Las
> lecciones 06 y 08 también están en el código, aunque su spec aún figura como
> «Aprobado».

## Mapa de avance

| Lección | Spec | Capacidad conseguida |
| --- | --- | --- |
| 01 | `01-carta-y-puntero` | Carta 8:13 centrada y puntero que vuelve a su sitio. |
| 02 | `02-mazo` | Mazo circular: pasar, retroceder y ver la siguiente. |
| 03 | `03-tirada` | Tirada como datos; primera carta a la primera posición vacía. |
| 04 | `04-gestos` | Gestos cardinales/esquina con umbral, vista previa e iluminación. |
| 05 | `05-barajar` | Barajado por pulsación larga de 2 s. |
| 06 | `06-pantalla-tiradas` | Pantalla completa de la tirada con zoom y pan. |
| 07 | `07-pantalla-tiradas-gestos` | Toque para seleccionar, doble toque para colocar/voltear. |
| 08 | `08-administrador-tiradas` | Administrador de tiradas y default en memoria. |
| 09 | `09-soporte-mazos-imagenes` | Imágenes de cartas/dorso con respaldo de texto. |
| 10 | `10-refactor-identificadores-ingles` | Código en inglés, contenido en español. |
| 11 | `11-organizacion-recursos-mazos` | Cada mazo en su carpeta `public/decks/[id]/`. |
| 12 | `12-carga-generica-de-mazos` | Mazos como dato, contrato y respaldo embebido. |
| 13 | `13-carga-generica-de-tiradas` | Tiradas como dato, con el mismo patrón. |
| 14 | `14-gestos-navegacion-mazo` | Arrastre directo de la carta, modo caras/dorsos y dobles toques. |

## Cómo leer el avance

1. **La spec es el contrato.** Su estado dice dónde está: Borrador (se está
   pensando), Aprobado (listo para implementar) e Implementado (cerrado).
2. **La rama es la unidad de trabajo.** Cada spec tiene su rama; los commits
   cuentan la historia paso a paso (`feat:`, `fix:`, `docs:`).
3. **La verificación es manual.** No hay tests automáticos: se abre la app y
   se recorren los criterios de aceptación. Por eso cada lección incluye una
   forma de probarla.
4. **El README es el horizonte de producto.** Describe ventanas flotantes,
   onboarding y administración general que todavía no están implementados.
   Las specs son los pasos reales hacia ese horizonte.

---

## Lección 01 — Una carta, un puntero

**La idea.** Empezar por la interacción mínima: una carta y un objeto que se
arrastra. Antes de mazos y tiradas, había que resolver la geometría y el
retorno.

**Cómo se resolvió.** La carta mantiene la proporción 8:13 y se escala para
caber en la pantalla. El puntero es un círculo de 48 px, arrastrable, que
vuelve al centro con una transición tipo resorte al soltarlo. Una franja
inferior muestra sus coordenadas en tiempo real.

**La lección.** Un prototipo útil empieza por el gesto que lo explica todo.
Además, una restricción de diseño clara —8:13— evita decidir tamaños en cada
pantalla: todo se deriva de ella.

**Para probarlo.** Abre `public/index.html` y arrastra el círculo: la carta no
se mueve, el puntero sí, y al soltar regresa al centro. La franja inferior
muestra `(x, y)`.

## Lección 02 — El mazo como cola circular

**La idea.** Un mazo no es una lista que se agota: es un ciclo. Pasar una
carta no la elimina, la manda al fondo.

**Cómo se resolvió.** La cima es `deck[0]` y debajo se asoma `deck[1]`. La
pila visual muestra ambas. Avanzar hace `push(shift())`; retroceder hace
`unshift(pop())`. Así el mazo siempre tiene la misma cantidad de cartas y
nunca se queda sin siguiente.

**La lección.** Modelar el dominio con la operación más simple posible
(desplazar el array) evita estados imposibles y animaciones especiales. La
vista solo refleja el orden del array.

**Para probarlo.** Desliza a la izquierda: la carta pasa al fondo y asoma la
siguiente. Desliza a la derecha: vuelve la anterior. Repite varias veces y
observa que el ciclo no se rompe.

## Lección 03 — La tirada como dato

**La idea.** Una tirada no es una pantalla hardcodeada: es una lista de
posiciones con nombre, ubicación y rotación.

**Cómo se resolvió.** Cada posición tiene `location` en **anchos de hueco**
(no píxeles), de modo que la tirada se adapta a cualquier tamaño. La posición
activa es la primera sin carta. La franja superior muestra una miniatura de la
tirada y el estado `[1: —, 2: —, …]`.

**La lección.** Expresar las coordenadas en unidades del propio contenido
—anchos de carta— hace que todo el diseño sea responsive sin media queries.
La tirada se vuelve portable y se puede describir en JSON.

**Para probarlo.** Arrastra la carta hacia arriba: se coloca en la primera
posición libre y desaparece del mazo. La franja superior y la zona inferior se
actualizan.

## Lección 04 — Gestos: intención y vista previa

**La idea.** Un gesto no debe ejecutarse a ciegas. Antes de soltar, la persona
necesita saber qué va a pasar.

**Cómo se resolvió.** Se normalizan los desplazamientos contra un umbral del
25 % del ancho/alto de la carta. Si el movimiento es predominantemente
diagonal, es gesto de esquina; si no, cardinal por el eje dominante. La carta
acompaña solo por ese eje, el borde o la esquina se iluminan al pasar el
umbral, y al soltar se completa la acción. La esquina superior izquierda abre
la pantalla de tiradas.

**La lección.** Separar **intención** (dirección), **progreso** (umbral) y
**confirmación** (soltar) produce gestos que se sienten predecibles. La vista
previa es parte de la mecánica, no un adorno.

**Para probarlo.** Arrastra despacio en horizontal: se enciende el
semicírculo del lado y la carta sigue el dedo. Cambia a diagonal: la carta se
neutraliza y se enciende un cuadrante. Suelta antes del umbral: no pasa nada.

## Lección 05 — El tiempo como gesto: barajar

**La idea.** Algunas acciones no caben en una dirección. Barajar necesitaba
una dimensión temporal: mantener pulsado.

**Cómo se resolvió.** Al pulsar el puntero aparece un círculo que crece
durante 2 segundos. Si se mueve antes, el conteo se cancela. Al completarse,
el círculo titila («armado»). Si entonces se mueve, la cima empieza a rotar
en vivo cada 100 ms; al soltar se aplica un Fisher-Yates real. Si se suelta
sin moverse, no pasa nada.

**La lección.** Un gesto puede tener fases: **armar** (intención sostenida) y
**ejecutar** (movimiento). Separarlas evita barajados accidentales y da una
sensación de control. También enseña a cancelar limpiamente: temporizadores,
intervalos y estado visual deben apagarse juntos.

**Para probarlo.** Mantén pulsado el puntero 2 s sin moverte: el círculo se
completa y titila. Muévelo: las cartas empiezan a rotar. Suelta: el mazo queda
barajado. Si sueltas antes de los 2 s, no ocurre nada.

## Lección 06 — La tirada como mapa

**La idea.** Una tirada grande no cabe en una pantalla. En vez de encogerla
hasta hacerla ilegible, se trata como un mapa: se puede hacer zoom y
desplazarse.

**Cómo se resolvió.** La pantalla de tiradas mide el contenido real del DOM
(huecos, cartas giradas y etiquetas) y calcula el zoom mínimo que lo encaja.
El desplazamiento queda limitado para no perder el contenido. La rueda acerca
hacia el cursor; el pellizco acerca hacia el punto medio; un dedo desplaza.
Al entrar se ajusta la vista; al salir se conserva.

**La lección.** «Que quepa» y «que se lea» son objetivos distintos. Un mapa
con límites claros es mejor que una miniatura. Medir el DOM real —en vez de
suponer medidas— permite que cualquier tirada, presente o futura, funcione.

**Para probarlo.** Abre la pantalla de tiradas desde la esquina superior
izquierda o con doble toque en la franja. Usa la rueda o pellizca; arrastra
para desplazarte. Intenta salir de los límites: la vista no se pierde.

## Lección 07 — Toques sobre el mapa

**La idea.** En la pantalla de la tirada, el toque simple y el doble toque
debían hacer cosas distintas sin depender del zoom ni del elemento exacto.

**Cómo se resolvió.** Un detector propio de toques por puntero, con
tolerancia de ~10 px y ventana de ~300 ms, igual en ratón y táctil. Un toque
simple trae la posición al frente; un doble toque sobre un hueco vacío coloca
la cima, y sobre una carta la voltea. Cuando dos posiciones se solapan —como
`CORAZON` y `CRUZ` en la cruz celta—, gana la última del DOM, y la posición
seleccionada sube con `z-index`.

**La lección.** El doble toque no es un evento del navegador: es una decisión
de producto que hay que medir y resolver por coordenadas. También conviene
tener una regla explícita para el solapamiento; en este caso, el orden de
pintado es la regla.

**Para probarlo.** Un toque en una posición la resalta; otro toque la
devuelve. Doble toque en un hueco vacío coloca una carta; doble toque en una
carta la voltea. Prueba el centro de la cruz celta: responde a `CRUZ`.

## Lección 08 — Administrar sin editar (todavía)

**La idea.** Antes de permitir crear y editar tiradas, hacía falta poder
**ver** las definiciones y elegir cuál es la default, sin tocar el juego en
curso por accidente.

**Cómo se resolvió.** Un administrador que lista `availableSpreads`, muestra
el JSON de la definición seleccionada —no de la tirada en juego— y permite
aplicarla como default. La default se marca con un distintivo y el botón se
deshabilita si ya lo es. Aplicar reinicia mazo y tirada.

**La lección.** Separar **definición** y **partida** es clave: el JSON que se
inspecciona no contiene cartas colocadas. El administrador es un lector, no
un editor, y eso reduce el riesgo. La persistencia queda pendiente: hoy la
elección vive solo en memoria.

**Para probarlo.** En la pantalla de tiradas pulsa «⚙ Tiradas». Selecciona
una fila, revisa su JSON y pulsa «Usar como default». Vuelve a la tirada: se
reinició con la nueva definición. Recarga la página: vuelve a `celtic-cross`.

## Lección 09 — Caras y dorsos con respaldo

**La idea.** El mazo podía tener arte o no. La app no debía romperse ni
mostrar caras vacías si faltaba una imagen.

**Cómo se resolvió.** El dorso es opcional (`backImage`) y cada carta puede
declarar `image`. La ruta se compone por convención. La cara siempre lleva el
bloque `symbol` + `name`; la imagen se dibuja encima y, si falla, `@error` la
oculta y queda el texto. Sin imagen, también queda el texto y el degradado.

**La lección.** Todo recurso externo necesita un **fallback legible**. La
interfaz no debe depender de que un archivo exista. El texto no es un
«extra»: es la cara mínima de la carta.

**Para probarlo.** Con el mazo RWS por HTTP, las caras muestran las imágenes.
Renombra temporalmente un PNG: la imagen desaparece y aparece el nombre.
Abre por `file://`: se usa la baraja francesa con símbolos y nombres.

## Lección 10 — Dos idiomas, una regla

**La idea.** El código mezclaba identificadores en español e inglés. Eso
obligaba a traducir mentalmente en cada cambio.

**Cómo se resolvió.** Se renombraron variables, funciones, propiedades,
clases CSS, atributos y valores internos al inglés. Se mantuvieron en español
los comentarios, los textos de interfaz, los nombres de cartas y posiciones y
los datos visibles.

**La lección.** Una frontera clara —**código en inglés, contenido en
español**— reduce la fricción y evita traducir datos del producto. Los datos
visibles son parte del contenido, no del vocabulario técnico.

**Para probarlo.** Abre el código: verás `cardRef`, `isDragging`,
`deckFaceUp`. Abre la interfaz: sigue diciendo «TRES CARTAS», «← Mazo» y
«Usar como default».

## Lección 11 — Cada mazo en su carpeta

**La idea.** Un mazo no es solo un JSON: también son sus imágenes y su dorso.
Había que empaquetarlo de forma que se pudiera copiar, mover o añadir sin
tocar código.

**Cómo se resolvió.** Cada mazo vive en `public/decks/[id]/`, con su
`deck.json` y su carpeta `img/`. El JSON declara nombres de archivo simples;
el código compone la ruta. El mazo incrustado es la excepción: vive dentro de
`index.html` para funcionar sin red.

**La lección.** Una convención de carpetas es una API. Si el mazo se describe
a sí mismo y sus recursos están juntos, el mazo es portable. Validar los
nombres de archivo también cierra la puerta a rutas arbitrarias.

**Para probarlo.** Inspecciona `public/decks/rws/`: `deck.json` y `img/`
conviven. Cambia `?deck=` por otro id existente y observa que la app no
necesita código nuevo.

## Lección 12 — Mazos como dato

**La idea.** El código no debía saber qué es un palo, un rango o un tarot.
Solo debía conocer la **forma** de un mazo.

**Cómo se resolvió.** Un contrato (`id`, `name`, `cards`; opcionales
`description`, `backImage`, `image`, `symbol`) y un único camino de carga:
`validateDeck` → `parseDeck` → `registerDeck` → `loadDeck`. La baraja
francesa de 52 cartas pasó a ser un bloque JSON incrustado, parseado con las
mismas funciones. Por HTTP se carga `rws`; si falla, se mantiene el respaldo.
`?deck=<id>` permite probar cualquier mazo sin cambios de código.

**La lección.** **Dato, no código.** Un contrato + un cargador genérico
eliminan las fábricas y constantes específicas. Validar antes de usar y
degradar con aviso —sin romper la app— es más valioso que fallar rápido en
producción. Un respaldo embebido garantiza que la app siempre arranque.

**Para probarlo.** Abre por HTTP: se carga RWS. Añade `?deck=french`: aparece
la baraja francesa. Prueba `?deck=unknown`: avisa en consola y conserva el
mazo anterior. Renombra `deck.json`: la app sigue con el respaldo.

## Lección 13 — Tiradas como dato

**La idea.** Si los mazos son datos, las tiradas también deberían serlo. El
mismo patrón debía resolver ambos dominios.

**Cómo se resolvió.** Contrato de tirada (`id`, `name`, `location`,
`positions[]`) y de posición (`name`, `location`, `rotation`), con
`validateSpread`/`parseSpread`/`registerSpread`/`loadSpread`. `three-cards` y
`celtic-cross` pasaron a `public/spreads/[id].json` y quedaron también como
respaldo embebido. `?spread=<id>` carga cualquier tirada.

**La lección.** La simetría entre dos dominios reduce el coste de aprender y
mantener el código. Una vez resuelto «mazos como dato», «tiradas como dato»
fue aplicar la misma estrategia, no inventar otra. La consistencia es una
forma de velocidad.

**Para probarlo.** Abre con `?spread=three-cards`: cambia la tirada. Prueba
`?spread=unknown`: conserva la anterior. En el administrador, ambas
definiciones aparecen con su JSON.

## Lección 14 — Manipulación directa

**La idea.** Todo gesto pasaba por el puntero, un círculo pequeño en el
centro. Había que reducir la precisión necesaria: arrastrar la carta
directamente, voltearla con doble toque y reservar el gesto abajo para un
modo de lectura.

**Cómo se resolvió.** La cima y el puntero comparten las mismas opciones de
arrastre. `dragSource` decide si el puntero se mueve visualmente o se queda
quieto. El gesto abajo alterna `deckFaceUp` (dorsos/caras) y la cima se
voltea progresivamente hacia el destino. El doble toque en la cima la voltea;
el doble toque en la franja abre la tirada. `outgoingFaceUp` conserva la
orientación de la carta que sale.

**La lección.** **Manipulación directa:** cuanto más cerca está el gesto del
objeto, menos precisión hace falta. También: una misma capacidad puede tener
varias entradas (puntero y carta) sin duplicar la lógica. Y los estados deben
ser ortogonales: `faceUp` (la cima) y `deckFaceUp` (el mazo) son cosas
distintas, y mezclarlas rompe la animación.

**Para probarlo.** Arrastra la carta directamente a izquierda, derecha o
arriba: funciona igual que con el puntero, pero el puntero no se mueve.
Arrastra hacia abajo (puntero o carta): el mazo cambia entre dorsos y caras.
Doble toque en la carta: la voltea. Doble toque en la franja: abre la tirada.

---

## Lecciones transversales

### 1. Dato, no código
Mazos y tiradas se describen con contratos y JSON. La app es un consumidor
genérico. Añadir contenido no debería requerir tocar la lógica.

### 2. Un solo camino de carga y validación
`parse*` es el embudo. Validar en un único punto evita que un dato roto se
cuele por una segunda vía. Si hay que cambiar el contrato, se cambia una vez.

### 3. Degradar sin romper
Un mazo inválido, un archivo ausente o un `fetch` fallido no dejan la app
inservible: avisan y conservan lo anterior. El respaldo embebido es la red de
seguridad.

### 4. Medir el DOM, no suponer
Zoom, límites, umbrales y franja compacta se calculan de medidas reales.
Las suposiciones se rompen en móvil, en zoom o con tiradas nuevas.

### 5. El gesto es un estado, no un evento
Dirección, fuerza, origen, armado, barajado y salida son estados derivados.
Pensar en estados hace predecibles la vista previa, la cancelación y la
limpieza.

### 6. Copiar antes de mutar
La definición del mazo y de la tirada es sagrada. El juego trabaja con
copias. Esa disciplina evita bugs difíciles de reproducir.

### 7. La especificación es el contrato
Cada spec fija alcance, criterios y decisiones. Implementar lo acordado —y
anotar lo que queda fuera— mantiene el proyecto comprensible y evita el
crecimiento desordenado.

### 8. La verificación manual también diseña
Sin tests automáticos, cada criterio de aceptación se convierte en una prueba
concreta. Eso obliga a pensar en escenarios reales: ratón, táctil, `file://`,
HTTP, mazo vacío, imagen rota, tirada llena.

---

## Horizonte: lo que el README pide y aún no está

- **Persistencia** de la tirada default y de las preferencias.
- **Administrador general**: mazos, tema, sonido, animaciones, pantallas
  iniciales.
- **Ventanas flotantes** movibles, redimensionables y ampliables, con
  intercambio entre principal y secundaria.
- **Onboarding** y estados del puntero: iluminación, ondas y guía tras un
  tiempo sin actividad.
- **Acciones de las otras esquinas**: información contextual, escape/volver y
  administración.
- **Información contextual** de la carta o del mazo según se vea cara o dorso.
- **Alinear el README con lo implementado** y cerrar el estado de las specs
  06 y 08.

Cada uno de esos puntos, si llega, merece su propia spec y su propia lección.

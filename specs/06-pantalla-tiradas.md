# SPEC 06 — La pantalla de tiradas

> **Estado:** Aprobado
> **Depende de:** SPEC 03, SPEC 04
> **Fecha:** 2026-09-26
> **Objetivo:** Añadir la pantalla de tiradas —a la que se llega con el gesto de esquina superior izquierda desde la pantalla del mazo— que muestra la tirada activa, sus posiciones y las cartas colocadas con su orientación, con zoom y scroll estilo mapa y un botón que vuelve a la pantalla del mazo.

> **Nota (SPEC 26):** la esquina superior izquierda sigue abriendo tiradas;
> la inferior izquierda gira el mazo, la superior derecha restablece y la
> inferior derecha sigue siendo el administrador.

## Por qué existe este spec

La pantalla completa de la tirada fue diferida como «pantalla completa de la tirada (zoom, scroll)» en SPEC 03 y SPEC 04. Es la primera vez que existen dos pantallas: introduce el estado de pantalla activa y la primera acción de esquina del modelo de dirección de SPEC 04 (superior izquierda = pantalla anterior, según el README). El puntero del README en esta pantalla (arriba al centro, gesto de esquina para volver) se difiere a un spec propio: aquí se vuelve solo con un botón, para mantener el alcance contenido.

## Alcance

**In:**

- Estado de pantalla activa: `'mazo' | 'tiradas'`; la del mazo es la inicial y sigue siendo la principal (puntero, franja de la tirada y zona de coordenadas intactas).
- Gesto de esquina superior izquierda (pantalla del mazo): al soltar con el cuadrante encendido (dirección hacia esquina con el desplazamiento mayor pasado el umbral, según SPEC 04), se pasa a la pantalla de tiradas; el puntero regresa al centro como siempre y la cima queda neutra (sin gesto de carta). Las otras tres esquinas siguen sin acción (solo iluminación).
- Pantalla de tiradas: la tirada activa de SPEC 03 completa y centrada; las 3 posiciones en fila con su etiqueta (PRESENTE, PASADO, FUTURO) y su número de orden tenue de fondo en el hueco vacío; cada carta colocada cubre su hueco con la orientación con la que se colocó (dorso, o cara con su nombre); cartas 8:13 a tamaño real (como la cima del mazo).
- Botón «← Mazo», fijo en la esquina superior izquierda de la pantalla de tiradas (espejo del gesto que llega): vuelve a la pantalla del mazo.
- Zoom estilo mapa: la rueda del ratón hace zoom in/out anclado al cursor (~10% por tick); el pellizco de dos dedos hace zoom anclado al punto medio; el alejamiento se limita al zoom que encaja la tirada completa en la vista (toda la tirada a la vista, centrada) y el acercamiento a 3×.
- Scroll estilo mapa: el arrastre con un puntero (ratón o dedo) desplaza la vista (pan), limitado para que la tirada no salga de la pantalla; si el contenido cabe, la vista no se desplaza.
- La vista recuerda zoom y scroll mientras viva la app; la primera entrada muestra la tirada centrada al 100% (zoom 1).
- Fundido breve (~200 ms) entre las dos pantallas al cambiar la activa.

**Fuera de alcance (para specs futuros):**

- Puntero en la pantalla de tiradas (arriba al centro) y su gesto de esquina superior izquierda para volver (README): aquí solo el botón.
- Iconos accionables de esquina con vista previa (las esquinas siguen siendo solo iluminación) y las otras tres acciones de esquina (administración, información contextual, escape/volver).
- Sistema de ventanas flotantes del README (principal/secundaria intercambiables, mover, redimensionar, minimizar).
- Información contextual de la tirada (README).
- Interacción con las cartas colocadas (voltear con tap, recolocar, retirar) y edición de la tirada.
- Reset de la tirada, administrador, subconjuntos de mazo.
- Persistencia entre sesiones (ni zoom/scroll ni mazo/tirada se guardan).
- Cualquier cambio en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Pantalla activa: cuál de las dos pantallas se muestra
const pantallaActiva = ref('mazo'); // 'mazo' | 'tiradas'

// Vista de la pantalla de tiradas (recuerda mientras viva la app;
// primera entrada: zoom 1 y tirada centrada)
const zoom = ref(1); // escala: mínima, la que encaja la tirada completa; máxima, 3
const desplazamiento = ref({ x: 0, y: 0 }); // scroll/pan en px de la vista

// La tirada, sus posiciones y las cartas colocadas con su orientación
// son el modelo existente de SPEC 03 (tirada, posicionActiva): sin cambios.
```

Convenciones:

- Navegación por esquina: en el `end` del drag, si `direccion` es esquina `superior-izquierda` con el desplazamiento mayor pasado el umbral → `pantallaActiva = 'tiradas'`; el resto del `end` (regreso del puntero a (0, 0)) no cambia.
- El zoom se ancla al punto de interés: cursor de la rueda, punto medio del pellizco; la escala se limita entre el zoom mínimo —el que encaja la tirada completa en la vista, medido de los límites del contenido— y 3.
- El pan se limita (clamp) a los límites del contenido ampliado: la tirada nunca sale de la vista; si el contenido cabe, `desplazamiento` queda fijado al centrado.
- Los punteros de la vista (pellizco y arrastre) se atienden en la pantalla entera, no en el lienzo: el `transform` del lienzo escala también su geometría de hit-test y al alejar su caja visual se encoge (el tapete quedaría fuera); el botón de volver queda fuera de los gestos.
- `touch-action: none` en la vista de tiradas: pellizco, pan y rueda se gestionan manualmente y el navegador no debe interceptarlos.

## Plan de implementación

1. **Pantalla de tiradas estática con botón.** Añadir `pantallaActiva` ('mazo' inicial) y la nueva vista (visible con `pantallaActiva === 'tiradas'`) con las 3 posiciones de `tirada` en fila (etiqueta y número de orden tenue, carta colocada con su orientación cubriendo el hueco) y el botón «← Mazo» fijo arriba a la izquierda. Prueba manual: en consola `vm.pantallaActiva = 'tiradas'` y ver la tirada con sus posiciones y cartas como se colocaron; el botón vuelve al mazo.
2. **Navegación por esquina y fundido.** En el `end`, rama de dirección esquina `superior-izquierda` pasado el umbral: `pantallaActiva = 'tiradas'` (el puntero regresa al centro como siempre); fundido de ~200 ms entre pantallas al cambiar `pantallaActiva`. Prueba manual: arrastrar el puntero a la esquina superior izquierda cambia de pantalla al soltar; las otras tres esquinas siguen sin acción; los cuatro gestos de carta y el barajado siguen igual.
3. **Zoom.** Rueda del ratón (anclada al cursor, ~10% por tick) y pellizco de dos dedos (anclado al punto medio) escalan la vista desde el zoom que encaja la tirada completa hasta 3×. Prueba manual: acercar y alejar con rueda y con dos dedos; la escala nunca baja del zoom que encaja la tirada completa ni sube de 3×.
4. **Scroll (pan) con límites.** El arrastre de un puntero desplaza la vista, con clamp para que la tirada no salga de la pantalla; primera entrada centrada al 100%; el estado de vista vive mientras la app. Prueba manual: pan con zoom in; al alejar al máximo (la tirada completa a la vista) el arrastre no desplaza; salir al mazo, colocar otra carta y volver: la vista se recuerda y el hueco nuevo muestra su carta.

## Criterios de aceptación

- [x] Arrastrar el puntero hacia la esquina superior izquierda pasado el umbral ilumina su cuadrante (SPEC 04) y al soltar se pasa a la pantalla de tiradas; el puntero regresa al centro.
- [x] Al soltar hacia cualquiera de las otras tres esquinas no ocurre nada de carta ni de pantalla (solo la iluminación de SPEC 04).
- [x] La pantalla de tiradas muestra las 3 posiciones en fila con sus etiquetas PRESENTE, PASADO y FUTURO, y el número de orden tenue de fondo en cada hueco vacío.
- [x] Cada carta colocada se muestra en su posición con la orientación con la que se colocó: dorso, o cara con su nombre.
- [x] El botón «← Mazo», fijo arriba a la izquierda de la pantalla de tiradas, vuelve a la pantalla del mazo.
- [x] La rueda del ratón hace zoom in/out anclado al cursor (~10% por tick), desde el zoom que encaja la tirada completa hasta 3×.
- [x] El pellizco de dos dedos hace zoom anclado al punto medio, desde el zoom que encaja la tirada completa hasta 3×.
- [x] Alejando al máximo, la tirada completa queda a la vista (centrada), también en pantallas estrechas.
- [x] Arrastrar en la pantalla de tiradas desplaza la vista (scroll/pan).
- [x] El desplazamiento está limitado: la tirada no se puede sacar de la pantalla; si el contenido cabe (p. ej. al zoom mínimo), el arrastre no desplaza.
- [x] Con zoom in, el desplazamiento permite llevar a la vista cualquier parte de las cartas.
- [x] La primera entrada muestra la tirada centrada al 100% (zoom 1).
- [x] Al salir y volver a entrar (misma sesión), la pantalla de tiradas recuerda su zoom y scroll.
- [x] El cambio entre pantallas es un fundido breve (~200 ms).
- [x] Navegar no altera el estado: el mazo y la tirada quedan intactos (ni se baraja, coloca, voltea ni resetea nada).
- [x] Tras navegar y volver, los cuatro gestos de carta, el barajado, la franja de la tirada y la zona de coordenadas siguen funcionando igual.
- [x] En móvil, el pellizco y el pan no hacen zoom de página ni scroll del documento (`touch-action: none` en la vista).
- [x] No hay errores en la consola del navegador.
- [x] Identificadores, comentarios y UI en español.

## Decisiones

- **Sí:** solo el botón para volver desde la pantalla de tiradas (decisión del usuario); el puntero arriba al centro con su gesto de esquina (README) va en spec propio. **No:** puntero en esta pantalla en este spec.
- **Sí:** estilo mapa: rueda = zoom (escritorio), pellizco = zoom (táctil), arrastre = scroll en ambos (decisión del usuario). **No:** rueda como scroll vertical con Ctrl+rueda para zoom, ni botones +/−.
- **Sí:** el paso a la pantalla de tiradas se dispara al soltar pasado el umbral, como los gestos cardinales (decisión del usuario); el puntero regresa al centro como siempre.
- **Sí:** los cuadrantes siguen siendo solo iluminación, sin iconos (decisión del usuario); los iconos accionables van en spec propio.
- **Sí:** fundido breve (~200 ms) entre pantallas (decisión del usuario). **No:** cambio instantáneo.
- **Sí:** las cartas colocadas se ven con la orientación con la que se colocaron (decisión del usuario): reutiliza el `bocaArriba` capturado por SPEC 03. **No:** mostrarlas siempre boca arriba ni voltearlas con un toque (spec propio si llega).
- **Sí:** acercamiento hasta 3×; alejamiento hasta el zoom que encaja la tirada completa en la vista, medido de los límites del contenido (decisión del usuario; revisada durante la implementación). **No:** un suelo fijo como el 0.5× original: en pantallas estrechas no alcanza para ver la tirada completa.
- **Sí:** las 3 posiciones siempre visibles, con etiqueta y número de orden tenue en los huecos vacíos (decisión del usuario): mismo lenguaje visual que la franja de SPEC 03.
- **Sí:** botón «← Mazo» fijo en la esquina superior izquierda, espejo del gesto que llega (decisión del usuario).
- **Sí:** la vista recuerda zoom y scroll en memoria mientras viva la app (decisión del usuario); ir a colocar otra carta no pierde la vista. **No:** reiniciarla en cada entrada ni persistirla entre sesiones.
- **Sí:** solo la esquina superior izquierda navega (desde la pantalla del mazo); las otras tres quedan sin acción, como en SPEC 04.
- **Sí:** archivo `06-pantalla-tiradas` (sembrado por el usuario): numeración secuencial y slug en español como los existentes.
- **No:** tocar el README: la sección «Pantalla de la tirada» ya describe la vista (posiciones, zoom, scroll); su subsección «Puntero» queda como visión del spec futuro del puntero.
- **No:** sistema de ventanas flotantes del README (aquí la pantalla de tiradas reemplaza a la del mazo a pantalla completa), información contextual de la tirada, interacción con cartas colocadas, administrador, persistencia: specs propios si llegan.

**Durante la implementación:**

- **Sí:** el mínimo de zoom pasa de 0.5× fijo al que encaja la tirada completa en la vista (petición del usuario durante el Paso 4: en móvil, 0.5× dejaba parte de la tirada fuera); el máximo sigue en 3×.
- **Sí:** corregidos los límites del contenido que mide el clamp: `offset*` ignoran el `translate(-50%, -50%)` que centra cada hueco, así que el left/top de maquetación del hueco es su centro visual y los límites son centro ± media caja (la versión inicial medía el contenido desplazado media carta: en móvil el eje vertical parecía caber y quedaba congelado, con la parte alta de las cartas fuera de la vista).
- **Sí:** los punteros de la vista (pellizco y arrastre) se atienden en la pantalla entera, no en el lienzo (petición del usuario durante el Paso 4): el `transform` del lienzo escala también su geometría de hit-test, así que al alejar su caja visual se encoge y el tapete —la zona fuera de la tirada a la vista— quedaba sin gesto; el botón de volver queda fuera de los gestos (conserva sus clics).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El navegador intercepta el pellizco táctil como zoom de página | `touch-action: none` en la vista de tiradas y `preventDefault` en los gestos gestionados |
| interact.js o el drag existente interfieren con el pan/zoom de la nueva vista | El puntero y su drag viven solo en la pantalla del mazo; la vista de tiradas gestiona sus propios eventos |
| Al redimensionar la ventana, el clamp del pan queda desfasado | Recalcular el clamp (y recentrar si el contenido cabe) al redimensionar |
| El `transform` del lienzo escala también su geometría de hit-test: al alejar, su caja visual se encoge y el tapete queda sin gesto | Atender los punteros en la pantalla entera, no en el lienzo; excluir el botón de volver |
| `offset*` ignora el `translate(-50%, -50%)` que centra cada hueco: límites del clamp desplazados media carta | El left/top de maquetación del hueco es su centro visual: límites = centro ± media caja |

## Qué **no** está en este spec

- Puntero en la pantalla de tiradas y su gesto de esquina para volver.
- Iconos accionables de esquina y las otras tres acciones de esquina.
- Sistema de ventanas flotantes del README.
- Información contextual de la tirada e interacción con las cartas colocadas.
- Administrador, reset de la tirada, subconjuntos de mazo.
- Persistencia entre sesiones.

Cada uno de esos puntos, si llega, va en su propio spec.

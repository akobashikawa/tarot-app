# Tarot app
Baraja de tarot virtual.

## Ventanas
- Aparece la ventana principal la cual ocupa toda el area visible.
- Encima de la ventana principal, flota una ventana secundaria pequeña, con fondo difuminado, que se puede mover, redimensionar, ampliar, o minimizar como un icono.
- Cuando una ventana secundaria se amplia, pasa a ocupar toda el area visible y la que era la ventana principal pasa a flotar encima más pequeña.
- La ventana principal es ocupada por la pantalla de la baraja activa.
- La ventana secundaria es ocupada por la pantalla de la tirada activa.

## Guía
- Cuando la baraja está intacta y la persona pasa unos segundos sin tocar nada, el puntero se ilumina, respira, y una copia tenue suya viaja en diagonal hacia la esquina de la ayuda encendiéndola al llegar, para enseñar el gesto sin texto; cualquier tecla, toque o arrastre la apaga. El globo informativo de la primera ejecución queda pendiente.

## Puntero
- El puntero es un icono que flota discretamente en una posición determinada y es el que se arrastra para hacer los gestos, volviendo a su posición al ser soltado.
- Cuando el puntero se arrastra hacia las esquinas, se visualizan iconos que permiten acceder a otras zonas de la aplicación.
	- En la esquina superior izquierda, para pasar a la pantalla de la tirada.
	- En la esquina superior derecha, para la ayuda; dentro están la configuración y el reinicio.
	- En la esquina inferior derecha, para dar la vuelta a la baraja: invierte el orden y voltea cada carta.
	- En la esquina inferior izquierda, para abrir la presentación de la baraja en cuadrícula.
	- La visualización previa del icono ayuda a asegurar la opción deseada.
- Gestos
	- En los gestos que sacan la cima (izquierda y arriba), las cartas se deslizan siguiendo el movimiento del puntero, iluminando el borde del lado hacia el que se dirigen, entonces se pueden soltarlo para completar el gesto. En el gesto derecha la cima no se mueve: la carta del fondo asoma desde detrás del canto izquierdo siguiendo al puntero y, al soltar, termina de posarse sobre la cima. En el gesto abajo, la última carta enviada a la tirada baja desde el borde superior de la pantalla siguiendo al puntero y la pila desciende para recibirla.
	- Si el puntero cambia de dirección hacia una esquina, la iluminación del borde se apaga, la carta vuelve a su posición neutral y se muestra el icono hacia el que dirige, entonces puede soltarlo para completar el gesto.
	- Si el puntero cambia de dirección hacia un borde, la carta se desliza para volver a acompañar al puntero (en los gestos derecha y abajo, la carta entrante se retrae hacia su canto), y la iluminación del borde se enciende, entonces puede soltarlo para completar el gesto.
- Cuando pasa tiempo sin acción y la lectura no ha empezado, el puntero empieza a respirar y una copia tenue suya viaja en diagonal hacia la esquina de la ayuda, que se enciende en verde al llegar; la frase se repite mientras dure la inactividad
	- No aparece si hay cartas colocadas o boca arriba, durante el barajado o las animaciones de la baraja, ni tras completar una esquina arrastrando el puntero en la misma sesión
	- Con movimiento reducido, el puntero queda con un resplandor fijo y la esquina de la ayuda encendida, sin viaje

## Pantalla de la baraja
- Se ve el diseño del dorso de la carta que está encima de la baraja activa.
	- La baraja activa por default por HTTP tiene 78 cartas, pero podría luego configurarse para que sea un subconjunto (arcanos mayores, arcanos menores, personalizados).
- La baraja en juego arranca barajada y lista para tirar. El orden de fábrica es una acción explícita: «⇅ Ordenar», en la ayuda, devuelve las cartas que quedan en la baraja a su orden original sin tocar la tirada ni pedir confirmación; «⟲ Reiniciar» vuelve a barajar.
- La baraja se manipula mediante gestos, arrastrando la carta o el puntero.
	- Si el usuario desliza la carta o el puntero a la izquierda, la cima pasa al fondo de la baraja y la siguiente ocupa la cima; cada carta conserva su orientación.
	- Si desliza a la derecha, la carta del fondo asoma desde detrás del canto izquierdo siguiendo el deslizamiento y, al soltar, termina de entrar y ocupa la cima; la cima anterior queda debajo, no se mueve y no se voltea.
	- Si desliza hacia arriba, la cima se coloca en la siguiente posición de la tirada activa con su orientación; la nueva cima trae la suya.
	- Si desliza hacia abajo, la última carta enviada a la tirada (la más reciente) baja desde el borde superior de la pantalla siguiendo el deslizamiento y, pasado el umbral, vuelve al tope con la orientación que tenía; la pila desciende para recibirla. Repetir devuelve la anterior. La posición queda vacía y disponible.
	- Un doble toque sobre la carta la voltea; la orientación persiste al navegar y al barajar.
	- Una rotación de dos dedos sobre la cima boca arriba la gira en vivo; al soltar, si el giro supera ~60°, queda invertida y el borde de la pila da un pulso dorado. El gesto solo actúa con la cara visible; `R` invierte la cima también boca abajo.
	- La franja de tirada arranca oculta; un tap simple en el puntero o en la carta la muestra u oculta. Si la cima está boca arriba, el mismo tap muestra u oculta su descripción. Un doble toque sobre la franja visible abre la pantalla de la tirada; el doble toque sobre la carta sigue volteando la cima. Colocar una carta en la tirada (gesto hacia arriba) revela la franja si «Franja de tirada» está activa, aunque estuviera en modo enfoque; con la preferencia apagada no cambia la visibilidad.
	- La esquina inferior izquierda abre la cuadrícula de la baraja: muestra las cartas que quedan en la baraja, en su orden, con su dorso o su cara al derecho o invertida; las páginas son de 4 cartas en pantallas estrechas y de 9 en anchas, con scroll vertical y snap. Un toque selecciona al instante una carta no seleccionada; un toque sobre la seleccionada la voltea tras la ventana de doble toque; un doble toque sobre la seleccionada boca arriba abre la carta ampliada (en cualquier otro caso equivale a un toque simple). La ampliada ocupa la pantalla con la cara o el dorso reales y el arte final (la miniatura hace de marcador), respeta `faceUp`, `reversed` e `imageFit`, arranca con la descripción oculta, un toque alterna la descripción y un doble toque vuelve al grid; se recorre en círculo y mantiene selección y página. «Cortar» o `K` lleva la carta seleccionada a la cima y las anteriores al fondo en el mismo orden, conservando orientaciones y `deckIndex`, sin tocar la tirada; la selección queda en la cima, página 0 y scroll arriba. No se arrastra, reordena ni coloca desde la cuadrícula. `Q`, `Esc` o «← Baraja» vuelven a la baraja (en la ampliada, `Esc` vuelve al grid y `Q` directo a la baraja).
	- Si el usuario mantiene pulsado el puntero, dos anillos de marcas crecen y se separan hasta solaparse en un cuarto del diámetro: a los 2 segundos empiezan a girar en sentidos opuestos y la baraja se baraja en ese instante y cada segundo mientras los mantenga; al soltar, los anillos se juntan, encogen y desaparecen. Solo se barajan las cartas boca abajo: la cima boca arriba se conserva. No hace falta mover el puntero. Cada vez que el orden cambia de verdad, el borde interior de la pila da un destello dorado breve (un pulso por cambio; con movimiento reducido no se anima).
	- Si «Barajar puede invertir» está activo en Ajustes, al barajar —también al arrancar o reiniciar la partida— cada carta oculta de la baraja puede quedar invertida; las que ya están boca arriba y las colocadas en la tirada no cambian. Con la opción apagada, el barajado deja las cartas ocultas al derecho.
- Puntero
	- El puntero flota en el centro de la pantalla.
- Información contextual
	- Un tap simple sobre el puntero o sobre la carta alterna los overlays: si no hay nada visible, muestra la franja de tirada y, cuando la cima está boca arriba, su descripción; si hay algo visible, lo oculta. La elección se conserva al cambiar de pantalla y respeta las preferencias de visibilidad. No hay atajo de teclado.
	- Cuando se muestra la carta boca arriba, una zona inferior muestra su nombre y su significado.
	- Si la carta está invertida, la zona inferior arranca en la lectura «Invertida»; las flechas siguen permitiendo ver «Al derecho» y «Datos».
	- Si la carta tiene varias lecturas, la cabecera muestra una flecha `‹` y otra `›` con la etiqueta de la lectura anterior y siguiente; el título de la carta queda centrado.
	- Durante el barajado la zona inferior se oculta para no cambiar con cada carta.
	- Con el dorso visible no se muestra descripción; mostrar la descripción de la baraja usada queda pendiente para un spec posterior.

## Pantalla de la tirada
- Se ven las posiciones de la tirada y las cartas que se van colocando sucesivamente.
- Se puede hacer zoom in / zoom out y scroll.
- Puntero
  - Un toque simple sobre una posición la lleva al frente (la desactiva si ya lo estaba), para que su carta quede visible cuando tiene otra encima. Un doble toque, tras colocar o voltear la carta, también la lleva al frente.
  - Un doble toque sobre una posición vacía trae la carta de la cima de la baraja tal como se estaba viendo, y la siguiente pasa a ocupar la cima con su propia orientación. Un doble toque sobre una carta colocada la voltea, alternando dorso y cara; esa orientación persiste y, si la carta vuelve a la baraja, se conserva.
  - Dos dedos sobre la carta de la posición seleccionada boca arriba la giran en vivo y la invierten al soltar, con el mismo umbral de ~60°; el gesto se reparte con el pellizco según la intención. `R` invierte la carta seleccionada.
  - Un botón permite pasar a la pantalla de la baraja.
- Información contextual
  - Un tap simple sobre el fondo vacío oculta o muestra de golpe las descripciones y la franja de tirada, igual que el tap del puntero en la baraja: ambos usan el mismo comando. No hay atajo de teclado.
  - Al seleccionar una posición, una zona superior muestra su número, nombre y descripción, aunque el hueco esté vacío o la carta esté boca abajo.
  - La cabecera de cada zona muestra siempre la etiqueta de la variante actual (`Al derecho`, `Invertida`, `Datos`, `Lectura principal` o `Lectura alternativa`), también cuando solo hay una. Las flechas `‹` y `›` siguen apareciendo solo si hay más de una, con las etiquetas de la anterior y la siguiente; en móvil esas etiquetas laterales se ocultan y quedan solo las flechas.
  - Si la posición seleccionada tiene una carta boca arriba, una zona inferior muestra su nombre y su significado; si la carta tiene varias lecturas, se recorren con el mismo control.
  - Sin selección no se muestra ninguna de las dos zonas.
  - Ambas zonas se pueden ocultar por separado desde el administrador.
- Copia de la lectura
	- El botón «📋 Copiar», junto a «⚙ Admin» y «?», copia al portapapeles un Markdown legible de la tirada actual.
	- Incluye la fecha, la baraja, la tirada y todas las posiciones en orden, con su descripción principal y su lectura alternativa entre corchetes.
	- Las cartas boca arriba incluyen nombre, variante principal y significado; si están invertidas, la línea lo indica y se añade la lectura al derecho entre corchetes. Sus datos extra van entre corchetes. Las cartas boca abajo se copian como «boca abajo, sin revelar» y las posiciones vacías como «—».
	- El botón se deshabilita sin cartas y muestra «✓ Copiado» durante unos segundos. No guarda nada: el portapapeles es el único destino.

## Superficies
- Cada pantalla tiene su superficie. La baraja y su cuadrícula son neutras (`#1a1a24`); la tirada usa un degradado radial morado centrado, el administrador el mismo degradado en cian y la ayuda en verde; todos terminan en la base neutra, no en negro.
- El morado, el verde y el dorado son los colores de grupo de las pantallas y de sus comandos (SPEC 35): el destello del cuadrante de la ayuda y el del botón «?» previsualizan el color del destino.
- El dorso de la carta es neutro, también en la carta colocada y en la miniatura de la franja; la imagen del dorso no cambia.
- Los tres colores son tokens `--surface-*` en `:root`: cambiarlos ajusta las superficies sin tocar los componentes.

## Teclado
- La app se puede manejar sin puntero. Las teclas se leen por su posición física (QWERTY); en otros layouts la mnemónica cambia.
- Pantalla de la baraja:
  - `Q` abre la pantalla de la tirada; `W` coloca la cima en la posición activa; `E` abre la ayuda; `A` pasa la cima al fondo; `S` muestra la franja y la descripción de la cima; `Esc` las oculta; `D` trae la carta del fondo; `Z` abre la cuadrícula; `X` devuelve la última carta colocada; `C` voltea la baraja; `R` invierte la cima; `B` baraja mientras se mantiene pulsada (igual que el puntero; al soltar se cierra); `Enter` o `Espacio` voltean la cima.
  - Las flechas equivalen a `W`, `A`, `D` y `X`.
  - En la baraja, al pulsar una tecla se ilumina la misma esquina o lado que su gesto durante un instante, con el color del grupo del comando: morado para lo relacionado con la tirada, dorado para el orden de la baraja y la cuadrícula, y verde para la ayuda. En la tirada no se iluminan zonas: `E` y `?` encienden el botón «?» antes de abrir. Si la baraja está animando, el comando se encola (solo el último) o se descarta si no es encolable.
- Pantalla de la cuadrícula:
  - `Q`, `Esc` y «← Baraja» vuelven a la baraja; las flechas mueven la selección en orden de lectura, `Enter`/`Espacio` voltean la carta seleccionada, `PageUp`/`PageDown` cambian de página y `K` o «Cortar» cortan la baraja en la carta seleccionada (deshabilitado sin selección, con una sola carta o en la cima). El doble toque o doble click sobre una carta no seleccionada equivale a un toque simple; sobre la seleccionada boca abajo la voltea, y sobre la seleccionada boca arriba abre la carta ampliada.
- Carta ampliada:
  - Un toque alterna la descripción y un doble toque vuelve al grid; `Esc` vuelve al grid y `Q` vuelve directamente a la baraja. `K` corta la baraja en la carta ampliada (que sigue ampliada en el índice 0).
  - `←`/`↑`/`PageUp` muestran la carta anterior y `→`/`↓`/`PageDown` la siguiente, con vuelta circular; `Enter`/`Espacio`/`S` alternan la descripción. Si la carta está boca abajo se ve su dorso y no hay descripción.
  - La selección y la página del grid siguen a la carta ampliada y se conservan al cerrarla.
- Pantalla de la tirada:
  - `1`–`9` y `0` seleccionan la posición 1–10 sin colocar ni voltear; `N`, `→` y `↑` avanzan, `P`, `←` y `↓` retroceden con vuelta; `Enter` o `Espacio` colocan si el hueco está vacío y voltean si está ocupado, como el doble toque. `R` invierte la carta seleccionada.
  - El cursor reutiliza la posición seleccionada: la trae al frente, la resalta con un anillo ámbar y la descripción superior la sigue. Con la carta boca arriba, el anillo añade un separador oscuro y un halo mayor para leerse sobre la cara clara; vacío y boca abajo conservan el anillo normal. Con las franjas ocultas el cursor se ve, pero no la descripción.
  - `S` muestra las descripciones de la posición y de su carta boca arriba; `Esc` las oculta y, si no hay nada visible, vuelve a la baraja. El tap en el fondo sigue alternando.
  - `Q` vuelve a la baraja; `E` abre la ayuda; `Ctrl`/`Cmd` + `C` copia la lectura si no hay texto seleccionado.
- Global:
  - `?` o `F1` abren la pantalla de ayuda desde cualquier pantalla y la cierran si ya está abierta; cada comando con tono muestra un punto de su color. `Esc` cierra por capas: la ayuda, el administrador, las descripciones de la tirada, la carta ampliada (vuelve al grid) o la cuadrícula y, si no queda nada, vuelve a la baraja.
  - `Enter` o `Espacio` activan el botón enfocado (Copiar, Admin, Ayuda, Volver) en lugar de la acción de la pantalla.
  - El último comando ejecutado se ve en la franja de debug, si está activa.
  - Los atajos no actúan al escribir en los campos del administrador.

## Ayuda
- La ayuda vive en su propia pantalla, hermana del administrador, con superficie verde y por encima de todo. Se apila sobre la pantalla actual y el botón de volver regresa al origen: «← Baraja», «← Cuadrícula», «← Tiradas» o «← Admin».
- Se abre con `?`, `F1` o `E`, arrastrando el puntero a la esquina superior derecha, con el botón «?» de la tirada y con «Ver guía y atajos» en Ajustes; la baraja no gana botones y conserva su superficie limpia. El administrador no tiene botón de ayuda en su cabecera: el botón de volver «← Ayuda» basta cuando se abrió desde la ayuda.
- Dentro están «⚙ Admin», que abre el administrador encima (volver dice «← Ayuda»), «⇅ Ordenar», que devuelve a la baraja en juego su orden de fábrica sin tocar la tirada, y «⟲ Reiniciar», que confirma solo si hay lectura en curso y, al completarse, cierra la ayuda y muestra la baraja recién barajada. Los tres quedan fijos arriba a la derecha, como en la tirada. El reinicio de la partida vive aquí; la esquina inferior izquierda abre la cuadrícula.
- La pantalla empieza por un diagrama de la carta con la rejilla QWERTY —cuatro esquinas, cuatro lados y el puntero en el centro—, sigue con la tabla de gestos y las de teclas (baraja, tirada, cuadrícula y carta ampliada) y termina con un glosario breve de doce términos. Las tablas y el glosario son compactos: una fila por ítem, también en móvil.
- La tabla de gestos se genera desde `ZONE_COMMANDS` y las de teclas desde `KEYMAPS`: una tecla nueva aparece sin tocar la plantilla. Los dígitos `1`–`9`/`0` y los atajos globales son las únicas filas escritas a mano.
- «Ajustes» ya no contiene la tabla de atajos: muestra un párrafo y el botón «Ver guía y atajos».
- El enlace «Leer la guía completa» abre `public/guia.html` en una pestaña nueva, para no perder la partida en curso. La guía es estática, no repite atajos y remite a la ayuda en vivo.
- Al final de la ayuda hay una referencia al repositorio en GitHub —enlace «Código en GitHub» que se abre en una pestaña nueva— y a la licencia MIT.
- La ayuda no se persiste: al recargar, la app arranca en la baraja.

## Administrador
- Se abre desde «⚙ Admin» de la ayuda o desde el botón «⚙ Admin» de la pantalla de la tirada; volver regresa a la ayuda o a la tirada.
- La pantalla muestra el título «Administrador» al inicio, con el mismo estilo que el título de la ayuda, y recibe el foco al entrar; la fila de pestañas no tiene botón de ayuda.
- Una sola pantalla con tres pestañas:
	- **Barajas:** lista las barajas disponibles con nombre, id, número de cartas y distintivo `ACTIVO`; por HTTP incluye `rws`, `french` y `marseille`; muestra la definición JSON de la seleccionada; «Usar esta baraja» la activa y reinicia baraja y tirada; «Cargar por id» carga `decks/<id>/deck.json`, la registra y la selecciona sin activarla.
	- **Tiradas:** lista las tiradas con número de posiciones y distintivo `ACTIVA`; por HTTP incluye `celtic-cross` y las variantes `three-cards-*`; muestra su JSON; «Usar esta tirada» la activa y reinicia baraja y tirada; «Cargar por id» carga `spreads/<id>.json`, la registra y la selecciona sin activarla.
	- **Ajustes:** muestra u oculta la franja de debug, la franja de tirada y las dos zonas de descripción; activa o desactiva «Barajar puede invertir»; informa si `localStorage` no está disponible; abre la ayuda con «Ver guía y atajos»; permite restaurar los valores por defecto con confirmación (baraja `rws` y tirada `celtic-cross`; si no se pueden cargar, baraja y tirada `onboarding`, franja de debug oculta, franja de tirada disponible, descripciones visibles, cartas invertidas desactivadas y partida reiniciada).
- Tocar una fila solo la selecciona y actualiza su vista previa JSON; no activa ni reinicia nada hasta pulsar «Usar esta baraja» o «Usar esta tirada».
- «Usar esta baraja» y «Usar esta tirada» son los únicos botones rellenos en dorado de la pantalla, para distinguirlos de las filas de opciones. La fila seleccionada usa un anillo neutro, el distintivo `ACTIVO`/`ACTIVA` conserva el dorado, «Restaurar valores por defecto» mantiene su estilo destructivo y «Ver guía y atajos» es un botón secundario.
- Cambiar de baraja o de tirada pide confirmación solo si hay cartas colocadas; cancelar no modifica nada.
- El reinicio de la partida está en «⟲ Reiniciar» de la ayuda: vuelve a barajar la baraja desde su definición y vacía la tirada, sin tocar la baraja/tirada activas ni las preferencias; pide confirmación solo si hay cartas colocadas, cartas boca arriba o historial de colocaciones —ni el orden ni las invertidas cuentan—. No es lo mismo que «Restaurar valores por defecto», que también restaura los ajustes.
- Las preferencias se guardan en `localStorage` con la clave `tarot:settings:v1`: baraja activa, tirada activa, visibilidad de la franja de debug, franja de tirada y descripciones, y la opción de cartas invertidas. No se persisten las cartas colocadas, el orden ni las orientaciones de la baraja, el historial de colocaciones, el zoom, el scroll, la presentación en cuadrícula, su página ni su selección, la carta ampliada, la posición del puntero ni la pestaña del administrador.
- El botón de volver regresa a la pantalla desde la que se abrió el administrador y muestra «← Ayuda», «← Baraja» o «← Tiradas».
- Pendiente para SPEC 19 y posteriores: crear, copiar, editar, borrar, importar y exportar barajas, tiradas y sus descripciones; editor JSON; gestión de imágenes; baraja por defecto configurable; tema, animaciones, sonido, aspecto y liberación del puntero; disposición inicial de las ventanas flotantes.

## Arquitectura
- El objetivo de esta maqueta es ir descubriendo las mecánicas de uso y cómo implementarlas.
- HTML, CSS y JS separados, sin build ni bundler. Se sirve por HTTP: `npm run serve` y abrir `http://localhost:8000/`; los módulos ES no cargan desde `file://`. `package.json` solo declara el runner de pruebas y la versión de Vue.
- Vue 3 e Interact.js vendorizados en `public/vendor/`; la app arranca sin conexión.
- Pruebas: `npm test` (`node --test`), sin navegador ni red; cubren los contratos y las funciones puras. La interfaz se verifica con la matriz manual.
- Las preferencias del administrador se guardan en `localStorage` (clave `tarot:settings:v1`); la partida en curso, el zoom, el scroll y la pestaña abierta no se persisten.
- La copia de la lectura es efímera: se genera en el momento y se envía al portapapeles; no se guarda en `localStorage`.
- `public/guia.html` es la guía estática enlazada desde la ayuda: HTML autocontenido, sin CDN, sin JavaScript y sin fuentes externas; no repite la tabla de atajos.
- Los datos de producto viven en `public/decks/` y `public/spreads/`. Solo el onboarding queda incrustado como islas JSON (`onboarding`: baraja de una carta `VIRTUAL TAROT` y tirada de una posición `QUIEN SOY`) como respaldo cuando fallan las cargas externas.
- Las barajas pueden declarar `imageFit: "contain"` para mostrar el arte de las caras completo dentro de la carta 8:13; sin ese campo se usa `cover`, que llena y recorta. El dorso siempre usa `cover`. Marsella usa `contain` para las caras.

## Licencia
- El código está bajo licencia MIT; el texto completo vive en `LICENSE` y el titular es `akobashikawa`.
- El arte de las barajas Rider-Waite-Smith y Tarot de Marsella es de dominio público.

# SPEC 12 — Carga genérica de mazos y mazo incrustado

> **Estado:** Aprobado
> **Depende de:** SPEC 02, SPEC 09, SPEC 10, SPEC 11
> **Fecha:** 2026-10-27
> **Objetivo:** Convertir la app en un consumidor genérico de mazos: cualquier mazo que cumpla el contrato de `deck.json` se carga sin tocar código, y el respaldo incrustado pasa a ser un dato con la misma forma —una baraja francesa de 52 cartas— en lugar de constantes y fábricas específicas de un tipo de mazo.

> **Nota (SPEC 43):** el bloque de símbolo + nombre de la cara deja de ser solo
> el respaldo de un archivo ausente y pasa a ser también el marcador de carga.
> El `hideFailedImage` imperativo se sustituye por un estado de imagen por URL:
> el `<img>` solo se monta cuando su URL está descargada y decodificada. El
> contrato del mazo y el cargador no cambian.

> **Nota (SPEC 44):** el contrato de carta añade el campo opcional `thumbnail`
> (nombre de archivo simple) para la miniatura de las superficies pequeñas;
> `getCardThumbnailUrl(card)` la usa y, si no existe, cae a
> `getCardImageUrl(card)` sin derivar nombres. Los mazos `rws` y `marseille`
> declaran `image` y `thumbnail` WebP en `decks/[id]/img/`; el resto del
> contrato y el cargador no cambian.

## Por qué existe este spec

Hoy los nombres de las 78 cartas viven en dos lugares: las constantes `MAJOR_ARCANA_NAMES`, `SUITS`, `NUMBERS` y `DECK` (que generan el mazo y lo inicializan) y las 78 entradas de `public/decks/rws/deck.json`. El `fetch` de `deck.json` solo reemplaza la entrada de `availableDecks`: cambia el dorso y las imágenes, pero **no** los nombres ni la composición del mazo en juego, que siguen saliendo de `DECK`. Además, `getCardImageFilename` deriva archivos `major_NN.png` y `[palo]_NN.png` a partir de los nombres en español, un acoplamiento específico de RWS.

La primera versión de este spec proponía resolverlo con un mazo francés construido por `FRENCH_SUITS`, `FRENCH_RANKS` y `createFrenchDeck`. Eso reintroducía el mismo problema: el código seguiría sabiendo que un mazo tiene palos y rangos. Este spec corrige el enfoque:

- El código solo conoce un **contrato de mazo** y un **cargador genérico**.
- Cada mazo es **dato**: el incrustado vive como JSON en `index.html` y los externos en `public/decks/[deckId]/deck.json`.
- Cualquier mazo que cumpla el contrato se carga sin cambios de código.
- El estado de juego y las imágenes se derivan del mazo activo, no de constantes ni de convenciones de nombres.

## Alcance

**In:**

- Definir el contrato de mazo y de carta (campos obligatorios y opcionales) y validarlo al cargar.
- Añadir `parseDeck`, `validateDeck`, `registerDeck` y `loadDeck` como único camino de carga.
- Sustituir las constantes y `AVAILABLE_DECKS` por un mazo incrustado en JSON (`<script type="application/json" id="built-in-deck">`): baraja francesa de 52 cartas, sin imágenes y con `symbol`.
- Parsear y validar el mazo incrustado con las mismas funciones que un `deck.json` externo.
- Cargar por defecto `rws` desde `decks/rws/deck.json` y permitir cualquier otro mazo con `?deck=<id>` como gancho de prueba.
- Activar el mazo cargado si la app todavía no fue manipulada; si falla la carga o el mazo es inválido, mantener el mazo activo anterior.
- Derivar `deck` y `position.card` del mazo activo, con cartas como objetos copiados y reinicios desde `currentDeck.cards`.
- Resolver las imágenes por `card.image`; eliminar `getCardImageFilename` y la búsqueda por nombre.
- Mostrar `symbol` y `name` en las caras sin imagen, manteniendo el bloque de texto en la cara para que el fallback de error siga funcionando.
- Actualizar los comentarios de `public/index.html` y el resumen de arquitectura de `AGENTS.md`.
- Auditar que no quedan constantes, fábricas ni derivaciones específicas de un mazo.

**Fuera de alcance (para specs futuros):**

- Selector, administrador, importador o exportador de mazos en la interfaz.
- Descubrimiento automático de carpetas o un manifiesto de mazos disponibles.
- Cambiar el formato, los campos o los valores de `public/decks/rws/deck.json`.
- Añadir imágenes, dorso o arte para la baraja francesa.
- Incluir comodines, caballeros o una baraja de 54 cartas.
- Usar el bloque Unicode de naipes completos (🂡…🃞) o el dorso 🂠.
- Cambiar el comportamiento de los gestos, las tiradas, el barajado o el administrador.
- Reescribir `README.md` o las specs 01–11.
- Traducir textos, nombres de cartas, posiciones o descripciones.
- Persistencia en `localStorage`, toolchain, tests automatizados o bundler.

## Modelo de datos

### Contrato de mazo

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `id` | sí | string no vacío, `^[a-z0-9-]+$`; en mazos externos debe coincidir con la carpeta `decks/[id]/` |
| `name` | sí | string no vacío |
| `description` | no | string |
| `backImage` | no | nombre de archivo simple: sin `/`, `\` ni `..` |
| `cards` | sí | array no vacío de cartas |

### Contrato de carta

| Campo | Obligatorio | Regla |
| --- | --- | --- |
| `id` | sí | string no vacío y único dentro del mazo |
| `name` | sí | string no vacío |
| `description` | no | string |
| `image` | no | nombre de archivo simple: sin `/`, `\` ni `..` |
| `symbol` | no | string no vacío, pensado para caras sin imagen |

Los campos desconocidos se conservan y se ignoran: el contrato no impone cantidad de cartas, palos, rangos ni significado. Un mazo de tarot, una baraja francesa o un oráculo entran mientras cumplan la tabla.

### Rutas y convenciones

- Definición externa: `decks/[deckId]/deck.json`, relativa a `public/index.html`.
- Imágenes: `decks/[deckId]/img/[archivo]`.
- `image` y `backImage` guardan solo el nombre de archivo; el código compone la ruta.
- El mazo incrustado no requiere carpeta: vive como JSON dentro de `index.html`.
- Identificadores en inglés (`id`, `name`, `description`, `backImage`, `image`, `symbol`); datos visibles en español.

### Mazo incrustado

Bloque de datos, antes del script principal:

```html
<script type="application/json" id="built-in-deck">
{
  "id": "french",
  "name": "Baraja francesa",
  "description": "Baraja de 52 cartas sin imágenes; los palos y las figuras se dibujan con caracteres Unicode.",
  "cards": [
    { "id": "hearts_01", "name": "CORAZONES AS", "symbol": "♥ A" },
    { "id": "hearts_02", "name": "CORAZONES 2", "symbol": "♥ 2" },
    { "id": "hearts_11", "name": "CORAZONES JOTA", "symbol": "♥ J" },
    { "id": "spades_13", "name": "PICAS REY", "symbol": "♠ K" }
  ]
}
</script>
```

- Son 52 cartas: 4 palos × 13 rangos, sin `description` por carta y sin `image` ni `backImage`.
- Palos: `hearts` / CORAZONES / ♥, `diamonds` / DIAMANTES / ♦, `clubs` / TRÉBOLES / ♣, `spades` / PICAS / ♠.
- Rangos: `01` / AS / A, `02`–`10` / 2–10 / 2–10, `11` / JOTA / J, `12` / REINA / Q, `13` / REY / K.
- El nombre sigue la convención del mazo actual (palo primero): `CORAZONES AS`, `PICAS 10`, `TRÉBOLES REINA`.
- El `id` de carta combina palo y rango: `hearts_01`, `diamonds_10`, `clubs_13`, `spades_07`.
- El bloque es JSON estricto: sin comentarios ni comas finales. Se lee con `JSON.parse` y se pasa por `parseDeck`; un bloque inválido es un error de desarrollo y debe impedir el arranque con un mensaje claro.

### Cargador genérico

```js
const DECK_ID_PATTERN = /^[a-z0-9-]+$/;
const DEFAULT_DECK_ID = 'rws'; // único id de mazo que queda en el código

const validateDeck = (deck, expectedId = null) => { /* devuelve errores */ };
const parseDeck = (raw, expectedId = null) => { /* JSON.parse si hace falta + validateDeck; lanza Error */ };
const registerDeck = (deck) => { /* reemplaza o inserta en availableDecks por id */ };
const loadDeck = async (id) => {
  /* valida id, fetch(`decks/${id}/deck.json`), parseDeck(json, id), registerDeck */
};
```

Flujo de arranque:

1. `parseDeck` del bloque incrustado; `availableDecks` se inicializa con él y queda activo.
2. Se lee `?deck=<id>`; si falta o está vacío, se usa `DEFAULT_DECK_ID`; si no cumple `DECK_ID_PATTERN`, se avisa y se usa el default.
3. Si el id pedido ya está registrado (por ejemplo `french`), se activa sin `fetch`, con el mismo guardia de tirada vacía y sin gesto en curso. Si no, se intenta `loadDeck(id)`.
4. El mazo descargado se valida con `expectedId = id` y se registra. Se activa solo si la tirada está vacía y no hay gesto en curso.
5. Ante cualquier error (404, JSON inválido, `id` distinto de la carpeta, campos faltantes), se escribe un aviso en consola y se mantiene el mazo activo anterior.
6. No hay descubrimiento ni manifiesto: un mazo se conoce porque se pide por id, y `decks/[id]/deck.json` debe existir.

`?deck=<id>` es una ayuda de desarrollo y prueba; no se enlaza desde la interfaz ni reemplaza al futuro selector de mazos.

### Estado de juego

- `currentDeck` es el mazo activo; `deck` es una copia del array `currentDeck.cards` (cartas completas, no nombres).
- La cima es un objeto carta: `topCard` devuelve `deck[0] ?? null`.
- Al colocar una carta se copia: `position.card = { ...card, faceUp }`. El volteo y el barajado mutan la copia y el orden del array de juego, nunca la definición del mazo.
- Los reinicios de mazo (cambio de tirada, aplicación de la default) usan `currentDeck.cards`.
- `getCardImageUrl(card)` devuelve `decks/[currentDeck.id]/img/[card.image]` si `card.image` existe; si no, `null`.
- La cara contiene el bloque de símbolo + nombre; la imagen es absoluta y lo cubre cuando carga. Si la imagen falla, `hideFailedImage` la oculta y el bloque de texto queda visible (desde SPEC 43 el texto es además el marcador de carga y la imagen solo se monta cuando su URL está lista).
- La zona de coordenadas y el estado de la tirada usan `card.name`.
- Un mazo puede tener menos cartas que posiciones: los huecos restantes quedan vacíos y la colocación no hace nada cuando el mazo se agota.

## Plan de implementación

1. **Contrato y validación.** Añadir `DECK_ID_PATTERN`, la comprobación de nombres de archivo, `validateDeck`, `parseDeck` y `registerDeck`. Validar: mazo objeto, `id` con patrón, `name`, `cards` no vacío; por carta, `id` único y `name`; opcionales del tipo correcto; `image`/`backImage` sin separadores; `expectedId` cuando venga de una carpeta. Prueba manual: `node --check` sobre el script; la validación positiva se ejercita al completar los pasos 2 y 5, y el caso negativo con un mazo temporal inválido en el paso 5.

2. **Mazo incrustado como dato.** Añadir el bloque `<script type="application/json" id="built-in-deck">` con las 52 cartas francesas; parsearlo al arrancar; eliminar `MAJOR_ARCANA_NAMES`, `SUITS`, `NUMBERS`, `DECK` y `AVAILABLE_DECKS`; inicializar `availableDecks` con el mazo incrustado y `deck` con una copia de sus cartas. Prueba manual: por `file://` la app arranca con la baraja francesa, 52 cartas, caras de símbolo/texto y dorso degradado; sin errores en consola.

3. **Estado de juego con cartas.** Guardar copias al colocar (gesto arriba y doble toque); cambiar `topCard` y `outgoingName` por cartas (`topCard`, `outgoingCard`); ajustar la plantilla y la zona de coordenadas a `card.name`; reiniciar desde `currentDeck` en `changeSpread` y en la aplicación del default; contemplar el mazo vacío. Prueba manual: avanzar, retroceder, colocar, voltear, barajar y cambiar de tirada; en consola, la definición del mazo conserva sus 52 cartas, el orden original tras un reinicio y ninguna carta colocada conserva `faceUp`.

4. **Imágenes y caras.** Cambiar `getCardImageUrl` para recibir una carta y resolver por `card.image`; eliminar `getCardImageFilename` y el mapeo de palos; actualizar las tres llamadas de la plantilla. Añadir el bloque de símbolo + nombre en la cima, la franja y la pantalla de tiradas, sin quitarlo cuando hay imagen (la imagen lo cubre) para conservar el fallback de `@error`; ajustar los estilos de la cara, la mini-carta y la carta colocada. Prueba manual: por `file://` no se piden imágenes para la baraja francesa y se leen `♥ A` y `CORAZONES AS`; por HTTP, RWS muestra sus PNG y no se ve el texto; al renombrar un PNG, la imagen se oculta y aparece el nombre; en la cruz celta y en las posiciones giradas no hay desbordes.

5. **Carga genérica y activación.** Implementar `loadDeck` y el flujo de arranque: `?deck=<id>` o `DEFAULT_DECK_ID`; id ya registrado sin `fetch`; validación con `expectedId`; registro; activación solo con la tirada vacía y sin gesto en curso; aviso y mazo anterior ante error. Prueba manual: por HTTP arranca RWS con sus 78 cartas e imágenes; `?deck=french` muestra la baraja francesa; `?deck=unknown` avisa y conserva la francesa; renombrar `decks/rws/deck.json` deja la francesa; con red limitada y una carta colocada, la carga no borra la tirada.

6. **Extensibilidad y documentación.** Crear temporalmente `public/decks/demo/deck.json` con 3 cartas —una con `symbol`, otra con `image` copiada de RWS y otra solo con `name`— y abrirlo con `?deck=demo`: debe cargarse sin tocar código. Actualizar `AGENTS.md` y los comentarios de `public/index.html`; extraer el `<script>` y ejecutar `node --check`; validar el bloque JSON con `JSON.parse`; buscar `MAJOR_ARCANA_NAMES`, `SUITS`, `NUMBERS`, `DECK`, `getCardImageFilename`, `FRENCH_`, `outgoingName` y `img/decks`. Eliminar la carpeta de prueba. Prueba manual final: recorrer las tres pantallas y el administrador por HTTP y por `file://`.

## Criterios de aceptación

- [ ] El contrato de mazo y carta está implementado y validado en un único punto (`validateDeck` / `parseDeck`).
- [ ] Un mazo inválido (sin `name`, sin `cards`, `id` con barras, carta duplicada, `image` con separadores o `id` distinto de la carpeta) se rechaza con un aviso y no reemplaza al mazo activo.
- [ ] Existe `DEFAULT_DECK_ID = 'rws'` como única referencia a un mazo en la lógica (sin contar los datos del incrustado); el cargador no conoce palos, rangos ni tipos de mazo.
- [ ] El mazo incrustado es un bloque JSON con la misma forma que `deck.json`, tiene 52 cartas francesas y pasa por `parseDeck`.
- [ ] Las cartas del incrustado tienen `id`, `name` y `symbol`; no tienen `image` ni `description`, y el mazo no tiene `backImage`.
- [ ] `MAJOR_ARCANA_NAMES`, `SUITS`, `NUMBERS`, `DECK` (la constante de los 78 nombres), `AVAILABLE_DECKS`, `FRENCH_SUITS`, `FRENCH_RANKS`, `createFrenchDeck` y `getCardImageFilename` ya no existen.
- [ ] Por HTTP, la app carga `decks/rws/deck.json`, lo valida con `expectedId = 'rws'` y lo deja activo al arrancar.
- [ ] Por `file://` o si la carga falla, la app funciona con la baraja francesa: 52 cartas, dorso degradado y caras de símbolo/texto.
- [ ] `?deck=<id>` carga cualquier mazo que cumpla el contrato desde `decks/<id>/deck.json`, sin cambios de código.
- [ ] Un `?deck` con formato inválido avisa y usa el default; un `deck.json` inválido produce un aviso y conserva el mazo anterior.
- [ ] Si la carga llega con una carta ya colocada, no se borra la tirada ni se cambia el mazo activo.
- [ ] `deck` y `position.card` guardan cartas completas; colocar copia la carta y barajar no reordena la definición del mazo.
- [ ] Los reinicios de mazo usan `currentDeck.cards`; cambiar de tirada reconstruye el mazo activo completo.
- [ ] `getCardImageUrl` resuelve por `card.image`; no hay búsqueda de imágenes por nombre ni derivación de archivos.
- [ ] Las caras sin imagen muestran `symbol` y `name` en la cima, la franja y la pantalla de tiradas.
- [ ] Las cartas con imagen muestran la imagen; si el archivo falla, se oculta y aparece el texto.
- [ ] Las cartas con imagen y `symbol` no superponen el texto cuando la imagen carga.
- [ ] Un mazo de prueba en `public/decks/demo/deck.json` se carga con `?deck=demo` sin tocar código (prueba temporal, no se conserva).
- [ ] `public/decks/rws/deck.json` y sus imágenes no cambian; las 78 cartas siguen resolviendo a archivos existentes.
- [ ] Los gestos, el barajado, las tiradas y el administrador funcionan igual que antes.
- [ ] `AGENTS.md` describe el cargador genérico, el mazo incrustado, el respaldo francés y menciona SPEC 12.
- [ ] No cambian `README.md`, las specs 01–11 ni `specs/.spec-config.yml`.
- [ ] Los identificadores nuevos están en inglés y los datos visibles en español.

## Decisiones

- **Sí:** cargador y contrato genéricos. La app no sabe qué es un palo, un rango ni un tarot; solo valida y consume mazos.
- **Sí:** el mazo incrustado es JSON dentro de `<script type="application/json">`. Es literalmente el mismo formato que `deck.json`, pasa por el mismo parseo y validación, y funciona por `file://` sin `fetch`.
- **Sí:** la baraja francesa como contenido del incrustado. 52 cartas sin archivos, con palos Unicode estables y rangos A–K.
- **Sí:** `symbol` como campo opcional separado de `name`. Mantiene el nombre legible en la zona de coordenadas, el estado de la tirada y el administrador.
- **Sí:** símbolo de palo + rango (`♥ A`, `♠ 10`). Los cuatro palos son BMP y tienen cobertura amplia; los naipes emoji completos varían demasiado entre sistemas.
- **Sí:** omitir `description` en las cartas del incrustado. Es un campo opcional que la interfaz no muestra; el mazo queda compacto sin dejar de cumplir el contrato.
- **Sí:** `?deck=<id>` como gancho de prueba, con `DEFAULT_DECK_ID = 'rws'`. Permite comprobar cualquier mazo sin UI ni descubrimiento.
- **Sí:** validar antes de registrar y degradar con aviso. Un `deck.json` roto nunca reemplaza al mazo activo ni rompe la app.
- **Sí:** exigir que el `id` del JSON coincida con la carpeta pedida. Evita que las imágenes se resuelvan contra un directorio distinto.
- **Sí:** validar `id`, `image` y `backImage` contra patrones simples. Cierra la puerta a rutas arbitrarias desde un mazo o desde `?deck`.
- **Sí:** cartas como objetos en todo el estado, copiadas al colocar y con el array copiado al inicializar/barajar. Evita mutar la definición del mazo.
- **Sí:** eliminar `getCardImageFilename`. RWS declara `image` en sus 78 cartas; los mazos futuros pueden declararla o usar `symbol`/nombre.
- **Sí:** RWS sigue siendo el mazo activo cuando hay HTTP. El producto mantiene el tarot y sus imágenes; la baraja francesa es el respaldo y el banco de pruebas offline.
- **Sí:** conservar el bloque de texto en la cara, cubierto por la imagen cuando carga. Si el PNG falla, `hideFailedImage` lo oculta y el símbolo/nombre queda visible, sin caras vacías (SPEC 43 retira `hideFailedImage` y convierte ese bloque en el marcador de carga).
- **Sí:** activar el mazo cargado solo con la tirada vacía y sin gesto en curso. El `fetch` es local y resuelve al arrancar; el guardia evita borrar una tirada en una red lenta.
- **Sí:** conservar el dorso degradado. Dibujar un dorso con 🂠 o con arte nuevo excede el objetivo de probar el fallback.
- **No:** fábricas o constantes por tipo de mazo (`FRENCH_SUITS`, `FRENCH_RANKS`, `createFrenchDeck`). Los mazos son datos.
- **No:** selector o administrador de mazos, descubrimiento de carpetas o manifiesto. Siguen fuera de alcance hasta su propio spec.
- **No:** cambiar `deck.json`, sus campos o sus valores. El campo `symbol` es opcional y RWS no lo necesita.
- **No:** normalizar, traducir o completar datos de un mazo. Se valida la forma y se conserva lo que declara; los campos opcionales se leen de forma defensiva.
- **No:** reescribir `README.md` ni las specs 01–11. El comportamiento por HTTP no cambia; SPEC 12 documenta el contrato, el cargador y el respaldo.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El JSON incrustado tiene un error de sintaxis y la app no arranca | Es un error de desarrollo: el bloque se valida al arrancar y en la prueba manual se parsea con `JSON.parse`; el mensaje debe indicar el problema. |
| Un `?deck` malicioso o un `id` con barras intenta salir de `public/decks/` | Validar `id` con `^[a-z0-9-]+$` antes de construir la URL y rechazar `image`/`backImage` con separadores o `..`. |
| Un `deck.json` inválido reemplaza al mazo activo y deja la app inutilizable | Validar y registrar solo si no hay errores; ante un fallo, avisar y conservar el mazo anterior. |
| El `id` del JSON no coincide con la carpeta y las imágenes dan 404 | Pasar `expectedId` a `parseDeck` al cargar desde una carpeta y rechazar la discrepancia. |
| El `fetch` resuelve después de que el usuario colocó cartas y el cambio borra la tirada | Activar solo con la tirada vacía y sin gesto en curso; si hay cartas, registrar el mazo sin cambiar el activo. |
| El barajado o el volteo mutan la definición del mazo por compartir referencias | Copiar el array al inicializar y reiniciar, y copiar la carta al colocarla; probar que la definición conserva sus cartas y el orden tras reiniciar. |
| Un mazo sin `image` muestra caras vacías | El bloque de símbolo/nombre queda en la cara; si no hay imagen, se ve; si la imagen falla, se oculta y el texto permanece. |
| El símbolo y el nombre desbordan en la franja compacta o en la cruz celta | Estilos relativos al tamaño del hueco y prueba manual en tres cartas, cruz celta y posiciones giradas. |
| Al arrancar por HTTP se ve un instante la baraja francesa antes de activar RWS | El `fetch` es local y resuelve enseguida; el destello es aceptable. Un estado de carga o un splash queda para un spec futuro. |
| La app offline ya no muestra las 78 cartas y parece una regresión | Es el comportamiento definido: RWS sigue siendo el default por HTTP; `AGENTS.md` y el spec lo documentan. |
| Quedan referencias a las constantes, a la derivación o a `outgoingName` | Auditar con búsqueda de texto además de `node --check`. |

## Lo que **no** está en este spec

- Selector, editor, importador o exportador de mazos.
- Administrador de mazos, descubrimiento de carpetas o manifiesto de mazos disponibles.
- Imágenes, dorso o arte para la baraja francesa.
- Comodines, caballeros o barajas de 54 cartas.
- Naipes emoji completos o el dorso Unicode 🂠.
- Cambios en `deck.json`, en sus imágenes o en los nombres de RWS.
- Normalización, traducción o enriquecimiento de los datos de un mazo.
- Cambios de comportamiento en gestos, tiradas, barajado o administrador.
- Persistencia en `localStorage`, tests automatizados, toolchain o bundler.
- Cambios en `README.md`, las specs 01–11 o `specs/.spec-config.yml`.

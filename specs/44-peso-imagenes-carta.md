# SPEC 44 — Peso de las imágenes de carta

> **Estado:** Implementado
> **Depende de:** SPEC 11, SPEC 12, SPEC 37, SPEC 43
> **Orden:** después de SPEC 48, al final de las refactorizaciones.
> **Fecha:** 2026-12-10
> **Objetivo:** Bajar el peso de las imágenes que la app sirve —WebP y
> miniaturas para las superficies pequeñas— sin cambiar la calidad de la carta
> grande ni añadir toolchain al proyecto.

> **Nota:** SPEC 43 arregla la consistencia de la carga; este spec ataca la
> causa de que la carga tarde. Añade un campo opcional `thumbnail` al contrato
> del mazo y reescribe los assets de `rws` y `marseille`. La app no genera ni
> convierte imágenes: los archivos se producen una vez, fuera de la app, y se
> versionan ya listos.

## Por qué existe este spec

Después de SPEC 43 la interfaz ya no miente mientras carga, pero sigue tardando.
El mazo activo por defecto es `rws`:

| Dato | Valor |
| --- | --- |
| Archivos en `decks/rws/img/` | 79 (78 cartas + dorso) |
| Formato | PNG 720×1234 RGBA |
| Peso total | 137 MB |
| Mediana por archivo | 1,8 MB |
| Máximo | 2,1 MB |
| Dorso | 1,15 MB |

Una carta se pinta a ~200 px CSS en el mazo y a 40–90 px en la franja de tirada.
Enviar 720 px y hasta 2,1 MB para una miniatura de 60 px es un desperdicio de
dos órdenes de magnitud, y en móvil con caché fría la lectura pasa más tiempo
mirando el marcador de texto que el arte. `marseille` (9,3 MB en JPG de ~126 KB)
está mejor, pero tampoco usa miniaturas.

El mazo de la pantalla del mazo no es el único consumidor: la tirada monta hasta
10 caras boca arriba (la pantalla sigue montada con `v-show` aunque se esté
leyendo el mazo) y la franja otras tantas miniaturas. En una lectura cruzada
completa, la app puede pedir del orden de 25 MB solo para mostrar cartas de
60–200 px. Con WebP la misma lectura baja a ~1,5 MB y las superficies pequeñas
pintan al instante con miniaturas de ~10 KB.

## Alcance

**In:**

- Añadir `thumbnail` opcional a la carta en el contrato del mazo
  (`validateDeck`/`parseDeck`), con la misma regla de nombre de archivo simple
  que `image`.
- `getCardThumbnailUrl(card)`: devuelve la miniatura si la carta la declara y,
  si no, el arte final. **Nunca deriva nombres** (coherente con SPEC 12).
- Capa de marcador `.card-thumb` en `CardArt`, por debajo del arte final y sin
  interacción.
- Regla por superficie:
  - cima del mazo, siguiente, vistas previas y huecos de la tirada: miniatura
    como marcador (borrosa en la carta grande) y arte final encima;
  - mini-carta de la franja: solo su miniatura —o el arte final si el mazo no
    declara ninguna—, sin montar el arte final aparte.
- `CardArt` gana `thumbUrl` y `thumbnailOnly`. El calentado es del componente
  (SPEC 48): pide `thumbUrl` con prioridad `0` y, en la franja, no pide el
  arte final.
- Reencodificar `rws` y `marseille` a WebP y generar sus miniaturas; actualizar
  los `image`/`backImage` de los `deck.json`; retirar los originales del árbol
  de trabajo.
- Presupuestos de peso y comandos de generación documentados (offline, no forman
  parte de la app).
- Actualizar `KNOWLEDGE.md` (tabla del contrato y §11), `AGENTS.md` y las notas
  de SPEC 12/37.
- Matriz manual de pruebas.

**Fuera de alcance:**

- Bundler o un paso de build que convierta assets (SPEC 45 ya añadió `package.json` para las pruebas).
- Generación de miniaturas en el navegador (`canvas`, `createImageBitmap`) o en
  tiempo de ejecución.
- AVIF, `<picture>`, `srcset` por densidad o formatos alternativos por
  navegador; un solo formato, WebP.
- Service worker, caché propia, cabeceras HTTP o versionado de URLs.
- Miniaturas del dorso (`backThumbnail`): el dorso es una sola URL compartida.
- Cambiar el contrato de tiradas, el esquema de `specs/.spec-config.yml` o
  `tarot:settings:v1`.
- Reescribir el historial de git para eliminar los PNG antiguos.
- Cambiar la caja 8:13, `imageFit`, el recorte `cover`/`contain` o la composición
  de la carta.
- Pruebas automatizadas de los assets generados: el pipeline es offline y la verificación es la matriz manual.

## Modelo de datos

### Contrato del mazo

| Campo | Obligatorio | Regla | Uso |
| --- | --- | --- | --- |
| `image` | no | nombre de archivo simple | arte final de la carta |
| `thumbnail` | no | nombre de archivo simple | marcador y miniaturas |

`backImage` e `imageFit` no cambian. `validateDeck` añade:

```js
if (card.thumbnail !== undefined && !isSimpleFileName(card.thumbnail)) {
  errors.push(`${label}.thumbnail debe ser un nombre de archivo simple`);
}
```

Sin miniaturas del dorso: la carta trasera es una sola petición y se pinta a
tamaño completo en el mazo.

### Resolución de URLs

```js
const getCardThumbnailUrl = (card) => {
  if (!card) return null;
  if (card.thumbnail) return `decks/${currentDeck.value.id}/img/${card.thumbnail}`;
  return getCardImageUrl(card); // sin miniatura declarada, el arte final hace de marcador
};
```

- No se construye `x.thumb.webp` a partir de `image`: si una carta no declara
  `thumbnail`, se usa su arte final. La app nunca adivina archivos.
- `getCardImageUrl` no cambia.
- `thumbnail` es opcional para que sigan funcionando el mazo de onboarding (sin
  arte), `french` (sin arte) y cualquier mazo externo anterior al campo.

### Componentes (extiende SPEC 43)

```html
<script type="text/x-template" id="card-art-template">
  <div class="face-text">… símbolo + nombre …</div>
  <img v-if="thumbnailUrl" :key="thumbnailUrl" :src="thumbnailUrl" class="card-thumb" alt="" @error="markImageFailed(thumbUrl)" />
  <img v-if="imageUrl" :key="imageUrl" :src="imageUrl" class="card-image" alt="" decoding="async" @error="markImageFailed(url)" />
</script>
```

```js
const CardArt = {
  props: {
    card: { type: Object, default: null },
    url: { type: String, default: null },             // arte final
    thumbUrl: { type: String, default: null },        // miniatura
    thumbnailOnly: { type: Boolean, default: false }, // franja: no pide el arte final
  },
  setup(props) {
    return {
      // La franja no monta el arte final: su miniatura es el arte.
      imageUrl: computed(() => (props.thumbnailOnly ? null : readyImageUrl(props.url))),
      thumbnailUrl: computed(() => {
        const thumb = readyImageUrl(props.thumbUrl);
        if (!thumb) return null;
        // En la franja la miniatura es el único arte, aunque sea la misma URL
        // (mazos sin `thumbnail`); en la carta grande, si coincide con el arte
        // final, la capa sobra: sería el mismo bitmap dos veces.
        if (props.thumbnailOnly) return thumb;
        return props.thumbUrl !== props.url ? thumb : null;
      }),
      markImageFailed,
    };
  },
  template: '#card-art-template',
};
```

```html
<!-- Franja: solo miniatura, sin montar el arte final -->
<card-art :card="position.card" :url="getCardImageUrl(position.card)"
          :thumb-url="getCardThumbnailUrl(position.card)" thumbnail-only />
<!-- Cima, siguiente, vistas previas, hueco y mini-carta boca arriba -->
<card-art :card="card" :url="getCardImageUrl(card)" :thumb-url="getCardThumbnailUrl(card)" />
```

Calentado (SPEC 48 lo hace desde el componente, sin lista espejo):

```js
// La franja solo pide la miniatura; la carta grande, la miniatura primero.
watch(() => props.thumbUrl, (url) => url && art.warm(url, { priority: 0 }),
      { immediate: true });
```

La regla de SPEC 43 sigue siendo la única fuente: solo se monta lo descargado y
decodificado. Las miniaturas van antes que los artes finales porque desbloquean
la pantalla completa antes del detalle de la cima.

### Presupuestos

| Medida | Objetivo |
| --- | --- |
| Arte final (720 px, WebP q82) | mediana ≤ 120 KB, máximo ≤ 160 KB |
| Dorso | ≤ 120 KB |
| Miniatura (240 px, WebP q72) | ≤ 16 KB |
| `decks/rws/img/` total | ≤ 10 MB (hoy 137 MB) |
| `decks/marseille/img/` total | ≤ 7 MB (hoy 9,3 MB), miniaturas incluidas |
| Miniaturas de un mazo de 78 cartas | ≤ 1,4 MB |

Si el arte final no cabe en el presupuesto con calidad aceptable, se baja a
640 px o q78 antes que a recortar cartas o cambiar el formato.

## Comportamiento

### Por superficie

| Superficie | Antes | Después |
| --- | --- | --- |
| Cima del mazo (y carta que sale) | texto + PNG 720 px | miniatura borrosa + arte WebP encima |
| Siguiente y vistas previas de SPEC 26 | texto + PNG | miniatura + arte WebP |
| Hueco de la tirada (cara) | texto + PNG | miniatura nítida + arte WebP |
| Mini-carta de la franja | texto + PNG completo | miniatura, sin arte final |
| Dorso (todas) | PNG 1,15 MB | WebP ≤ 120 KB |

- La miniatura nunca sustituye al arte final en una carta grande (el zoom de la
  tirada pasa de 1:1 y el arte de 240 px se vería blando); solo lo anticipa.
- Si el mazo no declara `thumbnail`, la franja usa el arte final como hoy: una
  sola petición y una sola capa, sin duplicar el bitmap.
- El fundido del arte final es el de SPEC 43 (120 ms, movimiento reducido
  desactivado). La miniatura aparece sin animación: es el marcador.
- Una miniatura que falla deja el marcador de texto hasta que llega el arte
  final; no rompe la carta ni muestra icono roto.
- El texto sigue siendo el último respaldo cuando no hay ni miniatura ni arte.
- **La miniatura no evita la petición del arte final en la tirada.** Los huecos
  siguen montados con `v-show` mientras se lee el mazo, así que las cartas
  colocadas piden su arte final igualmente; ahí el ahorro es el WebP y el pintado
  inmediato con la miniatura. Dejar de montar la tirada hasta abrirla es un
  cambio de cuándo se pide, no de peso, y va en otro spec.

CSS de la capa (el orden del DOM —miniatura y después arte— es el orden de
pintado; `face-text` es estático y queda debajo de las dos):

```css
.card-thumb {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: inherit;
  pointer-events: none;
}

/* Carta grande: marcador suave; el escalado evita el halo del desenfoque */
.card .face .card-thumb { filter: blur(6px); transform: scale(1.05); }

/* Mazos `contain`: la miniatura respeta las bandas laterales */
.fit-contain .card-thumb { object-fit: contain; }
```

En la franja y en los huecos la miniatura va nítida (sin `filter`): a 240 px es
prácticamente el tamaño de pintado y el desenfoque solo restaría legibilidad.

### Nombres y archivos

- Convención de los assets versionados: `<base>.webp` para el arte final y
  `<base>.thumb.webp` para la miniatura, en la misma carpeta plana
  `decks/<id>/img/`.
- La carpeta plana es deliberada: `isSimpleFileName` prohíbe `/` y una subcarpeta
  `thumbs/` obligaría a relajar la regla de rutas.
- El repositorio versiona solo lo que la app sirve: los originales (PNG de
  `rws`, JPG de `marseille`) se conservan fuera del repo, en el archivo del
  autor, para poder regenerar los derivados.
- La miniatura debe conservar la proporción del arte final. La validación no
  puede comprobarlo (no inspecciona imágenes): es una regla de autoría.
- Los nombres de carta, `id` y descripciones no cambian; solo los valores de
  `image`, `thumbnail` y `backImage`.

### Pipeline de assets

Fuera de la app, una sola vez, con las herramientas del sistema (ImageMagick 7
en el ejemplo; `cwebp` vale igual). No se añade nada al repo que el runtime
necesite ejecutar:

```sh
# Arte final: 720 px de ancho, sin metadatos, calidad 82
magick public/decks/rws/img/major_00.png -resize 720x -strip -quality 82 public/decks/rws/img/major_00.webp
# Miniatura: 240 px de ancho, calidad 72
magick public/decks/rws/img/major_00.png -resize 240x -strip -quality 72 public/decks/rws/img/major_00.thumb.webp
```

En lote, sobre todos los PNG de carta. El dorso se convierte solo al arte final,
sin miniatura. Para `marseille` el mismo comando partiendo de `*.jpg`.

Actualización del `deck.json` (una sola vez, preservando el orden de claves y la
indentación de 2 espacios):

```py
# No forma parte de la app: script de migración puntual.
import json
path = 'public/decks/rws/deck.json'
with open(path, encoding='utf-8') as handle:
    deck = json.load(handle)
for card in deck['cards']:
    if 'image' in card:
        base = card['image'].rsplit('.', 1)[0]
        card['image'] = f'{base}.webp'
        card['thumbnail'] = f'{base}.thumb.webp'
if 'backImage' in deck:
    deck['backImage'] = deck['backImage'].rsplit('.', 1)[0] + '.webp'
with open(path, 'w', encoding='utf-8') as handle:
    json.dump(deck, handle, ensure_ascii=False, indent=2)
    handle.write('\n')
```

Verificación de que no quedan referencias colgando:

```sh
# Cada image/thumbnail declarado debe existir en disco
python3 - <<'EOF'
import json, pathlib
for deck_path in pathlib.Path('public/decks').glob('*/deck.json'):
    with open(deck_path, encoding='utf-8') as handle:
        deck = json.load(handle)
    base = deck_path.parent / 'img'
    refs = [c.get('image') for c in deck['cards']] + [c.get('thumbnail') for c in deck['cards']] + [deck.get('backImage')]
    missing = [r for r in refs if r and not (base / r).exists()]
    print(deck['id'], 'OK' if not missing else f'FALTAN: {missing}')
EOF
```

### Mazos afectados

| Mazo | Cambio |
| --- | --- |
| `rws` | PNG → WebP 720 px q82 + miniaturas 240 px q72; dorso a WebP; PNG retirados |
| `marseille` | JPG → WebP 720 px q82 + miniaturas; `imageFit: contain` intacto |
| `french` | sin arte: no cambia |
| `onboarding` | isla JSON sin `image`: no cambia |

## Plan de implementación

1. **Contrato y resolución.** `thumbnail` en `validateDeck`, `getCardThumbnailUrl`,
   mensaje de error y exportación al alcance de la plantilla. Prueba manual: un
   `deck.json` con una sola carta con `thumbnail` carga, el admin muestra el
   campo y una miniatura con `/` se rechaza con el mensaje esperado.
2. **Marcador y franja.** Añadir `.card-thumb`, `thumbUrl` y `thumbnailOnly` a
   `CardArt`, extender `collectMountedImageUrls` y cambiar la mini-carta de la
   franja a `thumbnailOnly`. Prueba manual: con la pestaña Red abierta, la franja
   solo pide miniaturas y el hueco de la tirada pide miniatura y arte final.
3. **Reencodificación de `rws`.** Convertir las 79 imágenes, actualizar
   `deck.json` y retirar los PNG. Prueba manual: las 78 cartas y el dorso se ven
   completos; ninguna cara cae al texto; el peso del directorio entra en
   presupuesto.
4. **Miniaturas y `marseille`.** Generar los `*.thumb.webp` de los dos mazos y
   convertir `marseille` a WebP. Prueba manual: la franja y la tirada muestran
   miniaturas nítidas; el mazo `contain` conserva sus bandas y no recorta.
5. **Verificación y documentación.** Ejecutar el chequeo de referencias, medir
   los presupuestos, revisar a ojo cuatro cartas (una boca arriba, una
   invertida, una de `marseille` y el dorso) y actualizar `KNOWLEDGE.md`,
   `AGENTS.md` y las notas de SPEC 12/37. Prueba manual: la matriz completa en
   HTTP y `file://`.

> **Nota de implementación:** los presupuestos se comprobaron con los
> originales reales: con `cwebp`, 720 px q82 y miniaturas 240 px q72 los
> superaban. Se ajustaron `rws` a 640 px q72 y miniaturas 160 px q68 (mediana
> 116.479 B, máximo 150.134 B, dorso 37.508 B; miniaturas máximo 15.606 B) y
> `marseille` conserva sus 293×567 q82 con miniaturas 140 px q65 (mediana
> 49.149 B, máximo 61.672 B, dorso 97.096 B; miniaturas máximo 15.682 B).
> `rws/img` queda en 9.798.970 B y `marseille/img` en 4.714.598 B. La app
> arranca por HTTP; `file://` no es viable desde SPEC 45 (módulos ES bloqueados
> por CORS), así que el criterio final se limita a HTTP. La verificación en
> Chromium cubrió peticiones de red, franja solo con miniatura, fallback al
> texto, admin y `fit-contain`; en headless `img.decode()` se quedaba colgado y
> se sustituyó por un stub solo en la prueba. 165 tests al cerrar.

## Criterios de aceptación

- [x] `thumbnail` es opcional y se valida como nombre de archivo simple; un
      valor con `/`, `\` o `..` produce el error esperado.
- [x] Una carta sin `thumbnail` usa su `image` como miniatura: la app no deriva
      nombres ni pide archivos inexistentes.
- [x] El elemento de la franja monta solo `*.thumb.webp` cuando el mazo declara
      miniatura; el arte final de esa misma carta puede aparecer por el hueco de
      la tirada, que es otro elemento.
- [x] La cima, la siguiente, las vistas previas y los huecos de la tirada
      muestran la miniatura y después el arte final, sin arte de otra carta
      (SPEC 43 intacto).
- [x] Una miniatura ausente o fallida deja el marcador de texto y no rompe la
      carta.
- [x] `decks/rws/img/` pesa ≤ 10 MB, la mediana por carta ≤ 120 KB, ninguna
      supera 160 KB y el dorso ≤ 120 KB.
- [x] Las miniaturas pesan ≤ 16 KB cada una y el conjunto ≤ 1,4 MB por mazo.
- [x] `marseille` queda en ≤ 7 MB (miniaturas incluidas) manteniendo
      `imageFit: contain`.
- [x] Ningún `image`, `thumbnail` o `backImage` declarado apunta a un archivo
      inexistente en los tres mazos.
- [x] El arte final sigue viéndose bien en las cuatro muestras revisadas y en la
      tirada con zoom máximo (el hueco usa arte final, no miniatura).
- [x] El mazo de onboarding, `french` y `?deck=` con un mazo externo siguen
      funcionando sin `thumbnail`.
- [x] El admin muestra los campos nuevos en su vista JSON de solo lectura.
- [x] `tarot:settings:v1` sigue siendo la única clave y no gana campos.
- [x] `AGENTS.md`, `KNOWLEDGE.md` (contrato y §11) y las notas de SPEC 12/37
      describen `thumbnail` y el uso por superficie.
- [x] La app arranca y funciona por HTTP sin errores de consola (solo el 404
      preexistente de `/favicon.ico`); `file://` no es viable desde SPEC 45.

## Pruebas manuales

| Caso | Resultado esperado |
| --- | --- |
| Arranque en frío con `rws` | Miniatura borrosa y enseguida el arte WebP; sin carta ajena |
| Cambiar a `marseille` | Bandas laterales de `contain` intactas; sin recorte |
| Abrir la tirada con 10 cartas boca arriba | Miniaturas nítidas al instante y arte final después |
| Red limitada a «Slow 4G» | Primero la miniatura; el arte final llega sin mover el layout |
| Zoom máximo en la tirada | El hueco se ve con el arte final, no pixelado |
| Pestaña Red con la franja visible | La franja pinta con `*.thumb.webp`; si hay cartas colocadas, los huecos piden además su arte final |
| Pestaña Red en el mazo | Dorso, cima, siguiente y vistas previas; ninguna carta de la tirada boca abajo |
| Carta invertida (SPEC 40/29) | La miniatura y el arte giran juntos; el marcador respeta la orientación |
| Renombrar una miniatura | Esa superficie cae al marcador de texto y luego al arte final |
| Renombrar un arte final | La miniatura se ve; el texto aparece si también falta |
| Mazo sin `thumbnail` (onboarding, `french`) | Caras de texto, sin peticiones de imagen |
| `?deck=marseille` | Carga con el contrato nuevo y muestra miniaturas |
| Admin → vista JSON del mazo | `thumbnail` visible y de solo lectura |
| Recargar tras leer | Sin claves nuevas en `localStorage` |

## Decisiones

- **Sí:** WebP como único formato (q82 a 720 px). Es universal en los
  navegadores objetivo, no necesita `<picture>` y lleva el mazo de 137 MB a
  ≤ 10 MB (~13×) y cada carta de ~1,8 MB a ~90 KB (~20×); AVIF queda como
  cambio de datos si algún día compensa.
- **Sí:** `thumbnail` opcional y explícito, en lugar de derivar `*.thumb.webp`:
  mantiene la regla de SPEC 12 de no adivinar archivos y no rompe mazos
  existentes.
- **Sí:** carpeta plana con el sufijo `.thumb` y no una subcarpeta: evita relajar
  `isSimpleFileName`.
- **Sí:** la franja monta solo la miniatura: es la superficie más pequeña y la
  que más elementos pinta (una por posición); ahí el arte final no aporta nada.
- **Sí:** el hueco de la tirada pide arte final además de la miniatura: el zoom
  puede pasar de 1:1 y el arte de 240 px se vería blando.
- **Sí:** miniatura borrosa solo en la carta grande, nítida en huecos y franja:
  el mismo archivo sirve de marcador suave en la cima y de arte en la miniatura.
- **Sí:** reencodificar o retirar los assets del árbol de trabajo: el objetivo es
  el peso que se sirve y se clona, no maquillar el `img`. Los originales quedan
  fuera del repo.
- **No:** miniaturas del dorso: una sola URL compartida, y se pinta a tamaño
  completo.
- **No:** conversión en el navegador ni toolchain: un paso de build contradice
  la arquitectura de un único `index.html` sin dependencias.
- **No:** reescribir el historial de git: no es un cambio de la app y complica
  cualquier clon existente.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Pérdida de calidad visible en la tirada con zoom | Los huecos usan el arte final; la miniatura es solo marcador |
| Referencias colgando tras renombrar archivos | El paso 5 ejecuta el chequeo `image`/`thumbnail`/`backImage` contra disco |
| Miniatura con proporción distinta al arte final | Regla de autoría (misma proporción) y revisión visual de las cuatro muestras |
| El `.git` no adelgaza aunque el árbol sí | Se documenta: el beneficio es el clon, el despliegue y el tráfico, no el historial |
| Un navegador sin WebP deja las caras en texto | Ningún navegador objetivo carece de WebP; si apareciera, SPEC 43 mantiene el marcador y se puede volver a `image` con formatos antiguos |
| El presupuesto no se alcanza con calidad aceptable | Bajar a 640 px o q78 antes de tocar la composición; el criterio es el peso, no un número de calidad |
| La paridad de calentado se rompe y se piden artes finales de la franja | el componente es la regla única (calienta `url` y `thumbUrl`) y el criterio lo verifica en la pestaña Red |
| El script de migración del `deck.json` reformatea el archivo | Se ejecuta una vez y el diff se revisa; el orden de claves se conserva |

## Lo que **no** está en este spec

- Build, dependencias nuevas de runtime o conversión en tiempo de ejecución.
- AVIF, `<picture>`, `srcset` o formatos por navegador.
- Caché propia, service worker o cabeceras HTTP.
- Miniaturas del dorso.
- Dejar de montar la tirada (`v-show`) mientras se lee el mazo: es un cambio de
  cuándo se pide, no de peso, y va aparte.
- Cambios en el contrato de tiradas, la persistencia o el flujo de la app.
- Reescritura del historial de git.
- Cambios en `imageFit`, la caja 8:13 o la composición de la carta.
- Pruebas automatizadas de los assets: la verificación es la matriz manual y
  los chequeos de arriba.

Cada uno de esos puntos, si llega, va en su propio spec.

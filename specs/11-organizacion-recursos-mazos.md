# SPEC 11 — Organización de los recursos de cada mazo

> **Estado:** Implementado
> **Depende de:** SPEC 09, SPEC 10
> **Fecha:** 2026-10-26
> **Objetivo:** Reunir la definición y las imágenes de cada mazo en `public/decks/[deckId]/`, con los metadatos en `deck.json` y las imágenes en `img/`, y ajustar la app a esa única ubicación.

## Por qué existe este spec

SPEC 09 separó los recursos del mazo en dos árboles: la definición en `public/decks/rws.json` y las imágenes en `public/img/decks/rws/`. Al añadir mazos, esa separación obliga a recordar dos rutas distintas y deja el mazo repartido por el proyecto. Reunir todo bajo `public/decks/[deckId]/` hace que un mazo sea una carpeta autocontenida: se copia, se versiona y se elimina como una unidad.

Este spec sustituye la ubicación definida en SPEC 09. SPEC 09 y SPEC 10 quedan como registro histórico y no se reescriben.

## Alcance

**In:**

- Mover la definición del mazo de `public/decks/rws.json` a `public/decks/rws/deck.json`, sin cambiar su contenido.
- Mover las imágenes de `public/img/decks/rws/*.png` a `public/decks/rws/img/*.png` (78 cartas, `back.png`, `back-02.png` y `back-03.png`).
- Eliminar `public/img/decks/` cuando quede vacío; eliminar `public/img/` si también queda vacío.
- Cargar la definición desde `decks/rws/deck.json` en `public/index.html`.
- Resolver el dorso y las caras desde `decks/[deckId]/img/[archivo]`.
- Alinear el mazo incrustado de respaldo (`AVAILABLE_DECKS`) con la nueva carpeta y con el mismo reverso que `deck.json` (`back-03.png`).
- Actualizar los comentarios de `public/index.html` que citan las rutas antiguas.
- Actualizar el resumen de arquitectura de `AGENTS.md` para describir la nueva organización.
- Auditar que no quedan referencias a `decks/rws.json` ni a `img/decks/` en el código.

**Fuera de alcance (para specs futuros):**

- Selector o administrador de mazos en la interfaz.
- Carga dinámica de varios mazos o descubrimiento automático de carpetas.
- Cambiar el formato de `deck.json`, sus campos o sus valores visibles.
- Eliminar `back.png`: se conserva, junto con `back-02.png`, aunque `deck.json` use `back-03.png`.
- Migrar usuarios o desplegues con la estructura antigua: no hay consumidores externos de la ruta.
- Cambiar el comportamiento de la app, los gestos, las tiradas o el administrador.
- Reescribir `README.md` o las specs 01–10.
- Traducir textos, nombres de cartas, posiciones o descripciones.

## Modelo de datos

No se añaden campos ni estructuras nuevas. Cambia solo la ubicación de los recursos y la forma de resolver sus URL.

```text
public/
├── index.html
└── decks/
    └── rws/
        ├── deck.json
        └── img/
            ├── back.png
            ├── back-02.png
            ├── back-03.png
            ├── major_00.png … major_21.png
            ├── cups_01.png … cups_14.png
            ├── pents_01.png … pents_14.png
            ├── swords_01.png … swords_14.png
            └── wands_01.png … wands_14.png
```

`public/decks/rws/deck.json` mantiene el formato de SPEC 09:

```json
{
  "id": "rws",
  "name": "Rider-Waite-Smith",
  "description": "El mazo clásico de 78 cartas de Rider-Waite-Smith.",
  "backImage": "back-03.png",
  "cards": [
    {
      "id": "major_00",
      "name": "0: EL LOCO",
      "description": "Carta de Arcano Mayor: 0: EL LOCO",
      "image": "major_00.png"
    }
  ]
}
```

Convenciones:

- `backImage` e `image` son nombres de archivo, no rutas. El código antepone `decks/[deckId]/img/`.
- La ruta de la definición es `decks/[deckId]/deck.json`, relativa a `public/index.html`.
- La ruta de cada imagen es `decks/[deckId]/img/[archivo]`, relativa a `public/index.html`.
- `getCardImageFilename` no cambia: sigue derivando `major_NN.png` y `[suit]_NN.png` cuando la carta no declara `image`.
- El mazo incrustado de `AVAILABLE_DECKS` conserva la misma forma y usa `backImage: 'back-03.png'`.
- `public/decks/rws/img/` contiene 81 archivos: 78 cartas y los tres reversos.

## Plan de implementación

1. **Mover las imágenes y ajustar las URL de imagen.** Mover con `git mv` los 81 PNG de `public/img/decks/rws/` a `public/decks/rws/img/`; eliminar `public/img/decks/` y `public/img/` si quedan vacíos. En `public/index.html`, cambiar el prefijo de `deckBackImage` y `getCardImageUrl` de `img/decks/${id}/` a `decks/${id}/img/`, y actualizar el comentario de `AVAILABLE_DECKS` que cita `public/img/decks/[id]/[archivo]`. Prueba manual: con la app servida por HTTP, la definición antigua `decks/rws.json` sigue cargando y todas las caras y el dorso se resuelven desde `decks/rws/img/` sin 404 en la pestaña Network.
2. **Mover la definición y ajustar el fetch.** Mover con `git mv` `public/decks/rws.json` a `public/decks/rws/deck.json` y cambiar el `fetch` a `decks/rws/deck.json`. Alinear `AVAILABLE_DECKS[0].backImage` a `back-03.png` y actualizar los comentarios que citan `rws.json`. Prueba manual: la pestaña Network muestra `decks/rws/deck.json` con 200; el mazo, las caras, el dorso, la franja y el administrador siguen funcionando; no hay errores en consola.
3. **Actualizar `AGENTS.md` y auditar.** Añadir al resumen de arquitectura que cada mazo vive en `public/decks/[deckId]/` con `deck.json` e `img/`, y que SPEC 11 sustituye la ubicación de SPEC 09. Ejecutar `node --check` sobre el `<script>` extraído y buscar `rws.json`, `img/decks` y `public/img/decks` en `public/index.html`, `AGENTS.md` y `public/decks/`. Prueba manual: recorrer la pantalla del mazo (cuatro gestos cardinales, esquinas, barajado), la pantalla de tiradas (zoom, pan, doble toque) y el administrador; repetir con `public/index.html` abierto por `file://` para confirmar el respaldo incrustado.

## Criterios de aceptación

- [ ] `public/decks/rws/deck.json` existe, es JSON válido y conserva `id`, `name`, `description`, `backImage` y las 78 cartas con sus `image`.
- [ ] `public/decks/rws/img/` contiene exactamente los 81 PNG esperados: 78 cartas, `back.png`, `back-02.png` y `back-03.png`.
- [ ] Ya no existen `public/decks/rws.json` ni `public/img/decks/rws/`; `public/img/` se elimina si queda vacío.
- [ ] `public/index.html` carga la definición desde `decks/rws/deck.json`.
- [ ] `public/index.html` resuelve el dorso y las caras desde `decks/[deckId]/img/[archivo]`.
- [ ] No queda ninguna referencia a `decks/rws.json` ni a `img/decks/` en `public/index.html`; las menciones en specs 09 y 10 son históricas y no cuentan.
- [ ] `AVAILABLE_DECKS[0]` apunta a la carpeta `rws` y usa `backImage: 'back-03.png'`, igual que `deck.json`.
- [ ] Servida por HTTP, la app no produce 404 de imágenes ni de `deck.json`, y la consola queda limpia.
- [ ] Abierta por `file://`, la app usa el mazo incrustado y las imágenes se ven desde la nueva carpeta.
- [ ] Si se renombra temporalmente un PNG, la carta muestra el fallback de texto/gradiente sin romperse.
- [ ] Las 78 cartas resuelven a un archivo existente en `public/decks/rws/img/`.
- [ ] `AGENTS.md` describe la organización `public/decks/[deckId]/deck.json` + `img/` y menciona SPEC 11.
- [ ] Los gestos de la pantalla del mazo, el barajado, la pantalla de tiradas y el administrador funcionan igual que antes.
- [ ] No cambian el comportamiento, los textos de UI, los nombres de cartas, los identificadores ni el formato de `deck.json`.
- [ ] No cambian `README.md`, las specs 01–10 ni `specs/.spec-config.yml`.

## Decisiones

- **Sí:** `backImage` e `image` guardan solo el nombre de archivo. El código compone la ruta y se evita duplicar `img/` dentro de los datos.
- **Sí:** corte limpio, sin fallback a `decks/rws.json` ni a `img/decks/`. No hay usuarios externos y una sola ubicación elimina la ambigüedad.
- **Sí:** regla `public/decks/[deckId]/deck.json` + `public/decks/[deckId]/img/` para cualquier mazo, no solo `rws`. El futuro administrador de mazos reutiliza la convención.
- **Sí:** mover las imágenes y limpiar `public/img/` dentro de este spec. Dejar restos haría convivir dos estructuras y permitiría que una imagen vieja oculte un fallo de ruta.
- **Sí:** conservar el mazo incrustado de `AVAILABLE_DECKS` como respaldo cuando `fetch` falla (por ejemplo, con `file://`), pero alineado con la nueva carpeta y con el reverso `back-03.png`.
- **Sí:** mantener `getCardImageFilename` como derivación de nombres. La reorganización no toca la lógica de nombres de archivo.
- **Sí:** conservar `back.png`, `back-02.png` y `back-03.png`. `back-03.png` es el reverso por defecto, pero los otros dos siguen siendo recursos válidos.
- **No:** descubrir mazos automáticamente recorriendo `public/decks/`. Requiere un índice o un servidor y pertenece al futuro administrador.
- **No:** reescribir SPEC 09 ni SPEC 10. Son registro histórico; este spec documenta el cambio de ubicación.
- **No:** cambiar el formato de `deck.json` para incluir rutas completas o una versión. Los campos actuales ya alcanzan.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `fetch` falla al abrir `public/index.html` por `file://` y el mazo no se actualiza desde `deck.json` | El mazo incrustado sigue siendo el respaldo; las imágenes se cargan igual porque son rutas relativas del HTML. Se verifica explícitamente en el paso 3. |
| Queda alguna imagen en `public/img/decks/rws/` y la app parece funcionar por la ruta vieja | Auditar que `public/img/` no exista y que `public/decks/rws/img/` tenga los 81 archivos. |
| El árbol de trabajo ya contiene el movimiento sin commitear (imágenes nuevas sin seguimiento y antiguas borradas) | Al implementar, comprobar el inventario antes de mover: 78 cartas más `back.png`, `back-02.png` y `back-03.png`; usar `git add` para registrar el resultado. |
| Un nombre de archivo de `deck.json` no coincide con el PNG movido y la carta cae al fallback | Verificar que las 78 cartas resuelven a un archivo existente y revisar la pestaña Network. |
| El respaldo incrustado usa un reverso distinto de `deck.json` y el dorso cambia según cómo se abra la app | Alinear `AVAILABLE_DECKS[0].backImage` con `back-03.png` en el paso 2. |
| El `git mv` de binarios se mezcla con el cambio de código y dificulta revisar el diff | Separar los commits por paso: imágenes y URL, definición y fetch, documentación y auditoría. |

## Lo que **no** está en este spec

- Selector, editor o importador de mazos.
- Descubrimiento automático de carpetas de mazos.
- Cambios en el formato o en los valores de `deck.json`.
- Borrar los reversos existentes o introducir un selector de reverso.
- Migración de la estructura antigua.
- Cambios de comportamiento, gestos, tiradas o administrador.
- Reescritura de `README.md` o de las specs 01–10.
- Traducción de textos, nombres de cartas, posiciones o descripciones.
- Toolchain, tests automatizados, bundler o scripts permanentes.

Cada uno de esos puntos, si llega, va en su propio spec.

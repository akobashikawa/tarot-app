# SPEC 37 — Superficies por pantalla

> **Estado:** Implementado
> **Depende de:** SPEC 24, SPEC 35
> **Fecha:** 2026-12-07
> **Objetivo:** Dar a la tirada y al administrador una superficie propia con el
> color de su grupo, mantener el mazo neutro y neutralizar el dorso de la
> carta, con tokens ajustables.

SPEC 36 queda reservada para el barajado sostenido (referencias de SPEC 32/33).

> **Nota (SPEC 44):** el reencodado de `rws` y `marseille` a WebP y la capa de
> marcador `.card-thumb` no cambian las superficies ni los tonos; el dorso
> conserva su imagen y sus colores neutros (ahora `back-03.webp` y
> `cardback.webp`). Las miniaturas solo añaden el marcador previo al arte final
> en las superficies ya existentes.

## Por qué existe este spec

SPEC 35 dio color a los comandos: morado para lo relacionado con la tirada,
dorado para el orden del mazo, rojo para el reset y turquesa para el
administrador. Ese color vive hoy solo en el feedback efímero. Al dar a la
pantalla de tirada su morado y al administrador su cian, **el destello deja de
ser un adorno y pasa a previsualizar el color de la pantalla de destino**: el
cuadrante ↖ anuncia una tirada morada y ↗ (o el botón «⚙ Admin») un
administrador cian.

El mazo se queda neutro: es la pantalla base, el arte de la carta manda y el
dorado ya significa «orden del mazo», no «destino». Al quedar la base neutra,
el dorso azulado de la carta chirría: su azul no es el dorado del mazo ni el
color de ninguna pantalla.

## Alcance

**In:**

- Tokens `--surface-*` en `:root`, junto a los `--tone-*` de SPEC 35, con un
  único `--surface-base` neutro.
- `body, html` usan `--surface-deck` (plano, sin degradado).
- `.spreads-screen` usa un degradado radial morado centrado que termina en
  `--surface-base`, nunca en negro.
- `.admin-screen` usa el mismo degradado centrado en cian, con la misma
  geometría que la tirada, terminando también en `--surface-base`.
- `.card .back` y `.spreads-screen .slot .placed-card .back`: borde y degradado
  de respaldo neutros en lugar del azul actual; la imagen del dorso no cambia.
- Eliminar las declaraciones `background` duplicadas (la línea muerta
  `background: #1a1a24` delante del degradado) y actualizar los comentarios.
- Actualizar `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.

**Fuera de alcance:**

- Teñir o difuminar los paneles de descripción y las franjas: siguen neutros
  (posible spec futura si al verlo se quedan despegados).
- Cambiar los tonos de feedback, la ayuda o el mapa de zonas (SPEC 34/35).
- Cambiar la cara de la carta, la imagen del dorso o su `imageFit`.
- Modo claro, `prefers-color-scheme` o temas alternativos.
- Persistir superficies o exponerlas en «Ajustes».
- Cambiar `tarot:settings:v1`, los contratos JSON o `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

## Modelo de datos

```css
:root {
  /* Superficies por pantalla (SPEC 37): un color por contexto, separado de
     los tonos de feedback. Ajustar solo estos valores para experimentar. */
  --surface-base:    #1a1a24;  /* base neutra de la app y final de los degradados */
  --surface-deck:    var(--surface-base);
  --surface-spreads: radial-gradient(circle, #2c0053 0%, var(--surface-base) 100%); /* morado */
  --surface-admin:   radial-gradient(circle, #004253 0%, var(--surface-base) 100%); /* cian */
}
```

```css
body, html {
  background: var(--surface-deck);
}

.spreads-screen {
  background: var(--surface-spreads); /* opaca: tapa la pantalla del mazo */
}

.admin-screen {
  background: var(--surface-admin);   /* opaca: tapa la pantalla de tiradas */
}
```

Dorso neutro, en el mazo y en la carta colocada:

```css
.card .back,
.spreads-screen .slot .placed-card .back {
  background: linear-gradient(135deg, #2c2c36 0%, #16161e 100%);
  border: 2px solid #5c5c68;
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.3);
}
```

Los centros (`#2c0053`, `#004253`) son los valores de la exploración previa;
el contrato es la estructura: degradado radial centrado, misma geometría para
tirada y admin, final en `--surface-base`.

## Comportamiento

### Mazo

- Fondo plano `--surface-deck` (`#1a1a24`), sin degradado. Es la pantalla base.
- El dorso de la carta tiene borde y respaldo neutros (`#5c5c68` / grises); la
  imagen del dorso y su patrón no cambian.
- La silueta de la carta se mantiene porque el borde neutro es más claro que
  la base.

### Tirada

- Fondo con degradado radial morado centrado en la pantalla; el borde de la
  vista termina en `--surface-base`, no en negro.
- El degradado queda detrás del lienzo de la tirada; los huecos, las cartas y
  la franja no cambian.
- Los paneles de descripción y los botones siguen con su fondo neutro; al
  terminar el degradado en la base, en los bordes se integran en vez de flotar
  sobre negro.
- El destello del cuadrante ↖ (morado) previsualiza este fondo al volver al
  mazo.

### Administrador

- Misma geometría centrada que la tirada, en cian, terminando en
  `--surface-base`.
- La superficie es fija respecto a la pantalla: el contenido hace scroll
  encima y el degradado no se desplaza.
- Las filas, pestañas, campos y JSON conservan su contraste; el activo sigue
  en dorado.
- El destello del cuadrante ↗ y del botón «⚙ Admin» (cian) previsualizan este
  fondo.

### Tokens

- Cambiar `--surface-spreads` o `--surface-admin` cambia la superficie sin
  tocar componentes.
- `--surface-base` es el final de ambos degradados y el fondo del mazo;
  cambiarlo mueve la base de toda la app.
- Los `--tone-*` de SPEC 35 no se tocan.

## Plan de implementación

1. **Tokens y mazo.** Añadir `--surface-*` a `:root`; sustituir el
   `background-color` de `body, html` por `background: var(--surface-deck)`.
   Prueba manual: el mazo sigue exactamente igual, sin degradado.
2. **Tirada y admin.** Sustituir los `background` planos por los degradados de
   los tokens y borrar las líneas muertas. Prueba manual: tirada morada y admin
   cian, ambos centrados y terminando en la base; el contenido sigue legible.
3. **Dorso neutro.** Cambiar borde y degradado de respaldo en `.card .back` y en
   el dorso de la carta colocada. Prueba manual: sin azul en el mazo ni en la
   tirada; la imagen del dorso no cambia y la silueta se ve sobre la base.
4. **Documentación.** `README.md`, `AGENTS.md`, `KNOWLEDGE.md` y `PLAN.md`.
5. **Verificación.** Capturas 390×844 y escritorio de las tres pantallas con
   carta boca arriba, paneles visibles y una carta colocada; comprobar banding
   en móvil real si es posible.

## Criterios de aceptación

- [x] El mazo usa `--surface-deck` plano, sin degradado.
- [x] La tirada tiene un degradado radial morado centrado.
- [x] El administrador tiene un degradado radial cian con la misma geometría
      centrada que la tirada.
- [x] Ambos degradados terminan en `--surface-base`, no en negro.
- [x] El dorso de la carta del mazo y el de la carta colocada son neutros: sin
      borde ni respaldo azul.
- [x] La imagen del dorso no cambia.
- [x] Cambiar `--surface-spreads`, `--surface-admin` o `--surface-base` cambia
      la superficie sin tocar componentes.
- [x] Los tonos de feedback, la ayuda y el mapa de zonas no cambian.
- [x] Texto, botones, pestañas, filas activas y paneles siguen legibles en las
      tres pantallas.
- [x] No queda ninguna declaración `background` duplicada ni muerta en las
      reglas tocadas.
- [x] `tarot:settings:v1`, los contratos JSON y `specs/.spec-config.yml` no
      cambian.
- [x] HTTP y `file://` arrancan sin errores de JavaScript.

## Decisiones

- **Sí:** mazo neutro; es la pantalla base y el arte de la carta manda.
- **Sí:** solo las pantallas de destino llevan el color de su grupo: tirada
  morada y admin cian.
- **Sí:** misma geometría centrada para tirada y admin; se leen como una
  familia y el color es lo único que cambia.
- **Sí:** el degradado termina en `--surface-base`, no en negro; así los
  paneles neutros se integran en los bordes.
- **Sí:** dorso neutro; el azul no pertenece a ningún grupo y choca con la base
  neutra.
- **Sí:** superficies y tonos son escalas separadas: los tonos son feedback
  efímero (alfa alta) y las superficies son contexto (alfa baja, degradado).
- **No:** teñir los paneles de descripción en esta spec.
- **No:** tocar la imagen del dorso, la cara de la carta o el `imageFit`.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Banding del radial en OLED/móvil | Comprobar en un teléfono real; si aparece, reducir el rango del degradado o añadir ruido en una spec posterior. |
| Los paneles neutros se despegan en el centro teñido | El final en `--surface-base` ya reduce el contraste en los bordes; si aún molesta, se tintan en otra spec. |
| El dorso neutro se pierde sobre la base neutra | El borde `#5c5c68` es más claro que `#1a1a24`; comprobar la silueta en móvil. |
| El degradado del admin parece cabecera al hacer scroll | La superficie es fija respecto a la pantalla; comprobar con contenido largo y ajustar el centro solo si es necesario. |
| Cambiar un token de superficie afecte a otra pantalla | Cada pantalla consume su token; `--surface-base` es el único compartido, y es intencional. |
| El cian del admin se confunda con el turquesa del tono | Son la misma familia: la superficie es una versión oscura; el tono sigue siendo el destello. |

## Lo que **no** está en este spec

- Los tonos de feedback y la ayuda (SPEC 35).
- La forma, el umbral y las capas del feedback (SPEC 24).
- Las zonas y teclas (SPEC 34).
- El contenido, el ciclo y el aspecto de las descripciones (SPEC 17, 22, 28).
- Modo claro, temas y `prefers-color-scheme`.
- Persistencia, contratos JSON y `specs/.spec-config.yml`.
- Eventos, bus, store, colas FIFO o tests automatizados.

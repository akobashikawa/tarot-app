# SPEC 03 — La tirada y el gesto hacia arriba

> **Estado:** Implementado
> **Depende de:** SPEC 02
> **Fecha:** 2026-09-26
> **Objetivo:** Construir la tirada activa de 3 posiciones (PRESENTE, PASADO, FUTURO) como secuencia de posiciones con carta y ubicación relativa a la tirada, con su vista reducida superpuesta en la misma pantalla del mazo, y el gesto hacia arriba que coloca la carta de la cima —con la cara si está boca arriba o el dorso si está boca abajo— en la posición activa, que avanza hasta completar la tirada.

## Por qué existe este spec

La tirada es la segunda estructura central del `README.md` (tras el mazo) y el gesto arriba es el primer gesto vertical. Introduce el concepto de posición con ubicación relativa, que será la base de la pantalla completa de la tirada. Conviene validar estructura y gesto en una vista reducida sobre la pantalla del mazo, antes de que exista el sistema de ventanas flotantes.

## Alcance

**In:**

- La tirada como estructura de datos: secuencia ordenada de posiciones que pueden contener cartas; cada posición con nombre, ubicación (coordenadas) y carta (`null` = hueco vacío).
- La ubicación de la tirada es absoluta en la vista; la de cada posición es relativa a la de la tirada, en unidades de anchos de hueco.
- Tirada activa fijada en el código: 3 posiciones en fila: 1: PRESENTE, 2: PASADO, 3: FUTURO.
- Vista reducida de la tirada en la misma pantalla del mazo: franja fija superior superpuesta (como la zona de coordenadas inferior), con los 3 huecos (cartas 8:13 en miniatura), la etiqueta de cada posición y la posición activa resaltada.
- Al inicio la posición activa es la 1 (PRESENTE) y recibe la carta de la cima del mazo al completar el gesto arriba.
- Gesto arriba: al soltar pasado el umbral (25% de la altura de la carta), la cima se coloca en la posición activa con la cara si estaba boca arriba o el dorso si estaba boca abajo.
- La carta colocada se elimina del mazo (el mazo encoge); la siguiente carta ocupa la cima con el dorso.
- La cima sale de pantalla por arriba al completar el gesto (como salía por la izquierda en SPEC 02) y aparece ya colocada en su hueco.
- Tras cada colocación, la posición activa pasa a la primera posición sin carta; al llenar la 3, la tirada queda completa y el gesto arriba se ignora (los gestos horizontales siguen funcionando).
- Vista previa durante el arrastre: la cima acompaña al puntero también hacia arriba (espejo de SPEC 02); al soltar antes del umbral regresa animada al centro.
- Arrastre diagonal que supera ambos umbrales: gana el eje con mayor desplazamiento normalizado; empate exacto gana el vertical.
- La zona de coordenadas muestra, junto a coordenadas y cima, el estado de la tirada: `[1: —, 2: EL LOCO, 3: —]` (guión largo para hueco vacío).

**Fuera de alcance (para specs futuros):**

- Gesto abajo (colocar siempre boca arriba) y barajado por presión larga.
- Gestos hacia esquinas y bordes e iluminación del borde hacia el lado del gesto.
- Pantalla completa de la tirada del README (zoom, scroll) y sistema de ventanas flotantes.
- Administrador: crear/copiar/editar tiradas y seleccionar la tirada activa; otras tiradas además de la de 3 posiciones.
- Editar, recolocar o vaciar cartas ya colocadas; reset de la tirada al completarla.
- Interacción con los huecos de la vista reducida (tap, arrastre).
- Persistencia entre sesiones (nada se guarda).
- Cualquier cambio en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Tirada activa: secuencia de posiciones que pueden contener cartas.
// La ubicación de la tirada es absoluta (en la vista) y la de cada
// posición relativa a la de la tirada, en anchos de hueco.
const TIRADA_TIEMPO = {
  nombre: 'PRESENTE-PASADO-FUTURO',
  // Absoluta: la tirada queda centrada en la franja superior de la vista
  ubicacion: { x: 0, y: 0 },
  posiciones: [
    { nombre: 'PRESENTE', ubicacion: { x:  0.0, y: 0 }, carta: null }, // centro
    { nombre: 'PASADO',   ubicacion: { x: -1.1, y: 0 }, carta: null }, // izquierda
    { nombre: 'FUTURO',   ubicacion: { x:  1.1, y: 0 }, carta: null }, // derecha
  ],
};

// Carta colocada en una posición: nombre + orientación con la que se
// colocó; posiciones[i].carta === null es un hueco vacío.
// Ej.: { nombre: 'I: EL MAGO', bocaArriba: true }

const tirada = ref(copiar(TIRADA_TIEMPO)); // copia reactiva; carta se llena al colocar
// La posición activa es la primera sin carta; null cuando la tirada está completa
const posicionActiva = computed(() =>
  tirada.value.posiciones.find(p => p.carta === null) ?? null);
```

Convenciones:

- La ubicación de cada posición es relativa a la de la tirada, en anchos de hueco: `x: -1.1` queda 1.1 huecos a la izquierda del centro de la tirada.
- Colocación: `posicionActiva.carta = { nombre: mazo.shift(), bocaArriba }`; la carta sale del mazo (no pasa al fondo).
- Umbral vertical: `altoCarta * 0.25` px, con `altoCarta` medido del elemento de la cima.
- Gesto arriba al soltar: `posY <= -umbralVertical` y, si también se supera el umbral horizontal, `|posY| / umbralVertical >= |posX| / umbral` (eje dominante; empate exacto gana el vertical).
- Tras colocar, `bocaArriba = false`: la nueva cima aparece con el dorso (como al avanzar en SPEC 02).

## Plan de implementación

1. **Modelo de la tirada y franja superior.** Definir `TIRADA_TIEMPO`, `tirada` (copia reactiva) y `posicionActiva` (primera sin carta); añadir la franja fija superior con los 3 huecos vacíos en fila (cartas 8:13 en miniatura), etiqueta de cada posición y resaltado de la activa. Prueba manual: abrir `public/index.html` y ver la franja con los 3 huecos vacíos, etiquetas PRESENTE/PASADO/FUTURO y la posición 1 resaltada; sin errores en consola.
2. **Gesto arriba y colocación.** Medir `altoCarta` (como `anchoCarta`) y añadir en el `end` de Interact.js la rama del gesto arriba (eje dominante frente a los horizontales): `posicionActiva.carta = { nombre: mazo.shift(), bocaArriba }`, `bocaArriba = false` y salida de la cima hacia arriba (generalizar `salidaX` a `salida = { x, y }` con `y = -(window.innerHeight + altoCarta)`); el hueco activo se llena con la mini carta colocada (dorso o cara con su nombre). Prueba manual: colocar las 3 cartas con ratón y táctil; el mazo encoge de 78 a 75 y cada hueco muestra su carta con la orientación correcta.
3. **Vista previa vertical.** Durante el arrastre, la cima acompaña también el movimiento hacia arriba del puntero (`translate` combinado con el deslizamiento/giro existentes); al soltar antes del umbral regresa animada al centro. Prueba manual: arrastres cortos hacia arriba regresan sin colocar; un arrastre diagonal completa solo el gesto del eje dominante.
4. **Tirada completa y estado en la zona inferior.** Con `posicionActiva === null`: sin resaltado y el gesto arriba se ignora (la cima regresa sin colocar); la zona de coordenadas añade el estado de la tirada: `[1: —, 2: EL LOCO, 3: —]`. Prueba manual: completar la tirada, intentar colocar de nuevo (no coloca) y seguir navegando el mazo con izquierda/derecha.

## Criterios de aceptación

- [x] Al abrir `public/index.html`, la franja superior muestra 3 huecos en fila con las etiquetas PRESENTE, PASADO y FUTURO, y la posición 1 resaltada.
- [x] Al inicio, la posición activa es la 1 (PRESENTE).
- [x] Deslizar el puntero hacia arriba más del 25% de la altura de la carta coloca la cima en la posición activa: cara si estaba boca arriba, dorso si estaba boca abajo.
- [x] La carta colocada se elimina del mazo: el mazo encoge (78 → 77 tras la primera colocación) y la nueva cima aparece con el dorso.
- [x] Al completar el gesto, la cima sale de pantalla por arriba (no regresa con el puntero) y el dorso de la siguiente queda visible bajo ella.
- [x] La posición activa avanza solo al colocar una carta (1 → 2 → 3); un gesto fallido no la mueve.
- [x] Al llenarse un hueco, muestra la carta colocada en miniatura 8:13: el dorso o la cara con su nombre, según la orientación con la que se colocó.
- [x] Al llenar la posición 3, la tirada queda completa: desaparece el resaltado y el gesto arriba se ignora (nada se coloca).
- [x] Los gestos izquierda/derecha de SPEC 02 siguen funcionando igual, con la tirada completa o incompleta.
- [x] En un arrastre diagonal que supera ambos umbrales, gana el eje con mayor desplazamiento normalizado.
- [x] Al soltar antes del umbral, la cima regresa animada al centro y el puntero a (0, 0).
- [x] Durante el arrastre hacia arriba, la cima acompaña al puntero.
- [x] La zona de coordenadas muestra coordenadas, cima y estado de la tirada: p. ej. «(0, 0) · I: EL MAGO · [1: —, 2: EL LOCO, 3: —]».
- [x] En móvil, el gesto no hace scroll de la página (`touch-action: none`).
- [x] No hay errores en la consola del navegador.
- [x] Identificadores, comentarios y UI en español.

## Decisiones

- **Sí:** la tirada como secuencia de posiciones con carta; ubicación de la tirada absoluta y la de cada posición relativa a ella (decisión del usuario).
- **Sí:** unidades de anchos de hueco para las ubicaciones relativas (decisión del usuario). Escalan solos con el tamaño del hueco y la pantalla. **No:** píxeles: habría que recalcularlos al redimensionar.
- **Sí:** vista reducida en la misma pantalla del mazo, como franja fija superior superpuesta (decisiones del usuario), igual que la zona de coordenadas inferior. **No:** ventana/pantalla separada del README: el sistema de ventanas aún no existe y merece spec propio.
- **Sí:** la carta colocada se elimina del mazo (decisión del usuario). **No:** pasarla al fondo como el gesto izquierda: permitiría repetir cartas en la tirada.
- **Sí:** al completar la tirada el gesto arriba se ignora (decisión del usuario). **No:** reset de la tirada ni rotación sobre las posiciones.
- **Sí:** solo el gesto arriba en este spec (decisión del usuario). **No:** gesto abajo (colocar siempre boca arriba): spec propio si llega.
- **Sí:** espejo de SPEC 02 para umbral (25% de la altura), vista previa y salida de pantalla (por arriba) con aparición en el hueco (decisiones del usuario).
- **Sí:** eje dominante en arrastres diagonales por desplazamiento normalizado; empate exacto gana el vertical (decisión del usuario).
- **Sí:** nueva cima con el dorso tras colocar. Coherente con el avance en SPEC 02.
- **Sí:** posición activa = primera posición sin carta. Sin estado extra que pueda desincronizarse; `null` = tirada completa.
- **Sí:** la zona de coordenadas añade el estado de la tirada `[1: —, 2: EL LOCO, 3: —]` con guión largo para hueco vacío (formato del usuario).
- **Sí:** tirada de 3 posiciones fijada en el código, en el orden dado por el usuario (1: PRESENTE, 2: PASADO, 3: FUTURO). La selección y creación de tiradas es del administrador.

**Durante la implementación:**

- **Sí:** cada hueco muestra su número de orden centrado como fondo, en tono tenue; la carta colocada lo cubre al llenarse (petición del usuario durante el Paso 1).
- **Sí:** reparto en la fila ajustado (petición del usuario durante el Paso 1): PRESENTE (orden 1) al centro, PASADO (orden 2) a la izquierda y FUTURO (orden 3) a la derecha. El orden de colocación del array no cambia (1: PRESENTE, 2: PASADO, 3: FUTURO).

**Nota (reemplazo posterior por SPEC 04):** la regla de arrastre diagonal de este spec —gana el eje con mayor desplazamiento normalizado, empate exacto gana el vertical— queda absorbida por el modelo de dirección de SPEC 04: un empate exacto (razón 1 ≥ 0.5) es dirección hacia esquina y al soltar no completa ningún gesto de carta. El resto del spec se mantiene.

## Qué **no** está en este spec

- Gesto abajo, barajado por presión larga, gestos hacia esquinas/bordes e iluminación de bordes.
- Pantalla completa de la tirada (zoom/scroll) y sistema de ventanas flotantes.
- Administrador, otras tiradas, edición/recolocación de cartas colocadas y reset de la tirada.
- Persistencia entre sesiones.

Cada uno de esos puntos, si llega, va en su propio spec.

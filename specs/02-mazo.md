# SPEC 02 — El mazo y los gestos horizontales

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-09-26
> **Objetivo:** Construir el mazo de 78 cartas y los dos gestos horizontales sobre la pantalla de SPEC 01: deslizar a la izquierda avanza a la siguiente carta (que sale con el dorso) y deslizar a la derecha voltea la carta entre dorso y cara con animación 3D.

> **Nota (SPEC 26):** izquierda y derecha conservan la orientación de cada
> carta; el mazo ya no tiene un modo global de caras/dorsos y la derecha
> entra desde la izquierda.

## Por qué existe este spec

SPEC 01 dejó la carta como fondo estático. Este spec introduce el mazo como estructura de datos y la mecánica central de la pantalla del mazo del `README.md`: los deslizamientos horizontales. Conviene validarla antes de los gestos verticales (tirada) y el barajado, que se apoyan sobre el mismo modelo.

## Alcance

**In:**

- El mazo como estructura de datos: 78 cartas, 22 arcanos mayores + 4 palos × 14 (1–10, PAJE, CABALLO, REINA, REY), con los nombres exactos del modelo de datos.
- Cara de la carta: texto centrado con el nombre de la carta (p. ej. «0: EL LOCO», «I: EL MAGO», «ESPADAS 1», «OROS REY»). El dorso se mantiene como en SPEC 01.
- La pantalla muestra el dorso de la carta en la cima del mazo, centrada, 8:13.
- Gesto izquierda: al soltar pasado el umbral, la cima sigue su camino hacia afuera por la izquierda hasta desaparecer (pasa al fondo del mazo, que no se ve) y la siguiente ocupa la cima, siempre con el dorso. Ciclo infinito: tras la última carta vuelve a la primera.
- Gesto derecha: alterna entre dorso y cara con animación de volteo 3D sobre el eje vertical.
- El puntero sigue siendo el único elemento arrastrable (ratón y táctil, Interact.js); la carta acompaña el movimiento horizontal del puntero durante el arrastre (se desliza a la izquierda, se va volteando a la derecha).
- Umbral del gesto: 25% del ancho de la carta, medido sobre el desplazamiento horizontal del puntero.
- Al soltar antes del umbral, la carta regresa animada a su estado (dorso, centro) y el puntero vuelve al centro como en SPEC 01.
- Al deslizar a la izquierda, el dorso de la carta siguiente (`mazo[1]`) se asoma bajo la cima que acompaña al puntero; en reposo queda oculta bajo la cima.
- La zona de coordenadas de SPEC 01 se mantiene y muestra, junto a las coordenadas, el nombre de la carta en la cima del mazo.

**Fuera de alcance (para specs futuros):**

- Gestos hacia arriba/abajo (colocar cartas en la tirada).
- Barajado por presión larga.
- Iluminación del borde hacia el lado del gesto.
- Información contextual (significado de la carta, descripción del mazo).
- Subconjuntos configurables del mazo (arcanos mayores, personalizados) y administrador.
- Cualquier cambio en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Nombres de las 78 cartas; la cara muestra el nombre como texto centrado
const NOMBRES_MAYORES = [
  '0: EL LOCO', 'I: EL MAGO', 'II: LA SACERDOTISA', 'III: LA EMPERATRIZ',
  'IV: EL EMPERADOR', 'V: EL SUMO SACERDOTE', 'VI: LOS ENAMORADOS', 'VII: EL CARRO',
  'VIII: LA JUSTICIA', 'IX: EL ERMITAÑO', 'X: LA RUEDA DE LA FORTUNA',
  'XI: LA FUERZA', 'XII: EL COLGADO', 'XIII: LA MUERTE', 'XIV: LA TEMPLANZA',
  'XV: EL DIABLO', 'XVI: LA TORRE', 'XVII: LA ESTRELLA', 'XVIII: LA LUNA',
  'XIX: EL SOL', 'XX: EL JUICIO', 'XXI: EL MUNDO',
];
const PALOS = ['ESPADAS', 'BASTOS', 'COPAS', 'OROS'];
const NUMEROS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10',
                 'PAJE', 'CABALLO', 'REINA', 'REY'];
const MAZO = []; // 22 mayores + 4 × 14 menores: 'ESPADAS 1' … 'OROS REY'

// Estado del mazo; la cima es mazo[0]
const mazo = ref([]); // copia de MAZO; izquierda: mazo.push(mazo.shift())
const bocaArriba = ref(false); // ¿se muestra la cara de la carta en la cima?
// posX / posY del puntero se reutilizan de SPEC 01
```

Convenciones:

- La cima del mazo es siempre `mazo[0]`; avanzar mueve la cima al fondo (`push(shift())`), lo que hace el ciclo infinito.
- Umbral del gesto: `anchoCarta * 0.25` en píxeles, calculado del tamaño real de la carta.
- Gesto completado al soltar: `posX <= -umbral` (izquierda) o `posX >= umbral` (derecha).

## Plan de implementación

1. Definir `NOMBRES_MAYORES`, `PALOS`, `NUMEROS`, `MAZO` (78 nombres) y el estado `mazo`/`bocaArriba`; renderizar la cima con el dorso actual (sin cambios visuales respecto a SPEC 01). Prueba manual: abrir `public/index.html`, la pantalla se ve igual que SPEC 01 y sin errores en consola.
2. Estructura de carta con dos caras (`.dorso` y `.cara` con `cima.nombre` centrado) en un contenedor con `transform-style: preserve-3d` y volteo por `rotateY` controlado por `bocaArriba` (transición 3D). Prueba manual: alternar `bocaArriba` temporalmente desde la consola y ver el volteo.
3. Lógica de gestos en el `end` de Interact.js: `posX <= -umbral` → `mazo.push(mazo.shift())` y `bocaArriba = false`; `posX >= umbral` → `bocaArriba = !bocaArriba`; el puntero regresa a (0, 0) como en SPEC 01. Prueba manual: completar ambos gestos con ratón y táctil; avanzar 78 veces y comprobar el ciclo.
4. Vista previa durante el arrastre: la carta acompaña al puntero (deslizamiento horizontal a la izquierda, rotación progresiva hacia la cara a la derecha); al soltar antes del umbral, animación de regreso al estado de reposo. Prueba manual: arrastres cortos no completan el gesto y todo regresa animado; arrastres largos lo completan.

## Criterios de aceptación

- [x] El mazo contiene exactamente 78 nombres: 22 mayores + 4 palos × 14 (1–10, PAJE, CABALLO, REINA, REY).
- [x] Al abrir `public/index.html`, se ve el dorso de la cima centrado, 8:13, igual que en SPEC 01.
- [x] Deslizar el puntero a la izquierda más del 25% del ancho: la cima pasa al fondo y la siguiente aparece con su dorso.
- [x] Tras la última carta del mazo, la primera vuelve a ocupar la cima (ciclo infinito).
- [x] Deslizar a la derecha más del 25%: la carta se voltea 3D y muestra su cara con el texto centrado (p. ej. «I: EL MAGO»).
- [x] Con la carta boca arriba, deslizar de nuevo a la derecha la devuelve al dorso.
- [x] Al completar el gesto izquierda, la cima sale de la pantalla por la izquierda en lugar de regresar con el puntero, y la siguiente ya ocupa la cima.
- [x] Tras avanzar (izquierda), la nueva cima siempre aparece con el dorso.
- [x] Durante el arrastre, la carta acompaña al puntero: se desliza a la izquierda o se va volteando a la derecha.
- [x] Al deslizar a la izquierda, el dorso de la carta siguiente se asoma bajo la cima en movimiento.
- [x] Al soltar antes del umbral, la carta regresa animada a dorso/centro y el puntero vuelve a (0, 0).
- [x] La zona de coordenadas sigue mostrando el desplazamiento en tiempo real y (0, 0) en reposo.
- [x] La zona de coordenadas muestra, junto a las coordenadas, el nombre de la carta en la cima del mazo.
- [x] En móvil, el gesto no hace scroll de la página (`touch-action: none`).
- [x] No hay errores en la consola del navegador.
- [x] Identificadores, comentarios y UI en español.

## Decisiones

- **Sí:** 78 cartas (22 + 4 × 14). Coincide con el mazo por defecto del `README.md`.
- **Sí:** el puntero como sujeto del gesto y la carta acompañándolo. Coherente con SPEC 01 y con el README («las cartas se deslizan siguiendo el movimiento del puntero»). **No:** la carta directamente arrastrable; rompería el patrón del puntero.
- **Sí:** ciclo infinito (la cima pasa al fondo). Es el comportamiento literal del README. **No:** mazo que se agota.
- **Sí:** la nueva cima siempre sale con el dorso. **No:** mantener el estado boca arriba al avanzar.
- **Sí:** el gesto derecha alterna cara ↔ dorso (decisión del usuario: un segundo gesto derecha vuelve al dorso).
- **Sí:** volteo 3D con vista previa progresiva durante el arrastre.
- **Sí:** umbral del 25% del ancho de la carta. Proporcional: funciona igual con carta grande (móvil) o pequeña (escritorio). **No:** umbral fijo en píxeles.
- **Sí:** zona de coordenadas de SPEC 01 se mantiene en esta pantalla.
- **Sí:** iluminación del borde fuera de este spec (pulido visual, spec posterior).
- **Sí:** nombres de los arcanos mayores confirmados por el usuario (LA SACERDOTISA, EL SUMO SACERDOTE, LA TEMPLANZA), con numeración romana y el orden de marsellesa (VIII LA JUSTICIA, XI LA FUERZA).

**Durante la implementación:**

- **Sí:** mostrar el nombre de la carta en la cima junto a las coordenadas en la zona inferior (petición del usuario durante el Paso 2). No es la «información contextual» del README (significado de la carta, descripción del mazo), que sigue fuera de alcance.
- **Sí:** apilar una carta siguiente (`mazo[1]`, solo dorso) bajo la cima, en la misma posición exacta (petición del usuario durante el Paso 4): su dorso se asoma cuando la cima acompaña al puntero a la izquierda y en reposo queda oculta, sin alterar el aspecto de SPEC 01.
- **Sí:** al completar el gesto izquierda, la cima continúa su deslizamiento hacia afuera por la izquierda hasta desaparecer y se recoloca en el centro sin transición (invisible) al servicio de la nueva cima (petición del usuario durante las pruebas del Paso 4). **No:** regresar al centro junto con el puntero: insinuaría que la carta vuelve en vez de ir al fondo del mazo.

**Nota (reemplazo posterior por SPEC 04):** el gesto derecha de este spec —alternar entre dorso y cara— queda reemplazado por el de SPEC 04: la carta del fondo del mazo pasa a ocupar la cima (navegación hacia atrás) y el volteo pasa al gesto abajo. El resto del spec se mantiene.

## Qué **no** está en este spec

- Gestos hacia arriba/abajo y barajado por presión larga.
- Iluminación de bordes e iconos de esquinas.
- Información contextual, subconjuntos de mazo, administrador, ventanas flotantes.

Cada uno de esos puntos, si llega, va en su propio spec.

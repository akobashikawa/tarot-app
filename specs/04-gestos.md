# SPEC 04 — Los gestos derecha y abajo, y la iluminación de bordes y esquinas

> **Estado:** Implementado
> **Depende de:** SPEC 02, SPEC 03
> **Fecha:** 2026-09-26
> **Objetivo:** Reasignar los gestos del mazo según el README actualizado —derecha trae la carta del fondo del mazo a la cima y abajo alterna el volteo de la carta— e introducir la iluminación de bordes y cuadrantes de esquina como vista previa de los gestos.

> **Nota (SPEC 26):** el gesto abajo ya no alterna el volteo; devuelve la
> última carta colocada. La iluminación de bordes y cuadrantes se mantiene.

## Por qué existe este spec

El `README.md` cambió la asignación de los gestos: derecha pasa de «mostrar la cara» a «traer la carta del fondo a la cima» (navegación hacia atrás), y abajo pasa de «colocar boca arriba en la tirada» a «mostrar la cara». Además, la iluminación de bordes —diferida en SPEC 02/03— es la pista visual que guía los gestos, y los cuadrantes de esquina preparan el terreno para las acciones de esquina (spec propio). Conviene hacer los tres cambios juntos: comparten el mismo modelo de dirección.

## Alcance

**In:**

- **Gesto derecha (redefinido):** al soltar pasado el umbral (25% del ancho), la carta del fondo del mazo pasa a ocupar la cima (rotación inversa del mazo, espejo del gesto izquierda: navegación simétrica, izquierda luego derecha devuelve a la carta anterior).
- Mecánica del gesto derecha, espejo del izquierda: durante el arrastre la cima acompaña al puntero hacia la derecha; al completar, sale de pantalla por la derecha; el dorso de la nueva cima queda debajo; recolocación sin verse regresar.
- La carta saliente se voltea al dorso mientras sale, mostrando la carta que se estaba viendo darse la vuelta: toda carta que entra en el mazo queda boca abajo (preparado para el barajado futuro).
- Tras el gesto derecha, la nueva cima aparece siempre con el dorso (como tras el gesto izquierda).
- **Gesto abajo (nuevo):** alterna entre dorso y cara con volteo 3D (la mecánica del antiguo gesto derecha, reasignada); durante el arrastre hacia abajo la cima acompaña al puntero y se va volteando progresivamente; umbral 25% de la altura; al soltar antes del umbral regresa animada al centro.
- **Modelo de dirección del arrastre** (desplazamientos normalizados `|posX|/umbral` y `|posY|/umbralVertical`):
  - Razón menor/mayor ≥ 0.5 (≈ 45° ± 18°) → dirección **hacia esquina**: la cima vuelve a posición neutral (no acompaña en ningún eje, sin volteo progresivo) y al soltar no completa ningún gesto de carta.
  - Razón < 0.5 → dirección **cardinal por el eje dominante**: la cima acompaña solo por ese eje (ignora el menor) y al soltar, pasado el umbral, completa el gesto de ese lado.
- **Iluminación (nueva):**
  - En dirección cardinal, se enciende el semicírculo a la mitad del lado dominante de la pantalla **solo al superar el umbral**; se apaga al caer por debajo, al cambiar de dirección y al soltar.
  - En dirección hacia esquina, se ilumina el cuadrante circular de esa esquina de la pantalla (cuarto de disco, tenue, sin icono todavía) cuando el desplazamiento mayor supera el umbral; se apaga al cambiar de dirección y al soltar. Al soltar hacia una esquina no ocurre nada más: las acciones de esquina van en spec propio.
- El gesto izquierda (SPEC 02) y el gesto arriba (SPEC 03) se mantienen, integrados al modelo de dirección.
- Nota al implementar en SPEC 02: su gesto derecha queda reemplazado por este spec y el volteo pasa al gesto abajo. Nota al implementar en SPEC 03: la regla «empate exacto gana el vertical» queda absorbida por el sector de esquina (un empate exacto es razón 1 ≥ 0.5: dirección hacia esquina, sin gesto de carta).

**Fuera de alcance (para specs futuros):**

- Acciones de esquina: navegación entre pantallas (mazo ↔ tirada), administración, información contextual, escape/volver; iconos accionables de esquina y su vista previa con icono (los cuadrantes de este spec son solo iluminación).
- Barajado por presión larga.
- Pantalla completa de la tirada (zoom, scroll) y sistema de ventanas flotantes.
- Iluminación antes del umbral y bordes dobles en diagonal (un diagonal es dirección hacia esquina: cuadrante).
- Persistencia entre sesiones.
- Cualquier cambio en `specs/.spec-config.yml`.

## Modelo de datos

```js
// Sin estructuras nuevas persistentes: la dirección y la iluminación se
// derivan de posX/posY en tiempo real (computed). Solo un ref auxiliar:

// Nombre de la cima que sale de pantalla: la saliente muestra la carta
// que se estaba viendo mientras se voltea al dorso, no el texto de la nueva cima
const nombreSaliente = ref('');

// Dirección del arrastre (derivada, ilustrativa):
// ejeX = |posX| / umbral;  ejeY = |posY| / umbralVertical;  razón = menor / mayor
// razón >= 0.5 → { tipo: 'esquina', esquina: 'superior-izquierda' | 'superior-derecha' | 'inferior-izquierda' | 'inferior-derecha' }
// razón < 0.5  → { tipo: 'cardinal', lado: 'izquierda' | 'derecha' | 'arriba' | 'abajo' }
// en reposo    → null
const direccion = computed(() => { /* … */ });

// Gesto derecha al soltar (cardinal y pasado el umbral):
// mazo.value.unshift(mazo.value.pop());  // la del fondo pasa a la cima (rotación inversa)
// bocaArriba.value = false;              // toda cima nueva sale con el dorso
// Gesto abajo al soltar (cardinal y pasado el umbral):
// bocaArriba.value = !bocaArriba.value;  // alterna dorso ↔ cara
```

Convenciones:

- La saliente (derecha e izquierda) renderiza `nombreSaliente` (no `cima`), para que se vea la carta que se estaba viendo mientras se voltea al dorso.
- La cima acompaña al puntero solo en dirección cardinal, por el eje dominante; el volteo progresivo acompaña solo el gesto abajo.
- El semicírculo/cuadrante se enciende con el desplazamiento mayor normalizado ≥ 1 en la dirección resuelta.

## Plan de implementación

1. **Gesto derecha: navegación hacia atrás.** En el `end` de Interact.js, rama derecha: `mazo.unshift(mazo.pop())`, `bocaArriba = false`, salida por la derecha (`salida = { x: +(innerWidth + anchoCarta), y: 0 }`); añadir `nombreSaliente` y que la cara de la saliente lo renderice mientras `saliendo`. Prueba manual: derecha trae la del fondo a la cima con el dorso; izquierda luego derecha devuelve a la carta anterior; con la cima boca arriba, la saliente se voltea al dorso mostrando su carta.
2. **Gesto abajo: alterna dorso ↔ cara.** Rama abajo en el `end` (`bocaArriba = !bocaArriba`) y vista previa: la cima acompaña `posY` hacia abajo (`deslizamientoY`) con volteo progresivo (`giro` según `posY/umbralVertical`, espejo del antiguo derecha). Prueba manual: abajo voltea a la cara, otro abajo vuelve al dorso; arrastres cortos regresan animados.
3. **Modelo de dirección.** Computed `direccion` (razón ≥ 0.5 → esquina; si no, cardinal dominante): la cima y el volteo solo acompañan en cardinal por el eje dominante; el `end` completa el gesto del lado cardinal pasado el umbral y no hace nada hacia esquina. Prueba manual: diagonales amplias dejan la carta neutral y no completan gestos; casi-cardinales completan el gesto dominante.
4. **Iluminación de bordes y cuadrantes.** Borde del lado cardinal dominante encendido pasado el umbral (apagado al caer, cambiar de dirección o soltar); cuadrantes circulares en las cuatro esquinas de la pantalla, encendidos en dirección esquina pasado el umbral del eje mayor. Prueba manual: cada lado enciende su borde; cada esquina enciende su cuadrante; soltar o cambiar de dirección apaga.
5. **Notas en SPEC 02 y SPEC 03.** En SPEC 02: el gesto derecha queda reemplazado por SPEC 04 y el volteo pasa al gesto abajo. En SPEC 03: la regla de empate exacto queda absorbida por el sector de esquina de SPEC 04. Prueba manual: releer ambas notas.

## Criterios de aceptación

- [x] Deslizar a la derecha más del 25% del ancho: la carta del fondo del mazo pasa a ocupar la cima.
- [x] Al completar el gesto derecha, la saliente sale de pantalla por la derecha y, si estaba boca arriba, se voltea al dorso mientras sale.
- [x] La saliente muestra la carta que se estaba viendo (su nombre), no el de la nueva cima.
- [x] Tras el gesto derecha, la nueva cima aparece con el dorso.
- [x] Izquierda y luego derecha devuelven exactamente a la carta anterior (navegación simétrica; el orden del mazo solo rota).
- [x] Deslizar hacia abajo más del 25% de la altura: alterna entre dorso y cara con volteo 3D.
- [x] Durante el arrastre hacia abajo, la cima acompaña al puntero y se voltea progresivamente.
- [x] En un arrastre casi cardinal (razón < 0.5), la cima acompaña solo por el eje dominante y al soltar pasado el umbral completa ese gesto.
- [x] En un arrastre hacia esquina (razón ≥ 0.5), la cima queda en posición neutral (sin acompañar ni voltearse) y al soltar no completa ningún gesto de carta.
- [x] En dirección cardinal, se enciende el semicírculo a la mitad del lado dominante de la pantalla solo al superar el umbral, y se apaga al caer por debajo, cambiar de dirección o soltar.
- [x] En dirección hacia esquina, el cuadrante circular de esa esquina se ilumina cuando el desplazamiento mayor supera el umbral, y se apaga al cambiar de dirección o soltar.
- [x] Al soltar hacia una esquina no ocurre nada más (sin acciones de esquina).
- [x] Los gestos izquierda (SPEC 02) y arriba (SPEC 03) siguen funcionando igual bajo el modelo de dirección.
- [x] La franja de la tirada y la zona de coordenadas (SPEC 03) siguen funcionando igual.
- [x] En móvil, el gesto no hace scroll de la página (`touch-action: none`).
- [x] No hay errores en la consola del navegador.
- [x] Identificadores, comentarios y UI en español.

## Decisiones

- **Sí:** derecha = la carta del fondo pasa a la cima (rotación inversa del mazo, `unshift(pop())`), espejo del izquierda (decisión del usuario): navegación simétrica y el orden del mazo nunca se desordena, solo rota.
- **Sí:** la saliente se voltea al dorso mientras sale y muestra la carta que se estaba viendo (decisión del usuario): toda carta que entra en el mazo queda boca abajo, preparado para el barajado futuro. **No:** conservar la orientación al entrar al mazo (revierte la respuesta inicial de esta misma conversación).
- **Sí:** la nueva cima aparece siempre con el dorso tras derecha e izquierda (decisión del usuario; revierte la «conservación de orientación» decidida antes).
- **Sí:** abajo = alterna dorso ↔ cara con vista previa progresiva y umbral 25% de la altura (decisiones del usuario): el volteo del antiguo derecha, reasignado al eje vertical.
- **Sí:** iluminación dentro de este spec (decisión del usuario: es importante para los gestos), incluidos los cuadrantes de esquina como vista previa visual sin acciones (decisión del usuario). **No:** diferirla a spec propio como en SPEC 02/03.
- **Sí:** la iluminación se enciende solo pasado el umbral (decisión del usuario). **No:** inmediata al arrastrar.
- **Sí:** modelo de dirección con razón ≥ 0.5 como frontera esquina/cardinal (decisión del usuario: ≈ 45° ± 18°) y carta neutral hacia esquina (según el README).
- **Sí:** el empate exacto (razón 1) cae en el sector de esquina: absorbe la regla de SPEC 03 «empate exacto gana el vertical», que queda sustituida; nota al implementar en SPEC 03.
- **Sí:** nota al implementar en SPEC 02 (gesto derecha reemplazado; volteo pasa al gesto abajo) (decisión del usuario).
- **No:** semicírculos dobles encendidos en diagonal: un diagonal es dirección hacia esquina y se representa con su cuadrante.
- **No:** acciones e iconos de esquina, barajado, pantallas/ventanas: specs propios.

**Durante la implementación:**

- **Sí:** semicírculo a la mitad de cada lado de la pantalla como indicador de dirección cardinal, en lugar del brillo interior del borde de la cima previsto (petición del usuario durante el Paso 4: el brillo no se apreciaba al arrastrar la carta; unifica el lenguaje visual con los cuadrantes de esquina).
- **Sí:** `nombreSaliente` también en el gesto arriba (colocar en la tirada): la saliente muestra la carta que se estaba viendo mientras se voltea al dorso (mismo artefacto del texto de la nueva cima, visible al colocar boca arriba).

## Nota de specs posteriores

- **SPEC 14 (`14-gestos-navegacion-mazo.md`) revisa los gestos de esta pantalla:** el gesto abajo deja de alternar el volteo de la cima y pasa a alternar el mazo entero entre caras y dorsos; el volteo de la cima pasa al doble toque sobre la carta. La regla «toda carta que entra en el mazo queda boca abajo» pasa a «entra con la orientación del modo del mazo» (`deckFaceUp`). Además, la carta se puede arrastrar directamente (izquierda, derecha y arriba) sin usar el puntero.

## Qué **no** está en este spec

- Acciones de esquina al soltar (navegación entre pantallas, administración, información contextual, escape/volver) e iconos accionables con vista previa.
- Barajado por presión larga.
- Pantalla completa de la tirada (zoom/scroll) y sistema de ventanas flotantes.
- Iluminación previa al umbral.
- Persistencia entre sesiones.

Cada uno de esos puntos, si llega, va en su propio spec.

# SPEC 01 — Carta y puntero

> **Estado:** Implementado
> **Depende de:** Ninguna
> **Fecha:** 2026-09-26
> **Objetivo:** Mostrar una carta a pantalla completa con el puntero circular arrastrable al centro, que regresa a su posición al soltarse y muestra sus coordenadas en una zona fija inferior.

## Por qué existe este spec

Es la primera pantalla funcional de la app y rompe el patrón del prototipo actual: la carta deja de ser el elemento arrastrable y pasa a ser fondo estático; el rol de arrastre pasa al puntero. Esta mecánica (puntero que se arrastra y vuelve a su posición) es la base de todos los gestos descritos en `README.md`, por lo que conviene validarla aislada antes de construir nada encima.

## Alcance

**In:**

- Reemplazar el prototipo actual de `public/index.html` (carta arrastrable) por la pantalla carta + puntero.
- Una sola carta (el dorso), centrada en el área visible, con proporción fija 8 de ancho por 13 de alto, ocupando el máximo espacio posible sin deformarse ni recortarse.
- La carta no es interactiva en esta fase: no se arrastra ni responde a gestos.
- Puntero con forma de círculo, flotando sobre la carta en el centro exacto de la pantalla, con presencia discreta (semitransparente, borde sutil).
- El puntero es el único elemento arrastrable (ratón y táctil, vía Interact.js).
- Al arrastrar, el puntero sigue al dedo/ratón sin retardo.
- Al soltar, el puntero regresa al centro con una animación suave tipo resorte.
- Zona fija en la parte inferior de la pantalla que muestra las coordenadas del puntero en tiempo real mientras se arrastra.
- Se mantiene la arquitectura actual: un solo `public/index.html` inline, Vue 3 (global, Composition API) + Interact.js vía CDN.

**Out of scope (para specs futuros):**

- Gestos hacia esquinas y bordes con sus iconos de acceso a otras zonas.
- Deslizamientos de la carta del mazo (izquierda, derecha, arriba, abajo).
- Estados del puntero por inactividad (iluminación, ondas, guía/onboarding).
- Información contextual (significado de la carta, descripción del mazo).
- Ventanas flotantes, pantalla de la tirada, administrador.
- Cualquier cambio en `specs/.spec-config.yml`.

## Modelo de datos

No introduce estructuras nuevas: reutiliza el modelo del prototipo, cambiando el sujeto (el puntero en lugar de la carta).

```js
// Posición del puntero como desplazamiento desde el centro de la pantalla
const posX = ref(0); // px, eje horizontal (positivo hacia la derecha)
const posY = ref(0); // px, eje vertical (positivo hacia abajo)
const estaArrastrando = ref(false); // true solo durante el arrastre
```

Convenciones:

- Coordenadas relativas al centro de la pantalla: el origen (0, 0) es la posición de reposo del puntero.
- Unidades en píxeles, sin decimales en la zona de coordenadas.

## Plan de implementación

1. Reescribir el CSS y el markup de `.carta` en `public/index.html`: quitar posicionamiento absoluto y estilos de arrastre; centrarla con flex y dimensionarla con `aspect-ratio: 8 / 13` más `width`/`height` con `min()` para que ocupe el máximo sin recortarse. Prueba manual: abrir `public/index.html` y ver la carta centrada, proporción 8:13, en ventana horizontal y vertical.
2. Añadir el `.puntero` (círculo, posicionado en el centro exacto, `touch-action: none`, `user-select: none`, cursor grab) y la zona fija inferior de coordenadas, conectada a `posX`/`posY` con render en vivo. Prueba manual: ver `(0, 0)` en reposo.
3. Mover el draggable de Interact.js de la carta al puntero: en `move` actualizar `posX`/`posY` (y `estaArrastrando` en start/end), en `end` devolver `posX`/`posY` a `0` para que el puntero anime su regreso al centro. Prueba manual: arrastrar en escritorio y en táctil, ver las coordenadas actualizarse en vivo y el regreso animado al soltar.

## Criterios de aceptación

- [x] Al abrir `public/index.html`, la carta del dorso aparece centrada, con proporción 8:13, sin deformarse ni recortarse, tanto en ventana horizontal como vertical.
- [x] El puntero circular aparece en el centro exacto de la pantalla, sobre la carta.
- [x] La carta no es arrastrable (el prototipo fue reemplazado).
- [x] El puntero se puede arrastrar con ratón y con táctil.
- [x] Mientras se arrastra, la zona inferior muestra las coordenadas actualizándose en tiempo real.
- [x] El origen de las coordenadas es (0, 0) en la posición de reposo del puntero.
- [x] Al soltar, el puntero regresa al centro con animación suave y la zona vuelve a mostrar (0, 0).
- [x] En móvil, arrastrar el puntero no hace scroll de la página (`touch-action: none`).
- [x] No hay errores en la consola del navegador.
- [x] Identificadores, comentarios y UI en español.

## Decisiones

- **Sí:** coordenadas relativas al centro con origen (0, 0) en reposo. Coherente con `posX`/`posY` como desplazamientos del prototipo y con los gestos, que se miden como desplazamientos desde el centro.
- **No:** coordenadas absolutas de pantalla. Aportan menos para la mecánica de gestos y hacen que el reposo no sea (0, 0).
- **Sí:** proporción 8:13 para la carta (decisión del usuario; proporción real de carta de tarot), ocupando el máximo espacio centrada.
- **Sí:** zona de coordenadas fija en la parte inferior de la pantalla (decisión del usuario).
- **Sí:** reemplazar el prototipo de carta arrastrable (decisión del usuario); el rol de elemento arrastrable pasa al puntero.
- **Sí:** regreso al centro reutilizando la transición tipo resorte del prototipo (`cubic-bezier` con overshoot), desactivada durante el arrastre.
- **Sí:** instalar solo el workflow `spec` + `spec-impl` a nivel proyecto. **No:** skill `vue-best-practices`; el prototipo y `AGENTS.md` ya fijan las pautas de código para esta app de archivo único.

**Durante la implementación:**

- **Sí:** sin inercia (se eliminó `inertia: true` del prototipo): el regreso al centro debe ser inmediato al soltar y la animación la aporta la transición tipo resorte de `.puntero`; la inercia pelearía contra el reset a (0, 0).
- **Sí:** usar `dvh` en lugar de `vh` para dimensionar la carta: en escritorio es equivalente y en móvil evita que la barra de direcciones recorte la carta.
- **Sí:** eliminar el texto «Dorso» de la carta: era una etiqueta del prototipo; la carta queda como dorso puramente visual.
- **Sí:** zona de coordenadas con formato `(X, Y)` (píxeles, sin unidades ni decimales) y puntero de 48px, tamaño cómodo para el táctil.

## Qué **no** está en este spec

- Gestos hacia esquinas y bordes, ni iconos de acceso a otras zonas.
- Deslizamientos de la carta del mazo (izquierda, derecha, arriba, abajo) y barajado.
- Estados del puntero por inactividad (iluminación, ondas, guía).
- Información contextual, ventanas flotantes, pantalla de la tirada y administrador.

Cada uno de esos puntos, si llega, va en su propio spec.

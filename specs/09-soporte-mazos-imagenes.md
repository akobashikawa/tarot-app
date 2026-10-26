# SPEC 09 — Soporte para diversos mazos y carga de imágenes de cartas y reverso

> **Estado:** Implementado
> **Depende de:** SPEC 02, SPEC 06, SPEC 08
> **Fecha:** 2026-10-26
> **Objetivo:** Añadir soporte estructurado para múltiples mazos (decks) con definición de metadatos en inglés (`id`, `name`, `description`, `backImage`, `cards`), reverso compartido e imágenes personalizadas para cada carta cargadas desde `public/img/decks/[deck_id]/`.

## Por qué existe este spec

Hasta ahora, la baraja utiliza nombres de texto generados algorítmicamente y gradientes CSS para el dorso. Para enriquecer la experiencia visual y permitir la personalización temática, se introduce el concepto de **mazos (decks)** estructurados como datos. Cada mazo define su propio identificador, nombre, descripción, imagen de reverso compartida y un conjunto de cartas con sus respectivas imágenes alojadas en la carpeta pública `public/img/decks/[deck_id]/`.

## Alcance

**In:**

- Estructura de datos para los mazos (`decks`): cada mazo tiene `id`, `name`, `description`, `backImage` (nombre de archivo del dorso, por defecto `back.png`) y un array de `cards` (`id`, `name`, `description`, `image`).
- Ubicación de los recursos visuales en `public/img/decks/[deck_id]/` (por ejemplo, `public/img/decks/rws/back.png`, `public/img/decks/rws/major_00.png`, etc.).
- Definición inicial del mazo por defecto (`rws` - Rider-Waite-Smith) adaptado a las 78 cartas del tarot.
- Actualización de los componentes visuales (pila del mazo, franja de tirada y pantalla de tiradas) para renderizar la imagen de la carta (cara y dorso) cuando esté disponible, manteniendo un fallback robusto a texto/gradiente si la imagen no existe o no está definida.

**Fuera de alcance (para specs futuros):**

- Administrador de mazos en la interfaz (crear, editar, importar o exportar mazos desde la UI).
- Selector dinámico de mazos activos en el administrador (se mantiene el mazo por defecto configurado, preparando la estructura).
- Subida o gestión dinámica de ficheros de imagen por parte del usuario.

## Modelo de datos

```js
// Ejemplo de estructura de un mazo en el código
const AVAILABLE_DECKS = [
  {
    id: 'rws',
    name: 'Rider-Waite-Smith',
    description: 'El mazo clásico de 78 cartas de Rider-Waite-Smith.',
    backImage: 'back.png',
    cards: [
      { id: 'major_00', name: '0: EL LOCO', description: '...', image: 'major_00.png' },
      // ... resto de cartas
    ]
  }
];
```

## Plan de implementación

1. **Definir la estructura de mazos y el mazo inicial:** Crear la estructura de datos `AVAILABLE_DECKS` en el código con el mazo `rws` (78 cartas y metadatos de imágenes con campos en inglés).
2. **Actualizar el renderizado del dorso (`backImage`):** Modificar los contenedores de dorso en la pila del mazo y en las cartas colocadas para que carguen la imagen `public/img/decks/[deck_id]/[backImage]` si está disponible, manteniendo el fondo degradado como fallback.
3. **Actualizar el renderizado de la cara de la carta:** Modificar `.cara` y `.mini-carta` para mostrar la etiqueta de imagen (`<img src="...">`) cuando exista la propiedad `image`, conservando el texto centrado como fallback o título alternativo.
4. **Verificación y pruebas manuales:** Comprobar que la aplicación carga correctamente sin errores en consola y que respeta el fallback visual si las imágenes físicas aún no han sido colocadas en `public/img/decks/rws/`.

## Criterios de aceptación

- [ ] La aplicación carga correctamente sin errores en la consola del navegador.
- [ ] El modelo de datos utiliza campos en inglés (`id`, `name`, `description`, `backImage`, `cards`, `image`).
- [ ] Las cartas y dorsos intentan cargar sus respectivas imágenes desde `public/img/decks/[deck_id]/`.
- [ ] Si una imagen no se encuentra o no está definida, la interfaz aplica el fallback visual existente (texto / gradiente) sin romperse.

## Decisiones tomadas y descartadas

- **Sí:** Usar nombres de campos y variables en inglés (`AVAILABLE_DECKS`, `backImage`, `cards`, `image`) para mayor interoperabilidad y consistencia con estándares JSON.
- **Sí:** Mantener los fallbacks de texto y gradiente CSS. Permite que la app siga funcionando perfectamente de inmediato incluso antes de que los archivos PNG reales sean añadidos a la carpeta `public/img/decks/`.
- **No:** Carga dinámica mediante fetch de un `manifest.json` externo para la primera versión. Integrar la definición inicial en código facilita la estabilidad y el funcionamiento offline inmediato (abrir `public/index.html` directamente sin servidor web).

## Lo que **no** es en este spec

- Selector de mazos en pantalla (se implementará cuando el administrador de mazos esté listo).
- Editor visual de cartas.

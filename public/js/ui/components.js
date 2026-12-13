// Componentes de arte de carta (SPEC 43): montan la imagen solo cuando su
// URL está lista. Las plantillas viven en las islas `x-template` de
// index.html.

import { readyImageUrl, markImageFailed } from './art-cache.js';

const { computed } = Vue;

// Componentes de arte de carta (SPEC 43): el `<img>` solo existe cuando su
// URL está en `readyImageUrls` y lleva `key` por URL, así que un elemento
// nunca cambia de `src` en vida ni muestra el bitmap de otra carta. El
// bloque de texto se pinta siempre: es la cara de los mazos sin arte, el
// respaldo de un archivo ausente y el marcador de carga.
export const CardArt = {
  name: 'CardArt',
  props: {
    card: { type: Object, default: null },
    url: { type: String, default: null },
  },
  setup(props) {
    return {
      imageUrl: computed(() => readyImageUrl(props.url)),
      markImageFailed,
    };
  },
  template: '#card-art-template',
};

// Dorso: una sola URL compartida por todas las cartas del mazo.
export const CardBackArt = {
  name: 'CardBackArt',
  props: {
    url: { type: String, default: null },
  },
  setup(props) {
    return {
      imageUrl: computed(() => readyImageUrl(props.url)),
      markImageFailed,
    };
  },
  template: '#card-back-art-template',
};

// ===== Contrato y carga de mazos (SPEC 12) =====

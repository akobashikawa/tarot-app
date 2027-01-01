// Componentes de arte de carta (SPEC 43/48): calientan su URL al construirse y
// montan la imagen solo cuando está lista. Las plantillas viven en las islas
// `x-template` de index.html.

import { sharedArtCache } from './art-cache.js';

const { computed, watch } = Vue;

// El `<img>` solo existe cuando su URL está en la caché y lleva `key` por
// URL, así que un elemento nunca cambia de `src` en vida ni muestra el bitmap
// de otra carta. El bloque de texto se pinta siempre: es la cara de las barajas
// sin arte, el respaldo de un archivo ausente y el marcador de carga.
export const CardArt = {
  name: 'CardArt',
  props: {
    card: { type: Object, default: null },
    url: { type: String, default: null },             // arte final
    thumbUrl: { type: String, default: null },        // miniatura
    thumbnailOnly: { type: Boolean, default: false }, // franja: no pide el arte final
    priority: { type: Number, default: 1 }, // 0: cima y dorso; 1: el resto
  },
  setup(props) {
    const art = sharedArtCache();
    // Se calienta en `setup`, antes del montaje y en el mismo flush de render
    // que pintaría el componente: el `<img>` no monta hasta que está listo.
    // La miniatura va primero (prioridad 0): desbloquea la pantalla completa
    // antes del detalle de la cima (SPEC 44).
    watch(
      () => props.thumbUrl,
      (url) => {
        if (url) art.warm(url, { priority: 0 });
      },
      { immediate: true },
    );
    // La franja no pide el arte final: su miniatura es el arte.
    watch(
      () => [props.thumbnailOnly ? null : props.url, props.priority],
      ([url, priority]) => {
        if (url) art.warm(url, { priority });
      },
      { immediate: true },
    );
    return {
      imageUrl: computed(() => (props.thumbnailOnly ? null : art.readyUrl(props.url))),
      thumbnailUrl: computed(() => {
        const thumb = art.readyUrl(props.thumbUrl);
        if (!thumb) return null;
        // En la franja la miniatura es el único arte, aunque sea la misma URL
        // (barajas sin `thumbnail`); en la carta grande, si coincide con el arte
        // final, la capa sobra: sería el mismo bitmap dos veces.
        if (props.thumbnailOnly) return thumb;
        return props.thumbUrl !== props.url ? thumb : null;
      }),
      markImageFailed: art.fail,
    };
  },
  template: '#card-art-template',
};

// Dorso: una sola URL compartida por todas las cartas de la baraja; siempre la
// primera de la cola.
export const CardBackArt = {
  name: 'CardBackArt',
  props: {
    url: { type: String, default: null },
  },
  setup(props) {
    const art = sharedArtCache();
    watch(
      () => props.url,
      (url) => {
        if (url) art.warm(url, { priority: 0 });
      },
      { immediate: true },
    );
    return {
      imageUrl: computed(() => art.readyUrl(props.url)),
      markImageFailed: art.fail,
    };
  },
  template: '#card-back-art-template',
};

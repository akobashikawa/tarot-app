// Estado de las imágenes de carta (SPEC 43): qué URL está descargada y
// decodificada, cuál falló y la cola de calentado. Depende del navegador
// (`Image`) y de la reactividad de Vue; no conoce la vista.

const { reactive } = Vue;

// ===== Estado de las imágenes de carta (SPEC 43) =====

// El bitmap pertenece al archivo, no al elemento que lo muestra: el render
// solo monta una imagen cuando su URL ya está descargada y decodificada,
// así que un <img> nunca pinta el arte de otra carta mientras cambia
// `src`. Clave por URL, en memoria y sin persistencia: es caché del
// navegador, no una preferencia.
const readyImageUrls = reactive(new Set());  // descargada y decodificada
export const failedImageUrls = reactive(new Set()); // error en esta sesión
const pendingImageUrls = new Set();          // no reactivo: el render no lo lee

// Cuatro descargas simultáneas: el resto espera en la cola FIFO. El orden
// de encolado es la prioridad (dorso y cima del mazo primero).
const IMAGE_WARM_LIMIT = 4;
const warmImageQueue = [];
let activeImageWarms = 0;

export const isImageReady = (url) => !!url && readyImageUrls.has(url);
export const readyImageUrl = (url) => (isImageReady(url) ? url : null);
export const markImageReady = (url) => {
  failedImageUrls.delete(url);
  readyImageUrls.add(url);
};
export const markImageFailed = (url) => {
  readyImageUrls.delete(url);
  failedImageUrls.add(url);
};

// Arranca las descargas que la cola admita. Cada URL se da por lista solo
// cuando está decodificada: el primer pintado del <img> no paga trabajo.
const pumpImageWarmQueue = () => {
  while (activeImageWarms < IMAGE_WARM_LIMIT && warmImageQueue.length > 0) {
    const url = warmImageQueue.shift();
    activeImageWarms += 1;
    const image = new Image();
    image.decoding = 'async';
    image.onload = async () => {
      try {
        await image.decode();
      } catch (_) {
        // El bitmap ya existe aunque el motor no complete decode(): sirve.
      }
      pendingImageUrls.delete(url);
      activeImageWarms -= 1;
      if (image.naturalWidth > 0) markImageReady(url);
      else markImageFailed(url);
      pumpImageWarmQueue();
    };
    image.onerror = () => {
      pendingImageUrls.delete(url);
      markImageFailed(url);
      activeImageWarms -= 1;
      pumpImageWarmQueue();
    };
    image.src = url;
  }
};

// Única vía de descarga (SPEC 43): no hay prefetch especulativo, solo se
// pide lo que la plantilla monta. `new Image()` funciona igual por HTTP y
// por file://, a diferencia de `fetch`.
export const warmImage = (url) => {
  if (!url || readyImageUrls.has(url) || failedImageUrls.has(url) || pendingImageUrls.has(url)) {
    return;
  }
  pendingImageUrls.add(url);
  warmImageQueue.push(url);
  pumpImageWarmQueue();
};

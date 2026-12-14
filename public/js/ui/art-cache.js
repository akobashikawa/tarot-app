// Caché de arte de carta (SPEC 43/48): qué URL está descargada y decodificada,
// cuál falló y la cola de calentado. Es una fábrica inyectable: el navegador
// (`Image`) y la reactividad de Vue entran desde fuera, así que las pruebas
// usan una imagen falsa y la app comparte una única instancia.

export const IMAGE_WARM_LIMIT = 4;

export const createArtCache = ({
  createImage = () => new Image(),
  limit = IMAGE_WARM_LIMIT,
} = {}) => {
  const { reactive } = globalThis.Vue;

  // El bitmap pertenece al archivo, no al elemento que lo muestra: el render
  // solo monta una imagen cuando su URL ya está descargada y decodificada.
  // Clave por URL, en memoria y sin persistencia.
  const ready = reactive(new Set());  // descargada y decodificada
  const failed = reactive(new Set()); // error en esta sesión
  const pending = new Set();          // no reactivo: el render no lo lee
  const priorityOf = new Map();       // url -> 0 (dorso/cima) | 1 (resto)
  const queues = [[], []];            // 0: prioritaria, 1: normal
  let active = 0;
  let generation = 0;                 // invalida callbacks de antes de un reset

  const isReady = (url) => !!url && ready.has(url);
  const readyUrl = (url) => (isReady(url) ? url : null);
  const markReady = (url) => {
    failed.delete(url);
    ready.add(url);
  };
  const fail = (url) => {
    ready.delete(url);
    failed.add(url);
  };

  // Arranca las descargas que la cola admita: primero la prioritaria, después
  // FIFO. Cada URL se da por lista solo cuando está decodificada.
  const pump = () => {
    while (active < limit) {
      const queue = queues[0].length ? queues[0] : queues[1];
      if (!queue.length) break;
      const url = queue.shift();
      const token = generation;
      active += 1;
      const image = createImage();
      image.decoding = 'async';
      image.onload = async () => {
        try {
          await image.decode();
        } catch (_) {
          // El bitmap ya existe aunque el motor no complete decode(): sirve.
        }
        if (token !== generation) return;
        pending.delete(url);
        active -= 1;
        if (image.naturalWidth > 0) markReady(url);
        else fail(url);
        pump();
      };
      image.onerror = () => {
        if (token !== generation) return;
        pending.delete(url);
        fail(url);
        active -= 1;
        pump();
      };
      image.src = url;
    }
  };

  // Única vía de descarga: no hay prefetch especulativo. `warm` descarta lo ya
  // listo, lo fallido y lo pendiente; `priority` 0 pasa delante del resto.
  const warm = (url, { priority = 1 } = {}) => {
    if (!url || ready.has(url) || failed.has(url) || pending.has(url)) return;
    const level = priority === 0 ? 0 : 1;
    priorityOf.set(url, level);
    pending.add(url);
    queues[level].push(url);
    pump();
  };

  // Recuperar la red no condena una carta hasta recargar: se reintentan una
  // vez las fallidas, conservando su prioridad.
  const retryFailed = () => {
    const urls = [...failed];
    failed.clear();
    for (const url of urls) warm(url, { priority: priorityOf.get(url) ?? 1 });
  };

  const reset = () => {
    generation += 1;
    queues[0].length = 0;
    queues[1].length = 0;
    pending.clear();
    priorityOf.clear();
    ready.clear();
    failed.clear();
    active = 0;
  };

  const stats = () => ({
    active,
    queued: queues[0].length + queues[1].length,
    pending: pending.size,
  });

  return { warm, isReady, readyUrl, fail, retryFailed, reset, stats };
};

// Instancia compartida por la app (la fábrica sigue siendo inyectable para las
// pruebas). Los componentes de arte consumen estos atajos.
let sharedCache = null;
export const sharedArtCache = () => (sharedCache ??= createArtCache());
export const readyImageUrl = (url) => sharedArtCache().readyUrl(url);
export const markImageFailed = (url) => sharedArtCache().fail(url);

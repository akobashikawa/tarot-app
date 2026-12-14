import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { createArtCache, IMAGE_WARM_LIMIT } from '../public/js/ui/art-cache.js';

globalThis.Vue = Vue;

const setup = ({ limit = IMAGE_WARM_LIMIT } = {}) => {
  const created = [];
  const cache = createArtCache({
    limit,
    createImage: () => {
      const image = {
        decoding: '',
        onload: null,
        onerror: null,
        naturalWidth: 1,
        decode: () => Promise.resolve(),
        src: '',
      };
      Object.defineProperty(image, 'src', {
        get: () => image._src ?? '',
        set: (value) => { image._src = value; created.push(image); },
      });
      return image;
    },
  });
  return { cache, created };
};

const complete = async (image, naturalWidth = 1) => {
  image.naturalWidth = naturalWidth;
  await image.onload();
};

test('la caché arranca vacía y lista las URL decodificadas', () => {
  const { cache } = setup();
  assert.equal(cache.isReady('a.png'), false);
  assert.equal(cache.readyUrl('a.png'), null);
  assert.deepEqual(cache.stats(), { active: 0, queued: 0, pending: 0 });
});

test('warm no duplica URL pendientes y respeta el límite de descargas', async () => {
  const { cache, created } = setup({ limit: 2 });
  cache.warm('a.png');
  cache.warm('a.png');
  cache.warm('b.png');
  cache.warm('c.png');
  assert.equal(created.length, 2);
  assert.equal(cache.stats().active, 2);
  assert.equal(cache.stats().queued, 1);
  await complete(created[0]);
  assert.equal(created.length, 3);
  assert.equal(created[2].src, 'c.png');
});

test('la cola prioritaria pasa delante de la normal', async () => {
  const { cache, created } = setup({ limit: 1 });
  cache.warm('normal-1.png');
  cache.warm('prioritaria.png', { priority: 0 });
  cache.warm('normal-2.png');
  assert.equal(created[0].src, 'normal-1.png');
  await complete(created[0]);
  assert.equal(created[1].src, 'prioritaria.png');
  await complete(created[1]);
  assert.equal(created[2].src, 'normal-2.png');
});

test('una URL solo está lista después de decodificar', async () => {
  const { cache, created } = setup();
  cache.warm('a.png');
  let resolveDecode;
  created[0].decode = () => new Promise((resolve) => { resolveDecode = resolve; });
  created[0].onload();
  assert.equal(cache.isReady('a.png'), false);
  resolveDecode();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(cache.isReady('a.png'), true);
  assert.equal(cache.readyUrl('a.png'), 'a.png');
});

test('un decode rechazado sigue valiendo si hay bitmap', async () => {
  const { cache, created } = setup();
  cache.warm('a.png');
  created[0].decode = () => Promise.reject(new Error('sin decode'));
  await complete(created[0]);
  assert.equal(cache.isReady('a.png'), true);
});

test('una imagen sin ancho natural se marca como fallida', async () => {
  const { cache, created } = setup();
  cache.warm('a.png');
  await complete(created[0], 0);
  assert.equal(cache.isReady('a.png'), false);
  cache.warm('a.png');
  assert.equal(created.length, 1); // una fallida no se reintenta sola
});

test('un error de carga marca la URL como fallida', () => {
  const { cache, created } = setup();
  cache.warm('a.png');
  created[0].onerror();
  assert.equal(cache.isReady('a.png'), false);
  cache.warm('a.png');
  assert.equal(created.length, 1);
});

test('retryFailed reintenta una vez las fallidas con su prioridad', async () => {
  const { cache, created } = setup({ limit: 1 });
  cache.warm('a.png', { priority: 0 });
  created[0].onerror();
  cache.warm('b.png');           // ocupa la única descarga
  cache.retryFailed();           // a vuelve a la cola prioritaria
  cache.warm('c.png');
  assert.equal(created.length, 2);
  await complete(created[1]);    // b termina: sale a antes que c
  assert.equal(created[2].src, 'a.png');
  await complete(created[2]);
  assert.equal(cache.isReady('a.png'), true);
  assert.equal(created[3].src, 'c.png');
});

test('fail retira una URL lista', async () => {
  const { cache, created } = setup();
  cache.warm('a.png');
  await complete(created[0]);
  assert.equal(cache.isReady('a.png'), true);
  cache.fail('a.png');
  assert.equal(cache.isReady('a.png'), false);
});

test('reset vacía colas y estados e ignora callbacks anteriores', async () => {
  const { cache, created } = setup({ limit: 1 });
  cache.warm('a.png');
  cache.warm('b.png');
  assert.ok(cache.stats().pending > 0);
  let resolveDecode;
  created[0].decode = () => new Promise((resolve) => { resolveDecode = resolve; });
  const oldOnload = created[0].onload;
  cache.reset();
  assert.deepEqual(cache.stats(), { active: 0, queued: 0, pending: 0 });
  oldOnload();
  resolveDecode();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(cache.isReady('a.png'), false);
  cache.warm('c.png');
  assert.equal(created[1].src, 'c.png');
});

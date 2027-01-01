import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { createResourceLoader } from '../public/js/ui/resources.js';

globalThis.Vue = Vue;

const KIND = {
  noun: 'baraja',
  idPattern: /^[a-z0-9-]+$/,
  islandId: 'test-island',
  file: (id) => `things/${id}.json`,
  parse: (raw, expectedId = null) => {
    const value = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!value.id) throw new Error('isla sin id');
    if (expectedId !== null && value.id !== expectedId) throw new Error('id distinto');
    return value;
  },
  copy: (value) => value,
};

const setup = ({ island = { id: 'onboarding' }, files = {} } = {}) => {
  const requested = [];
  const activate = [];
  const loader = createResourceLoader(KIND, {
    readIsland: () => JSON.stringify(island),
    request: async (url) => {
      requested.push(url);
      const id = url.replace('things/', '').replace('.json', '');
      if (!(id in files)) throw new Error(`404 ${url}`);
      return JSON.stringify(files[id]);
    },
  });
  return { loader, requested, activate };
};

test('la isla incrustada es la primera de la lista', () => {
  const { loader } = setup();
  assert.equal(loader.builtIn.id, 'onboarding');
  assert.deepEqual(loader.list.value.map((item) => item.id), ['onboarding']);
  assert.equal(loader.byId('onboarding').id, 'onboarding');
  assert.equal(loader.fallback().id, 'onboarding');
});

test('una isla inválida detiene el arranque', () => {
  assert.throws(() => setup({ island: {} }), /Error en la baraja de onboarding: isla sin id/);
});

test('load valida el id, pide el archivo y registra el resultado', async () => {
  const { loader, requested } = setup({ files: { rws: { id: 'rws', name: 'Rider' } } });
  const loaded = await loader.load('rws');
  assert.equal(loaded.name, 'Rider');
  assert.deepEqual(requested, ['things/rws.json']);
  assert.equal(loader.byId('rws').name, 'Rider');
  await assert.rejects(() => loader.load('MAL'), /id de baraja inválido/);
});

test('boot prueba los candidatos en orden y usa el registrado sin fetch', async () => {
  const { loader, requested } = setup({ files: { rws: { id: 'rws' }, french: { id: 'french' } } });
  const activated = [];
  await loader.boot(['french', 'onboarding', 'rws'], (definition) => { activated.push(definition.id); });
  assert.deepEqual(activated, ['french']);
  assert.deepEqual(requested, ['things/french.json']);
});

test('boot deduplica y pasa al siguiente cuando la carga falla', async () => {
  const { loader, requested } = setup({ files: { rws: { id: 'rws' } } });
  const activated = [];
  await loader.boot(['roto', 'roto', 'rws'], (definition) => { activated.push(definition.id); });
  assert.deepEqual(requested, ['things/roto.json', 'things/rws.json']);
  assert.deepEqual(activated, ['rws']);
});

test('una guardia que no activa detiene la cadena', async () => {
  const { loader, requested } = setup({ files: { rws: { id: 'rws' }, french: { id: 'french' } } });
  await loader.boot(['rws', 'french'], () => false);
  assert.deepEqual(requested, ['things/rws.json']);
});

test('preload registra sin activar y no repite los ya presentes', async () => {
  const { loader, requested } = setup({ files: { rws: { id: 'rws' }, french: { id: 'french' } } });
  await loader.preload(['rws', 'onboarding', 'roto', 'french']);
  assert.deepEqual(requested, ['things/rws.json', 'things/roto.json', 'things/french.json']);
  assert.deepEqual(loader.list.value.map((item) => item.id), ['onboarding', 'rws', 'french']);
});

test('onExhausted se avisa solo si no se activó ninguno', async () => {
  const { loader } = setup({ files: {} });
  let calls = 0;
  await loader.boot(['roto'], () => {}, { onExhausted: () => { calls += 1; } });
  assert.equal(calls, 1);
  await loader.boot(['onboarding'], () => {}, { onExhausted: () => { calls += 1; } });
  assert.equal(calls, 1);
});

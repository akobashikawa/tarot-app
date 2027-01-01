import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSettingsStore, settingsDefaults, SETTINGS_STORAGE_KEY, SETTINGS_VERSION,
} from '../public/js/core/settings-store.js';

const memoryStorage = (initial = {}) => {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    read: (key) => map.get(key),
    has: (key) => map.has(key),
  };
};

const storeWith = (initial, options = {}) => {
  const storage = memoryStorage(initial);
  const warnings = [];
  const store = createSettingsStore({ storage, warn: (...args) => warnings.push(args), ...options });
  return { store, storage, warnings };
};

const rawSettings = (patch = {}) => JSON.stringify({
  version: SETTINGS_VERSION, ...settingsDefaults(), ...patch,
});

test('sin datos guardados se usan los valores por defecto', () => {
  const { store, warnings } = storeWith();
  assert.deepEqual(store.values, settingsDefaults());
  assert.equal(warnings.length, 0);
  assert.equal(store.isAvailable(), true);
});

test('las preferencias guardadas válidas se leen', () => {
  const { store } = storeWith({
    [SETTINGS_STORAGE_KEY]: rawSettings({ showDebugBar: true, reversedCards: true, activeDeckId: 'french' }),
  });
  assert.equal(store.get('showDebugBar'), true);
  assert.equal(store.get('reversedCards'), true);
  assert.equal(store.get('activeDeckId'), 'french');
});

test('un JSON corrupto cae a los valores por defecto con aviso', () => {
  const { store, warnings } = storeWith({ [SETTINGS_STORAGE_KEY]: '{' });
  assert.deepEqual(store.values, settingsDefaults());
  assert.equal(warnings.length, 1);
  assert.match(String(warnings[0][0]), /no son JSON válido/);
});

test('una versión distinta cae a los valores por defecto con aviso', () => {
  const { store, warnings } = storeWith({ [SETTINGS_STORAGE_KEY]: rawSettings({ version: 2 }) });
  assert.deepEqual(store.values, settingsDefaults());
  assert.match(String(warnings[0][0]), /Versión de preferencias no soportada/);
});

test('un id inválido cae a su valor por defecto', () => {
  const { store } = storeWith({
    [SETTINGS_STORAGE_KEY]: rawSettings({ activeDeckId: 'Baraja Mala', activeSpreadId: 'three-cards' }),
  });
  assert.equal(store.get('activeDeckId'), settingsDefaults().activeDeckId);
  assert.equal(store.get('activeSpreadId'), 'three-cards');
});

test('un booleano con otro tipo cae a su valor por defecto', () => {
  const { store } = storeWith({ [SETTINGS_STORAGE_KEY]: rawSettings({ showDebugBar: 'true' }) });
  assert.equal(store.get('showDebugBar'), false);
});

test('los campos desconocidos se descartan', () => {
  const { store } = storeWith({ [SETTINGS_STORAGE_KEY]: rawSettings({ campoRaro: 42 }) });
  assert.equal('campoRaro' in store.values, false);
});

test('patch conserva el resto y persiste la versión', () => {
  const { store, storage } = storeWith();
  store.patch({ showDebugBar: true });
  store.patch({ activeSpreadId: 'three-cards' });
  assert.equal(store.get('showDebugBar'), true);
  assert.equal(store.get('activeSpreadId'), 'three-cards');
  const saved = JSON.parse(storage.read(SETTINGS_STORAGE_KEY));
  assert.equal(saved.version, SETTINGS_VERSION);
  assert.equal(saved.showDebugBar, true);
  assert.equal(saved.activeSpreadId, 'three-cards');
  assert.equal(saved.showSpreadStrip, true);
});

test('patch ignora claves que no pertenecen al esquema', () => {
  const { store, storage } = storeWith();
  store.patch({ intruso: 'x' });
  const saved = JSON.parse(storage.read(SETTINGS_STORAGE_KEY));
  assert.equal('intruso' in saved, false);
});

test('clear borra la clave y vuelve a los valores por defecto', () => {
  const { store, storage } = storeWith({
    [SETTINGS_STORAGE_KEY]: rawSettings({ showDebugBar: true }),
  });
  store.clear();
  assert.deepEqual(store.values, settingsDefaults());
  assert.equal(storage.has(SETTINGS_STORAGE_KEY), false);
  assert.equal(store.isAvailable(), true);
});

test('un localStorage bloqueado deja la app en memoria', () => {
  const broken = {
    getItem: () => { throw new Error('bloqueado'); },
    setItem: () => { throw new Error('bloqueado'); },
    removeItem: () => { throw new Error('bloqueado'); },
  };
  const warnings = [];
  const store = createSettingsStore({ storage: broken, warn: (...args) => warnings.push(args) });
  assert.deepEqual(store.values, settingsDefaults());
  assert.equal(store.isAvailable(), false);
  assert.equal(warnings.length, 1);
});

test('un fallo al escribir conserva el cambio en memoria y avisa', () => {
  const failingWrite = {
    getItem: () => null,
    setItem: () => { throw new Error('cuota'); },
    removeItem: () => {},
  };
  const warnings = [];
  const store = createSettingsStore({ storage: failingWrite, warn: (...args) => warnings.push(args) });
  store.patch({ showCardDescription: false });
  assert.equal(store.get('showCardDescription'), false);
  assert.equal(store.isAvailable(), false);
  assert.match(String(warnings[0][0]), /No se pudieron guardar las preferencias/);
});

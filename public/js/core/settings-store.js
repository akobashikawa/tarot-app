// Preferencias persistentes (SPEC 15/46): una única clave versionada con ids y
// booleanos. El esquema declara tipo, patrón y valor por defecto de cada campo,
// así que leer, escribir y restaurar no repiten la lista ni el `typeof`.
//
// Puro: la persistencia entra como `storage` inyectable (localStorage en la
// app, un doble en las pruebas) y no conoce Vue ni el DOM.

import {
  DECK_ID_PATTERN, SPREAD_ID_PATTERN, DEFAULT_DECK_ID, DEFAULT_SPREAD_ID,
} from './constants.js';

export const SETTINGS_STORAGE_KEY = 'tarot:settings:v1';
export const SETTINGS_VERSION = 1;

export const SETTINGS_FIELDS = [
  { key: 'activeDeckId', kind: 'id', pattern: DECK_ID_PATTERN, fallback: DEFAULT_DECK_ID },
  { key: 'activeSpreadId', kind: 'id', pattern: SPREAD_ID_PATTERN, fallback: DEFAULT_SPREAD_ID },
  { key: 'showDebugBar', kind: 'boolean', fallback: false },
  { key: 'showSpreadStrip', kind: 'boolean', fallback: true },
  { key: 'showCardDescription', kind: 'boolean', fallback: true },
  { key: 'showPositionDescription', kind: 'boolean', fallback: true },
  { key: 'reversedCards', kind: 'boolean', fallback: false },
];

export const settingsDefaults = () =>
  Object.fromEntries(SETTINGS_FIELDS.map((field) => [field.key, field.fallback]));

export const createSettingsStore = ({ storage = null, warn = console.warn } = {}) => {
  let available = true;

  // `localStorage` puede lanzar al acceso, así que se resuelve dentro del try.
  const target = () => storage ?? globalThis.localStorage;

  const read = () => {
    const values = settingsDefaults();
    let raw;
    try {
      raw = target().getItem(SETTINGS_STORAGE_KEY);
    } catch (err) {
      available = false;
      warn('No se pudo acceder a localStorage; se usan los valores por defecto.', err);
      return values;
    }
    if (!raw) return values;
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      warn('Las preferencias guardadas no son JSON válido; se usan los valores por defecto.', err);
      return values;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      warn('Las preferencias guardadas no tienen el formato esperado; se usan los valores por defecto.');
      return values;
    }
    if (parsed.version !== SETTINGS_VERSION) {
      warn(`Versión de preferencias no soportada (${parsed.version}); se usan los valores por defecto.`);
      return values;
    }
    for (const field of SETTINGS_FIELDS) {
      const value = parsed[field.key];
      if (field.kind === 'id') {
        if (typeof value === 'string' && field.pattern.test(value)) values[field.key] = value;
      } else if (typeof value === 'boolean') {
        values[field.key] = value;
      }
    }
    return values;
  };

  let stored = read();
  const snapshot = () => ({ ...stored });

  return {
    get values() { return snapshot(); },
    get: (key) => stored[key],
    patch: (values) => {
      const known = Object.fromEntries(
        SETTINGS_FIELDS
          .filter((field) => values[field.key] !== undefined)
          .map((field) => [field.key, values[field.key]]),
      );
      stored = { ...stored, ...known, version: SETTINGS_VERSION };
      try {
        target().setItem(SETTINGS_STORAGE_KEY, JSON.stringify(stored));
        available = true;
      } catch (err) {
        available = false;
        warn('No se pudieron guardar las preferencias; los cambios duran solo esta sesión.', err);
      }
      return snapshot();
    },
    clear: () => {
      stored = settingsDefaults();
      try {
        target().removeItem(SETTINGS_STORAGE_KEY);
        available = true;
      } catch (err) {
        available = false;
        warn('No se pudieron borrar las preferencias guardadas.', err);
      }
      return snapshot();
    },
    isAvailable: () => available,
  };
};

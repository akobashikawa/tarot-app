// Registro y carga de mazos y tiradas (SPEC 09/12/13/18/47): una sola
// fontanería para las dos clases de recurso. La isla incrustada, el fetch, el
// registro y la cadena de arranque se escriben una vez.
//
// Depende de Vue (`ref`) y del DOM (islas).

import { DECK_ID_PATTERN, SPREAD_ID_PATTERN } from '../core/constants.js';
import { parseDeck } from '../core/deck-contract.js';
import { parseSpread } from '../core/spread-contract.js';

const uniqueIds = (ids) => [...new Set(ids.filter((id) => typeof id === 'string' && id))];
const islandText = (id) => document.getElementById(id)?.textContent ?? '';
const capitalized = (word) => word[0].toUpperCase() + word.slice(1);

const requestText = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`no se pudo leer ${url} (${response.status})`);
  return response.text();
};

// Copia de una tirada para el estado: las posiciones parten vacías
// (card: null) y se van llenando al colocar cartas del mazo.
export const copySpread = (definition) => ({
  id: definition.id,
  name: definition.name,
  location: { ...definition.location },
  positions: definition.positions.map((position) => ({
    name: position.name,
    description: position.description,
    'description-alt': position['description-alt'],
    location: { ...position.location },
    rotation: position.rotation, // 0 vertical, 90 cruzada (SPEC 08)
    card: null, // hueco vacío hasta que se coloca una carta
  })),
});

const DECK_KIND = {
  noun: 'mazo',
  idPattern: DECK_ID_PATTERN,
  islandId: 'built-in-onboarding-deck',
  parse: parseDeck,
  file: (id) => `decks/${id}/deck.json`,
  copy: (definition) => definition,
};

const SPREAD_KIND = {
  noun: 'tirada',
  idPattern: SPREAD_ID_PATTERN,
  islandId: 'built-in-onboarding-spread',
  parse: parseSpread,
  file: (id) => `spreads/${id}.json`,
  copy: copySpread,
};

export const createResourceLoader = (kind, { request = requestText, readIsland = islandText } = {}) => {
  const { ref } = globalThis.Vue;
  // Isla incrustada: pasa por el mismo parseo y validación que un archivo
  // externo. Un bloque inválido es un error de desarrollo y detiene el arranque.
  const builtIn = (() => {
    try {
      return kind.parse(readIsland(kind.islandId));
    } catch (err) {
      throw new Error(`${capitalized(kind.noun)} de onboarding inválido: ${err.message}`);
    }
  })();

  const list = ref([builtIn]);
  const byId = (id) => list.value.find((item) => item.id === id) ?? null;
  const fallback = () => list.value[0];

  // Registra un recurso ya validado: reemplaza por id o inserta.
  const register = (definition) => {
    const index = list.value.findIndex((item) => item.id === definition.id);
    if (index === -1) list.value.push(definition);
    else list.value[index] = definition;
  };

  // Carga externa por id, validada con el id del archivo y registrada solo si
  // es válida. Un fallo de red, JSON o contrato no registra nada.
  const load = async (id) => {
    if (!kind.idPattern.test(id)) {
      throw new Error(`id de ${kind.noun} inválido: "${id}"`);
    }
    const url = kind.file(id);
    const definition = kind.parse(await request(url), id);
    register(definition);
    return definition;
  };

  // Cadena de arranque: un id registrado se activa sin fetch; uno externo se
  // carga, se valida y se registra. Si la guardia de activación lo impide, la
  // cadena se detiene; si la carga falla, se prueba el siguiente id.
  const boot = async (candidates, activate, { onExhausted = null } = {}) => {
    for (const id of uniqueIds(candidates)) {
      try {
        const definition = byId(id) ?? await load(id);
        activate(definition);
        return;
      } catch (err) {
        console.warn(`No se pudo cargar el ${kind.noun} "${id}"; se prueba el siguiente.`, err);
      }
    }
    if (onExhausted) onExhausted();
  };

  // Registra recursos conocidos para el administrador, sin activarlos.
  const preload = async (ids) => {
    for (const id of uniqueIds(ids)) {
      if (byId(id)) continue;
      try {
        await load(id);
      } catch (err) {
        console.warn(`No se pudo registrar el ${kind.noun} "${id}" para el administrador.`, err);
      }
    }
  };

  return { builtIn, list, byId, fallback, register, load, boot, preload, copy: kind.copy };
};

// Los cargadores concretos se crean en el arranque de la app: así el módulo
// se puede importar sin DOM (pruebas) y la isla se lee cuando toca.
export const createDeckLoader = (options) => createResourceLoader(DECK_KIND, options);
export const createSpreadLoader = (options) => createResourceLoader(SPREAD_KIND, options);

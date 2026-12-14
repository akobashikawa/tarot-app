// Registro y carga de mazos y tiradas (SPEC 09/12/13/18): islas
// incrustadas, fetch externo y listas reactivas compartidas. Depende de Vue
// (`ref`) y del DOM (islas).

import { DECK_ID_PATTERN, SPREAD_ID_PATTERN } from '../core/constants.js';
import { parseDeck } from '../core/deck-contract.js';
import { parseSpread } from '../core/spread-contract.js';

const { ref } = Vue;

// Mazo de onboarding (SPEC 18): único mazo incrustado. Se lee de una
// isla JSON de la propia página y pasa por el mismo parseo y validación
// que un deck.json externo. Un bloque inválido es un error de desarrollo
// y detiene el arranque.
export const builtInDeck = (() => {
  const raw = document.getElementById('built-in-onboarding-deck')?.textContent ?? '';
  try {
    return parseDeck(raw);
  } catch (err) {
    throw new Error(`Mazo de onboarding inválido: ${err.message}`);
  }
})();

// Mazos conocidos por la app (SPEC 09/12/18), como lista reactiva
// compartida por el cargador y la vista; el onboarding es el respaldo
// y queda activo hasta que el arranque active otro mazo
export const availableDecks = ref([builtInDeck]);

// Registra un mazo ya validado: reemplaza el de su id o lo inserta
export const registerDeck = (deck) => {
  const deckIndex = availableDecks.value.findIndex((candidateDeck) => candidateDeck.id === deck.id);
  if (deckIndex === -1) {
    availableDecks.value.push(deck);
  } else {
    availableDecks.value[deckIndex] = deck;
  }
};

// Carga un mazo externo por id: decks/[id]/deck.json, validado con el
// id de la carpeta (expectedId) y registrado solo si es válido. Un
// fallo de red, de JSON o de contrato no registra nada.
export const loadDeck = async (id) => {
  if (!DECK_ID_PATTERN.test(id)) {
    throw new Error(`id de mazo inválido: "${id}"`);
  }
  const response = await fetch(`decks/${id}/deck.json`);
  if (!response.ok) {
    throw new Error(`no se pudo leer decks/${id}/deck.json (${response.status})`);
  }
  const deck = parseDeck(await response.text(), id);
  registerDeck(deck);
  return deck;
};

// Tirada de onboarding (SPEC 18): única tirada incrustada. Se lee de
// una isla JSON y pasa por el mismo parseo y validación que un
// spreads/<id>.json externo. Un bloque inválido detiene el arranque.
export const builtInSpread = (() => {
  const raw = document.getElementById('built-in-onboarding-spread')?.textContent ?? '';
  try {
    return parseSpread(raw);
  } catch (err) {
    throw new Error(`Tirada de onboarding inválida: ${err.message}`);
  }
})();

// Tiradas conocidas por la app (SPEC 08/13/18), como lista reactiva
// compartida por el cargador y la vista. El onboarding es el respaldo
// y queda activo hasta que el arranque active otra tirada.
export const availableSpreads = ref([builtInSpread]);

// Registra una tirada ya validada: reemplaza la de su id o la inserta
export const registerSpread = (spread) => {
  const spreadIndex = availableSpreads.value.findIndex((candidateSpread) => candidateSpread.id === spread.id);
  if (spreadIndex === -1) {
    availableSpreads.value.push(spread);
  } else {
    availableSpreads.value[spreadIndex] = spread;
  }
};

// Carga una tirada externa por id: spreads/[id].json, validado con el
// id del archivo (expectedId) y registrado solo si es válido. Un fallo
// de red, de JSON o de contrato no registra nada.
export const loadSpread = async (id) => {
  if (!SPREAD_ID_PATTERN.test(id)) {
    throw new Error(`id de tirada inválido: "${id}"`);
  }
  const response = await fetch(`spreads/${id}.json`);
  if (!response.ok) {
    throw new Error(`no se pudo leer spreads/${id}.json (${response.status})`);
  }
  const spread = parseSpread(await response.text(), id);
  registerSpread(spread);
  return spread;
};

// Definición de una tirada por id; si el id no existe, la inicial
export const getSpreadDefinition = (id) =>
  availableSpreads.value.find((spread) => spread.id === id) ?? availableSpreads.value[0];

// Copia de una tirada para el estado: las posiciones parten vacías
// (card: null) y se van llenando al colocar cartas del mazo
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

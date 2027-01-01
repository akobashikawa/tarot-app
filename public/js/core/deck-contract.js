// Contrato de la baraja (SPEC 09/12): validación y parseo, más los ayudantes de
// forma que comparte con el contrato de tiradas. Puro: sin Vue y sin DOM.

import {
  DECK_ID_PATTERN, DECK_IMAGE_FIT_VALUES, CARD_DESCRIPTION_FIELDS,
} from './constants.js';

export const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

// Nombre de archivo simple: sin separadores de ruta ni «..»; el código
// compone la carpeta (decks/[id]/img/) por su cuenta
export const isSimpleFileName = (value) =>
  isNonEmptyString(value) && !value.includes('/') && !value.includes('\\') && !value.includes('..');

// Valida el contrato de baraja y devuelve la lista de errores (vacía si
// es válido). `expectedId` exige que el id coincida con la carpeta de
// la que se cargó la baraja. No normaliza ni completa datos: solo
// comprueba la forma y conserva lo que la baraja declara.
export const validateDeck = (deck, expectedId = null) => {
  if (!deck || typeof deck !== 'object' || Array.isArray(deck)) {
    return ['la baraja debe ser un objeto'];
  }
  const errors = [];
  if (!isNonEmptyString(deck.id) || !DECK_ID_PATTERN.test(deck.id)) {
    errors.push('id ausente o con formato inválido (^[a-z0-9-]+$)');
  } else if (expectedId !== null && deck.id !== expectedId) {
    errors.push(`el id "${deck.id}" no coincide con la carpeta "${expectedId}"`);
  }
  if (!isNonEmptyString(deck.name)) {
    errors.push('name ausente o vacío');
  }
  if (deck.description !== undefined && typeof deck.description !== 'string') {
    errors.push('description debe ser un string');
  }
  if (deck.backImage !== undefined && !isSimpleFileName(deck.backImage)) {
    errors.push('backImage debe ser un nombre de archivo simple');
  }
  if (deck.imageFit !== undefined && !DECK_IMAGE_FIT_VALUES.includes(deck.imageFit)) {
    errors.push('imageFit debe ser "cover" o "contain"');
  }
  if (!Array.isArray(deck.cards) || deck.cards.length === 0) {
    errors.push('cards debe ser un array no vacío');
    return errors;
  }
  const cardIds = new Set();
  deck.cards.forEach((card, index) => {
    const label = `cards[${index}]`;
    if (!card || typeof card !== 'object' || Array.isArray(card)) {
      errors.push(`${label} debe ser un objeto`);
      return;
    }
    if (!isNonEmptyString(card.id)) {
      errors.push(`${label}.id ausente o vacío`);
    } else if (cardIds.has(card.id)) {
      errors.push(`${label}.id "${card.id}" duplicado`);
    } else {
      cardIds.add(card.id);
    }
    if (!isNonEmptyString(card.name)) {
      errors.push(`${label}.name ausente o vacío`);
    }
    CARD_DESCRIPTION_FIELDS.forEach((field) => {
      if (card[field] !== undefined && typeof card[field] !== 'string') {
        errors.push(`${label}.${field} debe ser un string`);
      }
    });
    if (card.image !== undefined && !isSimpleFileName(card.image)) {
      errors.push(`${label}.image debe ser un nombre de archivo simple`);
    }
    if (card.thumbnail !== undefined && !isSimpleFileName(card.thumbnail)) {
      errors.push(`${label}.thumbnail debe ser un nombre de archivo simple`);
    }
    if (card.symbol !== undefined && !isNonEmptyString(card.symbol)) {
      errors.push(`${label}.symbol debe ser un string no vacío`);
    }
  });
  return errors;
};

// Punto único de parseo: acepta el texto JSON (deck.json o el bloque
// incrustado) o un objeto ya parseado, lo valida y lo devuelve; lanza
// Error con el detalle si no cumple el contrato
export const parseDeck = (raw, expectedId = null) => {
  let deck = raw;
  if (typeof raw === 'string') {
    try {
      deck = JSON.parse(raw);
    } catch (err) {
      throw new Error(`JSON inválido: ${err.message}`);
    }
  }
  const errors = validateDeck(deck, expectedId);
  if (errors.length > 0) {
    throw new Error(`Baraja inválida: ${errors.join('; ')}`);
  }
  return deck;
};

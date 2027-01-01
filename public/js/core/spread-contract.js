// Contrato de la tirada (SPEC 13): validación y parseo. Puro: sin Vue y sin
// DOM. El nombre de tirada no declara archivos, así que no necesita
// isSimpleFileName; comparte con la baraja el ayudante de cadena no vacía.

import { SPREAD_ID_PATTERN, POSITION_DESCRIPTION_FIELDS } from './constants.js';
import { isNonEmptyString } from './deck-contract.js';

// Valida el contrato de tirada y devuelve la lista de errores (vacía si
// es válida). `expectedId` exige que el id coincida con el archivo del
// que se cargó la tirada. No normaliza ni completa datos: solo comprueba
// la forma y conserva lo que la tirada declara.
export const validateSpread = (spread, expectedId = null) => {
  if (!spread || typeof spread !== 'object' || Array.isArray(spread)) {
    return ['la tirada debe ser un objeto'];
  }
  const errors = [];
  if (!isNonEmptyString(spread.id) || !SPREAD_ID_PATTERN.test(spread.id)) {
    errors.push('id ausente o con formato inválido (^[a-z0-9-]+$)');
  } else if (expectedId !== null && spread.id !== expectedId) {
    errors.push(`el id "${spread.id}" no coincide con el archivo "${expectedId}"`);
  }
  if (!isNonEmptyString(spread.name)) {
    errors.push('name ausente o vacío');
  }
  if (spread.description !== undefined && typeof spread.description !== 'string') {
    errors.push('description debe ser un string');
  }
  if (!spread.location || typeof spread.location !== 'object' || Array.isArray(spread.location)) {
    errors.push('location debe ser un objeto');
  } else {
    if (typeof spread.location.x !== 'number' || typeof spread.location.y !== 'number') {
      errors.push('location.x y location.y deben ser números');
    }
  }
  if (!Array.isArray(spread.positions) || spread.positions.length === 0) {
    errors.push('positions debe ser un array no vacío');
    return errors;
  }
  const positionIds = new Set();
  spread.positions.forEach((position, index) => {
    const label = `positions[${index}]`;
    if (!position || typeof position !== 'object' || Array.isArray(position)) {
      errors.push(`${label} debe ser un objeto`);
      return;
    }
    if (!isNonEmptyString(position.name)) {
      errors.push(`${label}.name ausente o vacío`);
    }
    POSITION_DESCRIPTION_FIELDS.forEach((field) => {
      if (position[field] !== undefined && typeof position[field] !== 'string') {
        errors.push(`${label}.${field} debe ser un string`);
      }
    });
    if (!position.location || typeof position.location !== 'object' || Array.isArray(position.location)) {
      errors.push(`${label}.location debe ser un objeto`);
    } else {
      if (typeof position.location.x !== 'number' || typeof position.location.y !== 'number') {
        errors.push(`${label}.location.x y ${label}.location.y deben ser números`);
      }
    }
    if (typeof position.rotation !== 'number') {
      errors.push(`${label}.rotation debe ser un número`);
    }
    if (positionIds.has(position.name)) {
      errors.push(`${label}.name "${position.name}" duplicado`);
    } else {
      positionIds.add(position.name);
    }
  });
  return errors;
};

// Punto único de parseo: acepta el texto JSON o un objeto ya parseado, lo
// valida y lo devuelve; lanza Error con el detalle si no cumple el
// contrato.
export const parseSpread = (raw, expectedId = null) => {
  let spread = raw;
  if (typeof raw === 'string') {
    try {
      spread = JSON.parse(raw);
    } catch (err) {
      throw new Error(`JSON inválido: ${err.message}`);
    }
  }
  const errors = validateSpread(spread, expectedId);
  if (errors.length > 0) {
    throw new Error(`Tirada inválida: ${errors.join('; ')}`);
  }
  return spread;
};

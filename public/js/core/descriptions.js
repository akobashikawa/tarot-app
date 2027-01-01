// Variantes de descripción (SPEC 22/29): fachada sobre los campos nombrados
// del JSON, preferencia por orientación y orden de lectura. Puro: sin Vue y
// sin DOM.

// Variantes de descripción (SPEC 22): fachada en memoria sobre los campos
// nombrados del JSON. No se normaliza el dato ni se convierte en array.
export const CARD_DESCRIPTION_VARIANTS = [
  { key: 'description', label: 'Al derecho' },
  { key: 'description-inverted', label: 'Invertida' },
  { key: 'description-extra', label: 'Datos' },
];
export const POSITION_DESCRIPTION_VARIANTS = [
  { key: 'description', label: 'Lectura principal' },
  { key: 'description-alt', label: 'Lectura alternativa' },
];
export const buildDescriptionVariants = (entity, definitions) =>
  definitions
    .map(({ key, label }) => ({ key, label, text: entity?.[key]?.trim() ?? '' }))
    .filter((variant) => variant.text);

// Clave principal según la orientación (SPEC 29): una carta invertida
// usa `description-inverted`; una al derecho, `description`. Es la misma
// preferencia para la descripción en pantalla y para la copia Markdown.
export const preferredDescriptionKey = (orientation) =>
  orientation === 'reversed' ? 'description-inverted' : 'description';

// Variante inicial según la orientación (SPEC 29): una carta invertida
// arranca en «Invertida»; si la baraja no trae ese campo, en la primera
// variante disponible. El resto del ciclo de SPEC 22 no cambia.
export const preferredDescriptionIndex = (variants, orientation) => {
  const index = variants.findIndex((variant) => variant.key === preferredDescriptionKey(orientation));
  return index === -1 ? 0 : index;
};

// Variante anterior o siguiente; null si no hay ciclo posible.
export const getAdjacentDescriptionVariant = (variants, index, offset) => {
  const count = variants.length;
  if (count < 2) return null;
  return variants[(index + offset + count) % count] ?? null;
};

// Lectura en Markdown (SPEC 27): fecha y formato de la copia. Puro: sin Vue
// y sin DOM.

import { orientationOf } from './orientation.js';
import {
  CARD_DESCRIPTION_VARIANTS, POSITION_DESCRIPTION_VARIANTS, buildDescriptionVariants,
  preferredDescriptionKey,
} from './descriptions.js';

// Lectura en Markdown (SPEC 27): funciones puras que describen la tirada
// actual sin tocar el estado ni el DOM. La copia al portapapeles las usa
// en un paso posterior.
export const formatReadingDate = (date) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

// Variante principal por clave: `description` por defecto (SPEC 22/27);
// una carta invertida pide `description-inverted` (SPEC 29). Si falta,
// la primera disponible. No depende del orden del array.
export const getPrimaryDescription = (entity, definitions, preferredKey = 'description') => {
  const variants = buildDescriptionVariants(entity, definitions);
  return variants.find((variant) => variant.key === preferredKey) ?? variants[0] ?? null;
};

// Markdown de la lectura actual. Recibe la definición de la baraja, la tirada
// en juego y la fecha de la instantánea; no consulta el estado global.
export const formatReadingMarkdown = ({ deck, spread, at }) => {
  const lines = [
    `# Lectura ${formatReadingDate(at)}`,
    '',
    `- **Baraja:** ${deck.name} (${deck.id})`,
    `- **Tirada:** ${spread.name} (${spread.id})`,
    '',
  ];

  spread.positions.forEach((position, index) => {
    const positionVariant = getPrimaryDescription(position, POSITION_DESCRIPTION_VARIANTS);
    const positionAlt = position['description-alt']?.trim();

    lines.push(`## ${index + 1}. ${position.name}`, '');
    lines.push(`**Posición:** ${positionVariant?.text ?? '—'}`, '');
    if (positionAlt) lines.push(`[Alternativa: ${positionAlt}]`, '');

    if (!position.card) {
      lines.push('**Carta:** —', '');
      return;
    }
    if (!position.card.faceUp) {
      lines.push('**Carta:** (boca abajo, sin revelar)', '');
      return;
    }

    const orientation = orientationOf(position.card);
    const cardVariant = getPrimaryDescription(
      position.card,
      CARD_DESCRIPTION_VARIANTS,
      preferredDescriptionKey(orientation));
    const cardLabel = cardVariant ? ` · ${cardVariant.label}` : '';
    lines.push(`**Carta:** ${position.card.name}${cardLabel}`, '');
    if (cardVariant?.text) lines.push(cardVariant.text, '');

    // Referencia al derecho: la lectura principal de una carta invertida
    // es la invertida; la al derecho se conserva como texto de apoyo.
    if (orientation === 'reversed') {
      const uprightText = position.card.description?.trim();
      if (uprightText) lines.push(`[Al derecho: ${uprightText}]`, '');
    }

    const cardExtra = position.card['description-extra']?.trim();
    if (cardExtra) lines.push(`[Datos: ${cardExtra}]`, '');
  });

  return `${lines.join('\n').trimEnd()}\n`;
};

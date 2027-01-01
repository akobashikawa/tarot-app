// Constantes del dominio (SPEC 09/12/13/15/18): patrones de id, barajas y
// tiradas por defecto, recursos precargados, campos del contrato y clave de
// preferencias. Puro: sin Vue y sin DOM (SPEC 45).

// El código solo conoce la forma de una baraja, no sus palos, rangos ni
// tipo: cualquier baraja que cumpla el contrato se consume como dato.
// El id viaja a rutas (decks/[id]/…), así que solo admite minúsculas,
// dígitos y guiones.
export const DECK_ID_PATTERN = /^[a-z0-9-]+$/;

// Baraja por default al arrancar (SPEC 12/18): por HTTP se carga
// decks/rws/deck.json; si no se puede, se mantiene el onboarding
// incrustado como respaldo offline.
export const DEFAULT_DECK_ID = 'rws';
// Baraja de respaldo embebida (SPEC 18): permite arrancar por file://.
export const ONBOARDING_DECK_ID = 'onboarding';
// Recursos externos que el administrador registra al arrancar por HTTP
// para que aparezcan como opciones, sin activarlos ni descubrir carpetas.
export const PRELOAD_DECK_IDS = ['french', 'marseille'];
export const PRELOAD_SPREAD_IDS = [
  'celtic-cross', // respaldo de restauración si la activa es una variante
  'three-cards-mind-body-spirit',
  'three-cards-present-past-future',
  'three-cards-situation-action-result',
  'three-cards-you-them-relationship',
];

// Ajuste de las imágenes de carta dentro de la caja 8:13. `cover` es el
// valor histórico (llena y recorta); `contain` muestra la imagen completa
// y deja bandas laterales. Es una propiedad de la baraja, no de cada carta.
export const DECK_IMAGE_FIT_VALUES = ['cover', 'contain'];

// Campos de descripción admitidos por el contrato (SPEC 22). Son
// opcionales, pero si existen deben ser strings.
export const CARD_DESCRIPTION_FIELDS = ['description', 'description-inverted', 'description-extra'];
export const POSITION_DESCRIPTION_FIELDS = ['description', 'description-alt'];

// El código solo conoce la forma de una tirada, no sus posiciones ni su
// tipo: cualquier tirada que cumpla el contrato se consume como dato.
// El id viaja a rutas (spreads/[id].json), así que solo admite minúsculas,
// dígitos y guiones.
export const SPREAD_ID_PATTERN = /^[a-z0-9-]+$/;

// Tirada por default al arrancar (SPEC 13/18): por HTTP se carga
// spreads/celtic-cross.json; si no se puede, se mantiene la tirada de
// onboarding incrustada como respaldo offline.
export const DEFAULT_SPREAD_ID = 'celtic-cross';
// Tirada de respaldo embebida (SPEC 18): permite arrancar por file://.
export const ONBOARDING_SPREAD_ID = 'onboarding';

// Las preferencias viven en core/settings-store.js (SPEC 46).

// Catálogo de comandos (SPEC 31/34/35/41/46/50): única fuente de los metadatos
// de cada comando —etiqueta, tono, zona, teclas extra y política de
// ejecución—. No contiene funciones: `run` se vincula en app.js.
//
// El orden de las entradas fija el orden de las teclas extra y, con él, el de
// las filas generadas de la ayuda. Las teclas de zona NO se declaran aquí:
// `KEY_GRID` sigue siendo la fuente del diagrama físico y este catálogo solo
// aporta la zona de cada comando. Las teclas de la cuadrícula y de la carta
// ampliada (SPEC 49/50) viven en `keys.deckGrid`/`keys.deckGridExpanded`,
// junto a las de la tirada y las extra de la baraja.

export const TONE_NAMES = ['spreads', 'deck', 'danger', 'help'];

export const COMMAND_CATALOG = {
  openSpreadsScreen: {
    label: 'Ir a la tirada', zone: 'top-left', tone: 'spreads', guarded: true,
  },
  openDeckGrid: {
    label: 'Ver las cartas en cuadrícula', zone: 'bottom-left', tone: 'deck', guarded: true,
  },
  showOverlays: {
    label: 'Mostrar franjas y descripciones', keys: { deck: ['KeyS'], spreads: ['KeyS'] },
  },
  openDeckScreen: {
    label: 'Volver a la baraja',
    keys: {
      spreads: ['KeyQ'], deckGrid: ['KeyQ'], deckGridExpanded: ['KeyQ'],
    },
  },
  toggleHelp: {
    label: 'Abrir o cerrar la ayuda', zone: 'top-right', tone: 'help',
    button: 'help-button', keys: { spreads: ['KeyE'] },
  },
  shuffleDeck: {
    label: 'Barajar', guarded: true, queueable: true, keys: { deck: ['KeyB'] },
  },
  invertTopCard: {
    label: 'Invertir la cima', tone: 'deck', guarded: true, keys: { deck: ['KeyR'] },
  },
  flipTopCard: {
    label: 'Voltear la cima', guarded: true, keys: { deck: ['Enter', 'NumpadEnter', 'Space'] },
  },
  invertSelectedCard: {
    label: 'Invertir la carta seleccionada', tone: 'deck', keys: { spreads: ['KeyR'] },
  },
  moveSelectionNext: {
    label: 'Siguiente posición', keys: { spreads: ['KeyN', 'ArrowRight', 'ArrowUp'] },
  },
  moveSelectionPrevious: {
    label: 'Posición anterior', keys: { spreads: ['KeyP', 'ArrowLeft', 'ArrowDown'] },
  },
  confirmSelection: {
    label: 'Colocar o voltear la posición', keys: { spreads: ['Enter', 'NumpadEnter', 'Space'] },
  },
  moveGridSelectionNext: {
    label: 'Siguiente carta en la cuadrícula', keys: { deckGrid: ['ArrowRight', 'ArrowDown'] },
  },
  moveGridSelectionPrevious: {
    label: 'Carta anterior en la cuadrícula', keys: { deckGrid: ['ArrowLeft', 'ArrowUp'] },
  },
  gridNextPage: {
    label: 'Página siguiente de la cuadrícula', keys: { deckGrid: ['PageDown'] },
  },
  gridPreviousPage: {
    label: 'Página anterior de la cuadrícula', keys: { deckGrid: ['PageUp'] },
  },
  flipGridCard: {
    label: 'Voltear la carta seleccionada en la cuadrícula', tone: 'deck',
    keys: { deckGrid: ['Enter', 'NumpadEnter', 'Space'] },
  },
  copyReading: { label: 'Copiar la lectura' },
  selectPosition: { label: 'Seleccionar una posición' },
  placeTopCard: {
    label: 'Colocar la cima en la posición activa', zone: 'top', tone: 'spreads',
    guarded: true, queueable: true, keys: { deck: ['ArrowUp'] },
  },
  advanceDeck: {
    label: 'Pasar la cima al fondo', zone: 'left', tone: 'deck',
    guarded: true, queueable: true, keys: { deck: ['ArrowLeft'] },
  },
  bringBottomToTop: {
    label: 'Traer la carta del fondo', zone: 'right', tone: 'deck',
    guarded: true, queueable: true, keys: { deck: ['ArrowRight'] },
  },
  recallLastPlacedCard: {
    label: 'Devolver la última carta colocada', zone: 'bottom', tone: 'spreads',
    guarded: true, queueable: true, keys: { deck: ['ArrowDown'] },
  },
  turnDeck: {
    label: 'Voltear la baraja', zone: 'bottom-right', tone: 'deck',
  },
  cutDeckAtSelected: {
    label: 'Cortar la baraja en la carta seleccionada', tone: 'deck',
    keys: { deckGrid: ['KeyK'], deckGridExpanded: ['KeyK'] },
  },
  expandPreviousCard: {
    label: 'Ampliar la carta anterior',
    keys: { deckGridExpanded: ['ArrowLeft', 'ArrowUp', 'PageUp'] },
  },
  expandNextCard: {
    label: 'Ampliar la carta siguiente',
    keys: { deckGridExpanded: ['ArrowRight', 'ArrowDown', 'PageDown'] },
  },
  toggleExpandedOverlays: {
    label: 'Mostrar u ocultar la descripción de la carta ampliada',
    keys: {
      deckGridExpanded: ['Enter', 'NumpadEnter', 'Space', 'KeyS'],
    },
  },
};

// Tablas derivadas (SPEC 46): comando por zona, mapa de teclas de la baraja y
// reflejo visual (comando -> zona). El diagrama físico entra como parámetro
// para que el catálogo no dependa de la vista y la derivación se pueda
// probar sin Vue.
export const createCommandTables = ({ keyGrid, zoneOrder }) => {
  const zoneCommands = Object.fromEntries(zoneOrder.map((zone) => [
    zone,
    Object.keys(COMMAND_CATALOG).find((id) => COMMAND_CATALOG[id].zone === zone),
  ]));

  const keysFor = (screen) => Object.fromEntries(
    Object.entries(COMMAND_CATALOG).flatMap(([id, meta]) =>
      (meta.keys?.[screen] ?? []).map((code) => [code, id])),
  );

  return {
    zoneCommands,
    keymapDeck: {
      ...Object.fromEntries(Object.entries(keyGrid).map(([code, cell]) => [
        code, zoneCommands[cell.zone],
      ])),
      ...keysFor('deck'),
    },
    keymapSpreads: keysFor('spreads'),
    keymapDeckGrid: keysFor('deckGrid'),
    keymapDeckGridExpanded: keysFor('deckGridExpanded'),
    keyFeedback: Object.fromEntries(
      Object.entries(keyGrid).map(([code, cell]) => [zoneCommands[cell.zone], cell]),
    ),
  };
};

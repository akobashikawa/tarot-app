// Catálogo de comandos (SPEC 31/34/35/41/46): única fuente de los metadatos
// de cada comando —etiqueta, tono, zona, teclas extra y política de
// ejecución—. No contiene funciones: `run` se vincula en app.js.
//
// El orden de las entradas fija el orden de las teclas extra y, con él, el de
// las filas generadas de la ayuda: primero las teclas de la tirada
// (S, Q, E, R, N, P, Enter) y después las extra del mazo (S, B, R, Enter,
// flechas). Las teclas de zona NO se declaran aquí: `KEY_GRID` sigue siendo la
// fuente del diagrama físico y este catálogo solo aporta la zona de cada
// comando.

export const COMMAND_TONES = ['spreads', 'deck', 'danger', 'help'];

export const COMMAND_CATALOG = {
  openSpreadsScreen: {
    label: 'Ir a la tirada', zone: 'top-left', tone: 'spreads', guarded: true,
  },
  showOverlays: {
    label: 'Mostrar franjas y descripciones', keys: { deck: ['KeyS'], spreads: ['KeyS'] },
  },
  openDeckScreen: {
    label: 'Volver al mazo', keys: { spreads: ['KeyQ'] },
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
    label: 'Voltear el mazo', zone: 'bottom-right', tone: 'deck',
  },
  resetDeckAndSpread: {
    label: 'Restablecer mazo y tirada', zone: 'bottom-left', tone: 'danger', guarded: true,
  },
};

// Tablas derivadas (SPEC 46): comando por zona, mapa de teclas del mazo y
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
    keyFeedback: Object.fromEntries(
      Object.entries(keyGrid).map(([code, cell]) => [zoneCommands[cell.zone], cell]),
    ),
  };
};

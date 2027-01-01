import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMAND_CATALOG, TONE_NAMES, createCommandTables,
} from '../public/js/core/command-catalog.js';

// Copia del diagrama físico y del orden de zonas de app.js. El catálogo los
// recibe como parámetros para no depender de la vista; esta copia fija la
// integración y detecta un cambio de rejilla no intencionado.
const ZONE_ORDER = [
  'top-left', 'top-right', 'bottom-right', 'bottom-left',
  'top', 'left', 'right', 'bottom',
];
const KEY_GRID = {
  KeyQ: { kind: 'corner', zone: 'top-left' },
  KeyW: { kind: 'side', zone: 'top' },
  KeyE: { kind: 'corner', zone: 'top-right' },
  KeyA: { kind: 'side', zone: 'left' },
  KeyD: { kind: 'side', zone: 'right' },
  KeyZ: { kind: 'corner', zone: 'bottom-left' },
  KeyX: { kind: 'side', zone: 'bottom' },
  KeyC: { kind: 'corner', zone: 'bottom-right' },
};

const tables = createCommandTables({ keyGrid: KEY_GRID, zoneOrder: ZONE_ORDER });

test('el catálogo cubre los 28 comandos', () => {
  assert.equal(Object.keys(COMMAND_CATALOG).length, 28);
});

test('toda entrada tiene una etiqueta no vacía', () => {
  for (const [id, meta] of Object.entries(COMMAND_CATALOG)) {
    assert.equal(typeof meta.label, 'string', id);
    assert.ok(meta.label.trim().length > 0, id);
  }
});

test('las etiquetas no se repiten', () => {
  const labels = Object.values(COMMAND_CATALOG).map((meta) => meta.label);
  assert.equal(new Set(labels).size, labels.length);
});

test('los tonos son conocidos o quedan sin tono', () => {
  for (const [id, meta] of Object.entries(COMMAND_CATALOG)) {
    if (meta.tone === undefined) continue;
    assert.ok(TONE_NAMES.includes(meta.tone), id);
  }
});

test('cada zona del diagrama tiene exactamente un comando', () => {
  assert.deepEqual(Object.keys(tables.zoneCommands), ZONE_ORDER);
  const assigned = Object.values(tables.zoneCommands);
  assert.equal(new Set(assigned).size, assigned.length);
  for (const id of assigned) assert.ok(id && COMMAND_CATALOG[id], String(id));
});

test('ninguna tecla se declara en dos comandos de la misma pantalla', () => {
  for (const screen of ['deck', 'spreads', 'deckGrid', 'deckGridExpanded']) {
    const codes = Object.entries(COMMAND_CATALOG)
      .flatMap(([id, meta]) => (meta.keys?.[screen] ?? []).map((code) => [code, id]));
    const seen = new Map();
    for (const [code, id] of codes) {
      assert.equal(seen.has(code), false, `${screen}: ${code} en ${seen.get(code)} y ${id}`);
      seen.set(code, id);
    }
  }
});

test('el mapa de la baraja conserva la rejilla y las teclas extra', () => {
  assert.deepEqual(Object.keys(tables.keymapDeck), [
    'KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyD', 'KeyZ', 'KeyX', 'KeyC',
    'KeyS', 'KeyB', 'KeyR', 'Enter', 'NumpadEnter', 'Space',
    'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown',
  ]);
  assert.deepEqual(tables.keymapDeck, {
    KeyQ: 'openSpreadsScreen',
    KeyW: 'placeTopCard',
    KeyE: 'toggleHelp',
    KeyA: 'advanceDeck',
    KeyD: 'bringBottomToTop',
    KeyZ: 'openDeckGrid',
    KeyX: 'recallLastPlacedCard',
    KeyC: 'turnDeck',
    KeyS: 'showOverlays',
    KeyB: 'shuffleDeck',
    KeyR: 'invertTopCard',
    Enter: 'flipTopCard',
    NumpadEnter: 'flipTopCard',
    Space: 'flipTopCard',
    ArrowUp: 'placeTopCard',
    ArrowLeft: 'advanceDeck',
    ArrowRight: 'bringBottomToTop',
    ArrowDown: 'recallLastPlacedCard',
  });
});

test('el mapa de la tirada conserva sus teclas y su orden', () => {
  assert.deepEqual(Object.keys(tables.keymapSpreads), [
    'KeyS', 'KeyQ', 'KeyE', 'KeyR', 'KeyN', 'ArrowRight', 'ArrowUp',
    'KeyP', 'ArrowLeft', 'ArrowDown', 'Enter', 'NumpadEnter', 'Space',
  ]);
  assert.deepEqual(tables.keymapSpreads, {
    KeyS: 'showOverlays',
    KeyQ: 'openDeckScreen',
    KeyE: 'toggleHelp',
    KeyR: 'invertSelectedCard',
    KeyN: 'moveSelectionNext',
    ArrowRight: 'moveSelectionNext',
    ArrowUp: 'moveSelectionNext',
    KeyP: 'moveSelectionPrevious',
    ArrowLeft: 'moveSelectionPrevious',
    ArrowDown: 'moveSelectionPrevious',
    Enter: 'confirmSelection',
    NumpadEnter: 'confirmSelection',
    Space: 'confirmSelection',
  });
});

test('el mapa de la cuadrícula deriva sus teclas y conserva el orden', () => {
  assert.deepEqual(Object.keys(tables.keymapDeckGrid), [
    'KeyQ', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp',
    'PageDown', 'PageUp', 'Enter', 'NumpadEnter', 'Space', 'KeyK',
  ]);
  assert.deepEqual(tables.keymapDeckGrid, {
    KeyQ: 'openDeckScreen',
    ArrowRight: 'moveGridSelectionNext',
    ArrowDown: 'moveGridSelectionNext',
    ArrowLeft: 'moveGridSelectionPrevious',
    ArrowUp: 'moveGridSelectionPrevious',
    PageDown: 'gridNextPage',
    PageUp: 'gridPreviousPage',
    Enter: 'flipGridCard',
    NumpadEnter: 'flipGridCard',
    Space: 'flipGridCard',
    KeyK: 'cutDeckAtSelected',
  });
});

test('la carta ampliada tiene su propio mapa con navegación, corte y descripción', () => {
  assert.deepEqual(Object.keys(tables.keymapDeckGridExpanded), [
    'KeyQ', 'KeyK',
    'ArrowLeft', 'ArrowUp', 'PageUp',
    'ArrowRight', 'ArrowDown', 'PageDown',
    'Enter', 'NumpadEnter', 'Space', 'KeyS',
  ]);
  assert.deepEqual(tables.keymapDeckGridExpanded, {
    KeyQ: 'openDeckScreen',
    KeyK: 'cutDeckAtSelected',
    ArrowLeft: 'expandPreviousCard',
    ArrowUp: 'expandPreviousCard',
    PageUp: 'expandPreviousCard',
    ArrowRight: 'expandNextCard',
    ArrowDown: 'expandNextCard',
    PageDown: 'expandNextCard',
    Enter: 'toggleExpandedOverlays',
    NumpadEnter: 'toggleExpandedOverlays',
    Space: 'toggleExpandedOverlays',
    KeyS: 'toggleExpandedOverlays',
  });
  assert.deepEqual(COMMAND_CATALOG.openDeckScreen.keys, {
    spreads: ['KeyQ'],
    deckGrid: ['KeyQ'],
    deckGridExpanded: ['KeyQ'],
  });
  assert.equal(COMMAND_CATALOG.cutDeckAtSelected.tone, 'deck');
});

test('el reflejo visual asocia comando y celda de la rejilla', () => {
  assert.deepEqual(tables.keyFeedback, {
    openSpreadsScreen: { kind: 'corner', zone: 'top-left' },
    placeTopCard: { kind: 'side', zone: 'top' },
    toggleHelp: { kind: 'corner', zone: 'top-right' },
    advanceDeck: { kind: 'side', zone: 'left' },
    bringBottomToTop: { kind: 'side', zone: 'right' },
    openDeckGrid: { kind: 'corner', zone: 'bottom-left' },
    recallLastPlacedCard: { kind: 'side', zone: 'bottom' },
    turnDeck: { kind: 'corner', zone: 'bottom-right' },
  });
});

test('la política de ejecución se declara en el catálogo', () => {
  assert.equal(COMMAND_CATALOG.turnDeck.guarded, undefined);
  assert.equal(COMMAND_CATALOG.turnDeck.queueable, undefined);
  assert.equal(COMMAND_CATALOG.flipTopCard.guarded, true);
  assert.equal(COMMAND_CATALOG.flipTopCard.queueable, undefined);
  assert.equal(COMMAND_CATALOG.shuffleDeck.queueable, true);
  assert.equal(COMMAND_CATALOG.openSpreadsScreen.guarded, true);
  assert.equal(COMMAND_CATALOG.openDeckGrid.guarded, true);
  assert.equal(COMMAND_CATALOG.openDeckGrid.zone, 'bottom-left');
  assert.equal(COMMAND_CATALOG.openDeckGrid.tone, 'deck');
  assert.equal(COMMAND_CATALOG.flipGridCard.tone, 'deck');
});

test('el reset ya no vive en el catálogo de comandos', () => {
  assert.equal(Object.hasOwn(COMMAND_CATALOG, 'resetDeckAndSpread'), false);
  assert.equal(Object.values(tables.zoneCommands).includes('resetDeckAndSpread'), false);
  assert.equal(Object.values(tables.keyFeedback).includes('resetDeckAndSpread'), false);
});

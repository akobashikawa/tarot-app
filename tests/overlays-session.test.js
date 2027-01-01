import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { createOverlaysSession } from '../public/js/ui/overlays-session.js';

globalThis.Vue = Vue;

const setup = (screen = 'deck') => {
  const activeScreen = Vue.ref(screen);
  const showSpreadStrip = Vue.ref(true);
  const session = createOverlaysSession({ activeScreen, showSpreadStrip });
  return { activeScreen, showSpreadStrip, session };
};

test('en la baraja arranca oculto hasta que se revela la franja', () => {
  const { session } = setup();
  assert.equal(session.overlaysAreHidden.value, true);
  assert.equal(session.spreadStripVisible.value, false);
});

test('el primer toggle revela la franja y el segundo la oculta', () => {
  const { session } = setup();
  session.toggle();
  assert.equal(session.overlaysHidden.value, false);
  assert.equal(session.spreadStripRevealed.value, true);
  assert.equal(session.spreadStripVisible.value, true);
  assert.equal(session.overlayStatus.value, 'Franjas visibles');
  session.toggle();
  assert.equal(session.overlaysHidden.value, true);
  assert.equal(session.spreadStripVisible.value, false);
  assert.equal(session.overlayStatus.value, 'Franjas ocultas');
});

test('show y hide son idempotentes', () => {
  const { session } = setup();
  session.show();
  session.show();
  assert.equal(session.overlaysHidden.value, false);
  session.hide();
  session.hide();
  assert.equal(session.overlaysHidden.value, true);
  assert.equal(session.overlayStatus.value, 'Franjas ocultas');
});

test('en la tirada el revelado no interviene', () => {
  const { session, activeScreen } = setup('spreads');
  assert.equal(session.overlaysAreHidden.value, false);
  session.toggle();
  assert.equal(session.overlaysHidden.value, true);
  activeScreen.value = 'deck';
  assert.equal(session.overlaysAreHidden.value, true);
});

test('la franja respeta su preferencia de visibilidad', () => {
  const { session, showSpreadStrip } = setup();
  session.show();
  assert.equal(session.spreadStripVisible.value, true);
  showSpreadStrip.value = false;
  assert.equal(session.spreadStripVisible.value, false);
});

test('reset no cambia el enfoque', () => {
  const { session } = setup();
  session.show();
  session.reset();
  assert.equal(session.overlaysHidden.value, false);
});

test('colocar una carta revela la franja oculta y sale del modo enfoque', () => {
  const { session } = setup();
  session.revealOnPlacement();
  assert.equal(session.overlaysHidden.value, false);
  assert.equal(session.spreadStripRevealed.value, true);
  assert.equal(session.spreadStripVisible.value, true);

  session.hide();
  assert.equal(session.overlaysHidden.value, true);
  session.revealOnPlacement();
  assert.equal(session.overlaysHidden.value, false);
  assert.equal(session.spreadStripVisible.value, true);
});

test('revelar al colocar es idempotente si la franja ya está visible', () => {
  const { session } = setup();
  session.show();
  session.revealOnPlacement();
  assert.equal(session.overlaysHidden.value, false);
  assert.equal(session.spreadStripRevealed.value, true);
  assert.equal(session.spreadStripVisible.value, true);
});

test('con la franja apagada en preferencias, colocar no cambia nada', () => {
  const { session, showSpreadStrip } = setup();
  showSpreadStrip.value = false;
  session.revealOnPlacement();
  assert.equal(session.overlaysHidden.value, false);
  assert.equal(session.spreadStripRevealed.value, false);
  assert.equal(session.spreadStripVisible.value, false);

  session.show();
  session.hide();
  session.revealOnPlacement();
  assert.equal(session.overlaysHidden.value, true);
  assert.equal(session.spreadStripRevealed.value, true);
  assert.equal(session.spreadStripVisible.value, false);
});

test('mostrar desde deckGrid activa el pestillo y ocultar/mostrar se comparte con la baraja', () => {
  const { session, activeScreen } = setup('deckGrid');
  assert.equal(session.overlaysAreHidden.value, false);
  // Abrir la ampliada oculta overlays (hideOverlays).
  session.hide();
  assert.equal(session.overlaysHidden.value, true);
  assert.equal(session.overlaysAreHidden.value, true);
  assert.equal(session.overlayStatus.value, 'Franjas ocultas');

  // Mostrar desde la cuadrícula/ampliada revela el pestillo.
  session.toggle();
  assert.equal(session.overlaysHidden.value, false);
  assert.equal(session.spreadStripRevealed.value, true);
  assert.equal(session.overlayStatus.value, 'Franjas visibles');

  // Al volver a la baraja el estado compartido mantiene la franja visible.
  activeScreen.value = 'deck';
  assert.equal(session.spreadStripVisible.value, true);
  session.hide();
  assert.equal(session.overlaysHidden.value, true);
  assert.equal(session.spreadStripVisible.value, false);
  session.show();
  assert.equal(session.overlaysHidden.value, false);
  assert.equal(session.spreadStripVisible.value, true);
});

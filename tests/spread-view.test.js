import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Vue from 'vue';
import { createSpreadView } from '../public/js/ui/spread-view.js';

globalThis.Vue = Vue;

const slot = (x, y, crossed = false) => ({
  offsetLeft: 400 + x,
  offsetTop: 300 + y,
  offsetWidth: 80,
  offsetHeight: 130,
  classList: { contains: (name) => name === 'crossed' && crossed },
  querySelector: () => ({ offsetTop: 70, offsetHeight: 20 }),
});

const setup = ({ slots = [slot(0, 0), slot(300, 200)], tapped = null } = {}) => {
  const spread = Vue.ref({ id: 'test-spread' });
  const activeScreen = Vue.ref('spreads');
  const calls = [];
  const view = createSpreadView({
    spread,
    activeScreen,
    toggleOverlays: () => calls.push(['overlays']),
    findSlotAt: () => tapped,
    registerTap: (slotElement) => calls.push(['tap', slotElement]),
    clearPendingTap: () => calls.push(['clear']),
    rotationTracker: { begin() {}, move() {}, end() {}, isActive: () => false },
    viewportWidth: () => 800,
    viewportHeight: () => 600,
  });
  view.canvasRef.value = {
    offsetWidth: 800,
    offsetHeight: 600,
    querySelectorAll: () => slots,
  };
  return { view, calls, activeScreen };
};

const pointer = (type, x, y, pointerId = 1) => ({
  type,
  pointerId,
  clientX: x,
  clientY: y,
  target: { closest: () => null },
  currentTarget: { setPointerCapture() {} },
});

test('el zoom mínimo encaja la tirada completa', () => {
  const { view } = setup();
  // Límites: 380 x 330 → 800/380 y 600/330; manda la altura.
  assert.equal(Math.round(view.getMinZoom() * 1000) / 1000, 1.818);
});

test('el ajuste fija el zoom y centra el contenido', () => {
  const { view } = setup();
  assert.equal(view.fitViewToSpread(), true);
  assert.equal(Math.round(view.zoom.value * 1000) / 1000, 1.818);
  assert.equal(Math.round(view.pan.value.y * 10) / 10, -181.8);
});

test('zoomTo limita entre el mínimo y 3×', () => {
  const { view } = setup();
  view.zoomTo(10, { x: 400, y: 300 });
  assert.equal(view.zoom.value, 3);
  view.zoomTo(0.1, { x: 400, y: 300 });
  assert.equal(Math.round(view.zoom.value * 1000) / 1000, 1.818);
});

test('setPan no deja ver más allá del contenido ampliado', () => {
  const { view } = setup();
  view.zoom.value = 3;
  view.setPan({ x: 99999, y: 99999 });
  assert.ok(view.pan.value.x <= 800 / 2 - 3 * -40 + 1e-6);
  assert.ok(view.pan.value.y <= 600 / 2 - 3 * -65 + 1e-6);
});

test('un toque sobre un hueco registra el tap y sobre el tapete alterna overlays', () => {
  const { view, calls } = setup({ tapped: 'slot-0' });
  view.onPointerDown(pointer('pointerdown', 0, 0));
  view.onPointerUp(pointer('pointerup', 0, 0));
  assert.deepEqual(calls, [['tap', 'slot-0']]);

  const background = setup({ tapped: null });
  background.view.onPointerDown(pointer('pointerdown', 0, 0));
  background.view.onPointerUp(pointer('pointerup', 0, 0));
  assert.deepEqual(background.calls, [['overlays']]);
});

test('un arrastre no cuenta como toque', () => {
  const { view, calls } = setup({ tapped: 'slot-0' });
  view.onPointerDown(pointer('pointerdown', 0, 0));
  view.onPointerMove(pointer('pointermove', 40, 0));
  view.onPointerUp(pointer('pointerup', 40, 0));
  assert.equal(calls.some(([kind]) => kind === 'tap'), false);
});

test('el pellizco de dos punteros aumenta el zoom', () => {
  const { view, calls } = setup({ tapped: null });
  view.onPointerDown(pointer('pointerdown', 100, 100, 1));
  view.onPointerDown(pointer('pointerdown', 200, 100, 2));
  assert.equal(calls.filter(([kind]) => kind === 'clear').length, 1);
  view.onPointerMove(pointer('pointermove', 150, 100, 1));
  assert.ok(view.zoom.value > 1);
  view.onPointerUp(pointer('pointerup', 150, 100, 1));
  view.onPointerUp(pointer('pointerup', 200, 100, 2));
  assert.equal(calls.some(([kind]) => kind === 'tap'), false);
});

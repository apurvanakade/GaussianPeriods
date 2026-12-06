import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initCanvasGestures } from '../modules/canvas-gestures.js';
import { initZoomControls } from '../modules/zoom-controls.js';
import { state, createState } from '../modules/state.js';

// Node's EventTarget has no capture or bubble phase: it calls every listener
// on the target in the order they were added, and stopPropagation() does not
// skip the target's other listeners. That is how the browsers in issue 1.4
// treated listeners on the event's own target, so these tests reproduce it.

const CANVAS_RECT = { left: 0, top: 0, width: 800, height: 600 };

function fakeElement() {
  const el = new EventTarget();
  el.style = {};
  el.classList = { toggle() {} };
  el.getBoundingClientRect = () => CANVAS_RECT;
  return el;
}

function event(type, fields = {}) {
  return Object.assign(new Event(type, { cancelable: true }), fields);
}

const mouse = (type, x, y) => event(type, { button: 0, clientX: x, clientY: y });

let canvas;

// A fresh state and fake page, with zoom-controls.js and canvas-gestures.js
// attached as visualizer.js attaches them (zoom controls first).
beforeEach(() => {
  const fresh = createState();
  Object.assign(state.viewport, fresh.viewport, { canvasW: 800, canvasH: 600 });
  for (const group of ['drag', 'pinch', 'boxZoom']) {
    Object.assign(state.interaction[group], fresh.interaction[group]);
  }
  globalThis.window = new EventTarget();
  const buttons = {};
  globalThis.document = { getElementById: (id) => (buttons[id] ??= fakeElement()) };
  canvas = fakeElement();
  initZoomControls({ canvas, redraw() {} });
  initCanvasGestures({ canvas, state, draw() {}, redraw() {} });
  canvas.boxZoomButton = buttons.boxZoomBtn;
});

test('a left drag pans the plot and the release ends it', () => {
  canvas.dispatchEvent(mouse('mousedown', 100, 100));
  globalThis.window.dispatchEvent(mouse('mousemove', 130, 90));
  assert.equal(state.interaction.drag.active, true);
  assert.deepEqual([state.viewport.panX, state.viewport.panY], [30, -10]);

  globalThis.window.dispatchEvent(mouse('mouseup', 130, 90));
  globalThis.window.dispatchEvent(mouse('mousemove', 200, 200));
  assert.equal(state.interaction.drag.active, false);
  assert.deepEqual([state.viewport.panX, state.viewport.panY], [30, -10]);
});

test('a box-zoom drag does not start a pan', () => {
  canvas.boxZoomButton.dispatchEvent(event('click'));
  assert.equal(state.interaction.boxZoom.active, true);

  canvas.dispatchEvent(mouse('mousedown', 100, 100));
  assert.equal(state.interaction.drag.active, false);

  // Outside the canvas the move reaches only window, where the pan listens.
  const before = { ...state.viewport };
  globalThis.window.dispatchEvent(mouse('mousemove', 300, 250));
  assert.equal(state.viewport.panX, before.panX);
  assert.equal(state.viewport.panY, before.panY);
});

test('a box-zoom release that never reaches window leaves no pan behind', () => {
  canvas.boxZoomButton.dispatchEvent(event('click'));
  canvas.dispatchEvent(mouse('mousedown', 100, 100));
  canvas.dispatchEvent(mouse('mousemove', 300, 250));
  // The release is stopped on the canvas, as in issue 1.4.
  canvas.dispatchEvent(mouse('mouseup', 300, 250));
  canvas.boxZoomButton.dispatchEvent(event('click'));

  // With no button pressed, moving the mouse must not move the plot.
  const before = { ...state.viewport };
  globalThis.window.dispatchEvent(mouse('mousemove', 500, 400));
  assert.equal(state.interaction.drag.active, false);
  assert.equal(state.viewport.panX, before.panX);
  assert.equal(state.viewport.panY, before.panY);
});

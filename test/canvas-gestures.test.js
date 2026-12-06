import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initCanvasGestures } from '../modules/canvas-gestures.js';
import { initZoomControls } from '../modules/zoom-controls.js';
import { state, createState } from '../modules/state.js';
import { MIN_ZOOM, MAX_ZOOM } from '../modules/config.js';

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

const touches = (type, ...points) =>
  event(type, { touches: points.map(([clientX, clientY]) => ({ clientX, clientY })) });

// Where the world point that was at canvas (x, y) under before is under after.
const worldPointAfter = (before, after, x, y) => [
  after.panX + ((x - before.panX) / before.zoomFactor) * after.zoomFactor,
  after.panY + ((y - before.panY) / before.zoomFactor) * after.zoomFactor
];

const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test('a pinch with the fingers held still leaves the view unchanged', () => {
  canvas.dispatchEvent(touches('touchstart', [300, 300], [400, 300]));
  for (let i = 0; i < 20; i++) {
    canvas.dispatchEvent(touches('touchmove', [300, 300], [400, 300]));
  }
  const { zoomFactor, panX, panY } = state.viewport;
  assert.deepEqual([zoomFactor, panX, panY], [1, 0, 0]);
});

test('spreading the fingers zooms by the distance ratio about their midpoint', () => {
  Object.assign(state.viewport, { zoomFactor: 1.5, panX: -40, panY: 25 });
  const before = { ...state.viewport };

  // Distance 100, then 150, then 200, about the midpoint (350, 300).
  canvas.dispatchEvent(touches('touchstart', [300, 300], [400, 300]));
  canvas.dispatchEvent(touches('touchmove', [275, 300], [425, 300]));
  near(state.viewport.zoomFactor, 1.5 * 1.5);
  canvas.dispatchEvent(touches('touchmove', [250, 300], [450, 300]));
  canvas.dispatchEvent(touches('touchmove', [250, 300], [450, 300]));
  near(state.viewport.zoomFactor, 1.5 * 2);

  const [x, y] = worldPointAfter(before, state.viewport, 350, 300);
  near(x, 350);
  near(y, 300);

  // Back to the starting distance, back to the starting zoom.
  canvas.dispatchEvent(touches('touchmove', [300, 300], [400, 300]));
  near(state.viewport.zoomFactor, 1.5);
});

test('a pinch stops at the zoom limits', () => {
  state.viewport.zoomFactor = MAX_ZOOM / 1.5;
  canvas.dispatchEvent(touches('touchstart', [300, 300], [400, 300]));
  canvas.dispatchEvent(touches('touchmove', [200, 300], [500, 300]));
  assert.equal(state.viewport.zoomFactor, MAX_ZOOM);
  canvas.dispatchEvent(touches('touchmove', [200, 300], [500, 300]));
  assert.equal(state.viewport.zoomFactor, MAX_ZOOM);

  state.viewport.zoomFactor = MIN_ZOOM * 1.5;
  canvas.dispatchEvent(touches('touchstart', [300, 300], [400, 300]));
  canvas.dispatchEvent(touches('touchmove', [340, 300], [360, 300]));
  assert.equal(state.viewport.zoomFactor, MIN_ZOOM);
});

test('a pinch that starts with both fingers at one point zooms from the next move', () => {
  canvas.dispatchEvent(touches('touchstart', [300, 300], [300, 300]));
  canvas.dispatchEvent(touches('touchmove', [290, 300], [310, 300]));
  assert.equal(state.viewport.zoomFactor, 1);
  canvas.dispatchEvent(touches('touchmove', [280, 300], [320, 300]));
  assert.equal(state.viewport.zoomFactor, 2);
});

test('a pinch ends when a finger lifts', () => {
  canvas.dispatchEvent(touches('touchstart', [300, 300], [400, 300]));
  canvas.dispatchEvent(event('touchend'));
  canvas.dispatchEvent(touches('touchmove', [200, 300], [500, 300]));
  assert.equal(state.viewport.zoomFactor, 1);
});

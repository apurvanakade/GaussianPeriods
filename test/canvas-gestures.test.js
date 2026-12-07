import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initCanvasGestures } from '../modules/canvas-gestures.js';
import { initZoomControls, syncZoomControls } from '../modules/zoom-controls.js';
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
let buttons; // the page's elements by id, made when first asked for

// A fresh state and fake page, with zoom-controls.js and canvas-gestures.js
// attached as visualizer.js attaches them (zoom controls first).
beforeEach(() => {
  const fresh = createState();
  Object.assign(state.viewport, fresh.viewport, { canvasW: 800, canvasH: 600 });
  for (const group of ['drag', 'pinch', 'wheel', 'boxZoom']) {
    Object.assign(state.interaction[group], fresh.interaction[group]);
  }
  Object.assign(state.animation, fresh.animation);
  globalThis.window = new EventTarget();
  buttons = {};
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

// The view as [zoomFactor, panX, panY].
const view = () => [state.viewport.zoomFactor, state.viewport.panX, state.viewport.panY];

// Node has no requestAnimationFrame: give it one for the length of test t.
function useAnimationFrames(t, requestAnimationFrame) {
  globalThis.requestAnimationFrame = requestAnimationFrame;
  t.after(() => delete globalThis.requestAnimationFrame);
}

// Start or end the animation's play, as animation.js does: the flag, then the
// zoom buttons.
function setPlaying(playing) {
  state.animation.isPlaying = playing;
  syncZoomControls();
}

test('while the animation plays, no gesture on the canvas changes the view', (t) => {
  // The wheel's zoom is applied at the next animation frame: run it at once.
  useAnimationFrames(t, (callback) => callback());
  Object.assign(state.viewport, { zoomFactor: 2, panX: 15, panY: -5 });
  const before = view();
  const wheel = () => event('wheel', { clientX: 200, clientY: 100, deltaY: -300, deltaMode: 0 });
  setPlaying(true);

  canvas.dispatchEvent(mouse('mousedown', 100, 100));
  globalThis.window.dispatchEvent(mouse('mousemove', 130, 90));
  assert.equal(state.interaction.drag.active, false);
  globalThis.window.dispatchEvent(mouse('mouseup', 130, 90));

  const wheelEvent = wheel();
  canvas.dispatchEvent(wheelEvent);
  assert.equal(wheelEvent.defaultPrevented, true, 'the page does not scroll instead');
  assert.equal(state.interaction.wheel.delta, 0);

  canvas.dispatchEvent(event('dblclick'));
  const rightClick = mouse('contextmenu', 300, 300);
  canvas.dispatchEvent(rightClick);
  assert.equal(rightClick.defaultPrevented, true);

  canvas.dispatchEvent(touches('touchstart', [300, 300], [400, 300]));
  canvas.dispatchEvent(touches('touchmove', [250, 300], [450, 300]));
  canvas.dispatchEvent(event('touchend'));
  assert.deepEqual(view(), before);

  // Paused, each of them works again.
  setPlaying(false);
  canvas.dispatchEvent(mouse('mousedown', 100, 100));
  globalThis.window.dispatchEvent(mouse('mousemove', 130, 90));
  globalThis.window.dispatchEvent(mouse('mouseup', 130, 90));
  assert.deepEqual(view(), [2, 45, -15]);
  canvas.dispatchEvent(wheel());
  assert.ok(state.viewport.zoomFactor > 2);
  canvas.dispatchEvent(mouse('contextmenu', 300, 300));
  canvas.dispatchEvent(event('dblclick'));
  assert.deepEqual(view(), [1, 0, 0]);
});

test('a pan under way when play starts stops moving the plot', () => {
  canvas.dispatchEvent(mouse('mousedown', 100, 100));
  globalThis.window.dispatchEvent(mouse('mousemove', 110, 100));
  setPlaying(true);
  globalThis.window.dispatchEvent(mouse('mousemove', 200, 200));
  assert.deepEqual(view(), [1, 10, 0]);
  globalThis.window.dispatchEvent(mouse('mouseup', 200, 200));
  assert.equal(state.interaction.drag.active, false);
});

test('wheel turns waiting for their frame are dropped when play starts', (t) => {
  const frames = [];
  useAnimationFrames(t, (callback) => frames.push(callback));
  canvas.dispatchEvent(event('wheel', { clientX: 200, clientY: 100, deltaY: -300, deltaMode: 0 }));
  setPlaying(true);
  frames.shift()();
  assert.deepEqual(view(), [1, 0, 0]);

  // And they do not zoom later, once the view is free.
  setPlaying(false);
  canvas.dispatchEvent(event('wheel', { clientX: 200, clientY: 100, deltaY: 0, deltaMode: 0 }));
  frames.shift()();
  assert.deepEqual(view(), [1, 0, 0]);
});

test('a pinch held while the animation plays carries on from where the fingers are', () => {
  setPlaying(true);
  canvas.dispatchEvent(touches('touchstart', [300, 300], [400, 300]));
  canvas.dispatchEvent(touches('touchmove', [250, 300], [450, 300]));
  setPlaying(false);
  // Distance 200 to 300: one and a half times, not three times.
  canvas.dispatchEvent(touches('touchmove', [200, 300], [500, 300]));
  near(state.viewport.zoomFactor, 1.5);
});

test('while the animation plays the zoom buttons are disabled and do nothing', () => {
  const zoomButtons = ['resetAxisBtn', 'zoomInBtn', 'zoomOutBtn', 'boxZoomBtn'].map(
    (id) => buttons[id]
  );
  Object.assign(state.viewport, { zoomFactor: 2, panX: 15, panY: -5 });
  setPlaying(true);
  assert.deepEqual(
    zoomButtons.map((button) => button.disabled),
    [true, true, true, true]
  );
  // A click made by script reaches a disabled button's listeners here.
  for (const button of zoomButtons) button.dispatchEvent(event('click'));
  assert.deepEqual(view(), [2, 15, -5]);
  assert.equal(state.interaction.boxZoom.active, false);

  setPlaying(false);
  assert.deepEqual(
    zoomButtons.map((button) => button.disabled),
    [false, false, false, false]
  );
  buttons.zoomInBtn.dispatchEvent(event('click'));
  assert.equal(state.viewport.zoomFactor, 3);
  buttons.resetAxisBtn.dispatchEvent(event('click'));
  assert.deepEqual(view(), [1, 0, 0]);
});

test('starting play ends box-zoom mode and drops the box being dragged', () => {
  canvas.boxZoomButton.dispatchEvent(event('click'));
  canvas.dispatchEvent(mouse('mousedown', 100, 100));
  canvas.dispatchEvent(mouse('mousemove', 300, 250));
  assert.notEqual(state.interaction.boxZoom.rect, null);

  setPlaying(true);
  const { boxZoom } = state.interaction;
  assert.deepEqual([boxZoom.active, boxZoom.start, boxZoom.rect], [false, null, null]);
  assert.equal(canvas.style.cursor, 'default');
  globalThis.window.dispatchEvent(mouse('mouseup', 300, 250));
  assert.deepEqual(view(), [1, 0, 0]);

  // Pausing leaves the mode off: left drags pan again.
  setPlaying(false);
  assert.equal(boxZoom.active, false);
  canvas.dispatchEvent(mouse('mousedown', 100, 100));
  assert.equal(state.interaction.drag.active, true);
});

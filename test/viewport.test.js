import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resetViewport, setView, viewOf, zoomAt } from '../modules/viewport.js';
import { MAX_ZOOM, MIN_ZOOM } from '../modules/config.js';

const viewport = (fields = {}) => ({
  zoomFactor: 1,
  panX: 0,
  panY: 0,
  canvasW: 800,
  canvasH: 600,
  ...fields
});

const SCALE = 50; // canvas pixels per unit at zoom 1

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual}`);

test('viewOf: the view a plot starts with has 0 at the middle of the canvas', () => {
  assert.deepEqual(viewOf(viewport(), SCALE), { zoom: 1, x: 0, y: -0 });
});

test('viewOf names the point at the middle of the canvas, y upwards', () => {
  // Panned 100 px right and 50 px down: the middle shows -2 + i.
  const view = viewOf(viewport({ panX: 100, panY: 50 }), SCALE);
  close(view.x, -2);
  close(view.y, 1);
});

test('setView shows the view viewOf describes', () => {
  const before = viewport();
  zoomAt(before, 130, 420, 3.7);
  before.panX += 41;
  const after = viewport();
  setView(after, SCALE, viewOf(before, SCALE));
  close(after.zoomFactor, before.zoomFactor);
  close(after.panX, before.panX);
  close(after.panY, before.panY);
});

test('setView keeps the middle of the canvas on another size of canvas', () => {
  const small = viewport({ canvasW: 400, canvasH: 300 });
  setView(small, 25, { zoom: 4, x: 1.5, y: -0.5 });
  const view = viewOf(small, 25);
  close(view.zoom, 4);
  close(view.x, 1.5);
  close(view.y, -0.5);
});

test('setView keeps the zoom within the limits', () => {
  const v = viewport();
  setView(v, SCALE, { zoom: MAX_ZOOM * 10, x: 0, y: 0 });
  assert.equal(v.zoomFactor, MAX_ZOOM);
  setView(v, SCALE, { zoom: MIN_ZOOM / 10, x: 0, y: 0 });
  assert.equal(v.zoomFactor, MIN_ZOOM);
});

test('resetViewport is the view a plot starts with', () => {
  const v = viewport({ zoomFactor: 3, panX: 10, panY: -4 });
  resetViewport(v);
  assert.deepEqual(viewOf(v, SCALE), { zoom: 1, x: 0, y: -0 });
});

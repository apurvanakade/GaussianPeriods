import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findHoverPoint } from '../modules/hover-index.js';
import { createState, resetPlotState, setPlotMode } from '../modules/state.js';

// Points k = 0, 1, ... at the given [real, imag], as the worker returns them.
function pts(coords) {
  return {
    reals: Float64Array.from(coords, ([real]) => real),
    imags: Float64Array.from(coords, ([, imag]) => imag)
  };
}

// Four points on the unit circle with 2 colors, on a 200 x 200 canvas: the
// scale is 0.42 * 200 = 84, so k = 0 (1 + 0i) is at canvas pixel (184, 100),
// k = 1 (0 + i) at (100, 16), k = 2 (-1) at (16, 100) and k = 3 (-i) at (100, 184).
function plot4() {
  const state = createState();
  state.viewport.canvasW = 200;
  state.viewport.canvasH = 200;
  resetPlotState(state, pts([[1, 0], [0, 1], [-1, 0], [0, -1]]), 2);
  return state;
}

test('findHoverPoint finds the point within 10 pixels, and nothing farther', () => {
  const state = plot4();
  const hit = findHoverPoint(state, 186, 103);
  assert.deepEqual(hit, { sx: 184, sy: 100, k: 0, color: 0, real: 1, imag: 0 });
  assert.equal(findHoverPoint(state, 100, 26)?.k, 1);
  assert.equal(findHoverPoint(state, 195, 100), null);
  assert.equal(findHoverPoint(state, 100, 100), null);
});

test('findHoverPoint follows pan and zoom', () => {
  const state = plot4();
  state.viewport.panX = 30;
  assert.equal(findHoverPoint(state, 184, 100), null);
  assert.equal(findHoverPoint(state, 214, 100)?.k, 0);

  state.viewport.panX = -100;
  state.viewport.zoomFactor = 2; // k = 0 at 184 * 2 - 100 = 268
  assert.equal(findHoverPoint(state, 268, 200)?.k, 0);
});

test('findHoverPoint skips colors that are not selected, even when changed in place', () => {
  const state = plot4();
  state.selection.colors.add(1);
  assert.equal(findHoverPoint(state, 184, 100), null);   // k = 0 has color 0
  assert.equal(findHoverPoint(state, 100, 16)?.k, 1);
  state.selection.colors.clear();
  assert.equal(findHoverPoint(state, 184, 100)?.k, 0);
});

test('findHoverPoint skips points the animation has not drawn yet', () => {
  const state = plot4();
  state.animation.k = 2;
  assert.equal(findHoverPoint(state, 100, 16)?.k, 1);
  assert.equal(findHoverPoint(state, 16, 100), null);
  state.animation.k = 0;
  assert.equal(findHoverPoint(state, 16, 100)?.k, 2);
});

test('findHoverPoint follows the color-class drawing order while animating', () => {
  const state = plot4();
  setPlotMode(state, 'colorClass'); // drawing order k = 0, 2, 1, 3
  state.animation.k = 2;
  assert.deepEqual(findHoverPoint(state, 16, 100), { sx: 16, sy: 100, k: 2, color: 0, real: -1, imag: 0 });
  assert.equal(findHoverPoint(state, 100, 16), null);
  state.animation.k = 3;
  assert.equal(findHoverPoint(state, 100, 16)?.k, 1);
  assert.equal(findHoverPoint(state, 100, 184), null);
});

test('findHoverPoint finds nothing before a plot and sees a new plot', () => {
  const state = createState();
  state.viewport.canvasW = 200;
  state.viewport.canvasH = 200;
  assert.equal(findHoverPoint(state, 100, 100), null);
  resetPlotState(state, pts([[0, 0]]), 1);
  assert.equal(findHoverPoint(state, 100, 100)?.k, 0);
});

test('findHoverPoint uses a 5-pixel radius above 8000 points', () => {
  const state = plot4();
  const many = pts(Array.from({ length: 8001 }, (_, k) => [k === 0 ? 1 : 0, 0]));
  resetPlotState(state, many, 1);
  assert.equal(findHoverPoint(state, 190, 100), null);
  assert.equal(findHoverPoint(state, 188, 100)?.k, 0);
});

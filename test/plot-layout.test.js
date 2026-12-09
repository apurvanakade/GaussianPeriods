import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plotTransform, plotMaxAbs, drawnCount, isColorShown } from '../modules/plot-layout.js';
import { createState, resetPlotState } from '../modules/state.js';

// Points k = 0, 1, ... at the given [real, imag], each k an orbit of its own.
function pts(...coords) {
  return {
    orbitOf: Int32Array.from(coords, (_, k) => k),
    reals: Float64Array.from(coords, ([real]) => real),
    imags: Float64Array.from(coords, ([, imag]) => imag)
  };
}

test('plotTransform puts the farthest point at 0.42 of the smaller side from the center', () => {
  const { reals, imags } = pts([0, 0], [3, 4], [-1, 1]);
  const t = plotTransform(reals, imags, { canvasW: 400, canvasH: 200, plotRadius: 0.42 });
  assert.equal(t.centerX, 200);
  assert.equal(t.centerY, 100);
  assert.equal(t.scale * 5, 0.42 * 200); // |3 + 4i| = 5
});

test('plotTransform: all points at 0 count as radius 1', () => {
  const { reals, imags } = pts([0, 0]);
  const t = plotTransform(reals, imags, { canvasW: 100, canvasH: 100, plotRadius: 0.42 });
  assert.equal(t.scale, 42);
});

test('plotMaxAbs: the largest |point|, once per plot, by its arrays', () => {
  const { reals, imags } = pts([0, 0], [3, 4], [-1, 1]);
  assert.equal(plotMaxAbs(reals, imags), 5);
  // Cached by the arrays: a plot's arrays are never changed in place, so a
  // change in place is not seen; new arrays are.
  reals[1] = 30;
  assert.equal(plotMaxAbs(reals, imags), 5);
  assert.equal(plotMaxAbs(Float64Array.from(reals), imags), Math.hypot(30, 4));
  assert.equal(plotMaxAbs(reals, Float64Array.of(0, 0, 40)), Math.hypot(-1, 40));
  assert.equal(plotMaxAbs(new Float64Array(0), new Float64Array(0)), 1);
});

test('drawnCount: every point, unless the animation is part way', () => {
  const state = createState();
  assert.equal(drawnCount(state), 0);
  resetPlotState(state, pts([1, 0], [0, 1], [-1, 0], [0, -1]), 2);
  assert.equal(drawnCount(state), 4);

  state.animation.k = 3;
  assert.equal(drawnCount(state), 3);
  state.animation.k = 0;
  assert.equal(drawnCount(state), 4);

  // The points are counted, not the orbits.
  const orbits = {
    orbitOf: Int32Array.of(0, 1, 1, 1, 0),
    reals: Float64Array.of(1, 0),
    imags: Float64Array.of(0, 1)
  };
  resetPlotState(state, orbits, 1);
  assert.equal(drawnCount(state), 5);
});

test('isColorShown: every class when none is selected, otherwise the selected ones', () => {
  assert.equal(isColorShown(new Set(), 4), true);
  assert.equal(isColorShown(new Set([1, 3]), 3), true);
  assert.equal(isColorShown(new Set([1, 3]), 2), false);
});

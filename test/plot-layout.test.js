import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plotTransform, drawnPoints, isColorShown } from '../modules/plot-layout.js';
import { createState, resetPlotState, setPlotMode } from '../modules/state.js';

// Points k = 0, 1, ... at the given [real, imag], as the worker returns them.
function pts(...coords) {
  return {
    reals: Float64Array.from(coords, ([real]) => real),
    imags: Float64Array.from(coords, ([, imag]) => imag)
  };
}

test('plotTransform puts the farthest point at 0.42 of the smaller side from the center', () => {
  const { reals, imags } = pts([0, 0], [3, 4], [-1, 1]);
  const t = plotTransform(reals, imags, { canvasW: 400, canvasH: 200 });
  assert.equal(t.centerX, 200);
  assert.equal(t.centerY, 100);
  assert.equal(t.scale * 5, 0.42 * 200); // |3 + 4i| = 5
});

test('plotTransform: all points at 0 count as radius 1', () => {
  const { reals, imags } = pts([0, 0]);
  const t = plotTransform(reals, imags, { canvasW: 100, canvasH: 100 });
  assert.equal(t.scale, 42);
});

test('drawnPoints: every point, in drawing order, unless the animation is part way', () => {
  const state = createState();
  resetPlotState(state, pts([1, 0], [0, 1], [-1, 0], [0, -1]), 2);
  assert.deepEqual(drawnPoints(state), { order: null, count: 4 });

  setPlotMode(state, 'colorClass');
  const { order, count } = drawnPoints(state);
  assert.equal(order, state.plot.drawOrder);
  assert.deepEqual([...order], [0, 2, 1, 3]);
  assert.equal(count, 4);

  state.animation.k = 3;
  assert.equal(drawnPoints(state).count, 3);
});

test('isColorShown: every class when none is selected, otherwise the selected ones', () => {
  assert.equal(isColorShown(new Set(), 4), true);
  assert.equal(isColorShown(new Set([1, 3]), 3), true);
  assert.equal(isColorShown(new Set([1, 3]), 2), false);
});

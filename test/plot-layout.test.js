import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plotTransform, drawnPoints, isColorShown } from '../modules/plot-layout.js';
import { createState, resetPlotState, setPlotMode } from '../modules/state.js';

function pts(...coords) {
  return coords.map(([real, imag], k) => ({ k, real, imag }));
}

test('plotTransform puts the farthest point at 0.42 of the smaller side from the center', () => {
  const t = plotTransform(pts([0, 0], [3, 4], [-1, 1]), { canvasW: 400, canvasH: 200 });
  assert.equal(t.centerX, 200);
  assert.equal(t.centerY, 100);
  assert.equal(t.scale * 5, 0.42 * 200); // |3 + 4i| = 5
});

test('plotTransform: all points at 0 count as radius 1', () => {
  const t = plotTransform(pts([0, 0]), { canvasW: 100, canvasH: 100 });
  assert.equal(t.scale, 42);
});

test('drawnPoints: every point, in drawing order, unless the animation is part way', () => {
  const state = createState();
  resetPlotState(state, pts([1, 0], [0, 1], [-1, 0], [0, -1]), 2);
  assert.deepEqual(drawnPoints(state), { points: state.plot.points, count: 4 });

  setPlotMode(state, 'colorClass');
  const { points } = drawnPoints(state);
  assert.deepEqual(points.map(p => p.k), [0, 2, 1, 3]);

  state.animation.k = 3;
  assert.equal(drawnPoints(state).count, 3);
});

test('isColorShown: every class when none is selected, otherwise the selected ones', () => {
  assert.equal(isColorShown(new Set(), 4), true);
  assert.equal(isColorShown(new Set([1, 3]), 3), true);
  assert.equal(isColorShown(new Set([1, 3]), 2), false);
});

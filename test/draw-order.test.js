import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDrawOrder, drawOrder } from '../modules/draw-order.js';
import { createState, resetPlotState, setColorCount } from '../modules/state.js';
import { computeGaussianPeriods } from '../compute/gaussian-periods.js';

// The canvas after drawing each k in ks, in order, as one pixel at its
// orbit's place in color k mod colorCount: orbit -> color.
function paint(ks, orbitOf, colorCount) {
  const pixels = new Map();
  for (const k of ks) pixels.set(orbitOf[k], k % colorCount);
  return pixels;
}

// Every k below count whose color class is shown, in order: what a renderer
// that draws each point would draw.
function everyShownK(count, colorCount, selectedColors) {
  const ks = [];
  for (let k = 0; k < count; k++) {
    if (selectedColors.size === 0 || selectedColors.has(k % colorCount)) ks.push(k);
  }
  return ks;
}

test('buildDrawOrder: the last k of each orbit, in increasing order', () => {
  // Orbits {0}, {1, 3, 4}, {2, 5}.
  const orbitOf = Int32Array.of(0, 1, 2, 1, 1, 2);
  const order = buildDrawOrder(orbitOf, 3, 6, 2, new Set());
  assert.ok(order instanceof Uint32Array);
  assert.deepEqual([...order], [0, 4, 5]);
});

test('buildDrawOrder: only the k below count (the animation)', () => {
  const orbitOf = Int32Array.of(0, 1, 2, 1, 1, 2);
  assert.deepEqual([...buildDrawOrder(orbitOf, 3, 4, 2, new Set())], [0, 2, 3]);
  assert.deepEqual([...buildDrawOrder(orbitOf, 3, 1, 2, new Set())], [0]);
  assert.deepEqual([...buildDrawOrder(orbitOf, 3, 0, 2, new Set())], []);
});

test('buildDrawOrder: of each orbit, the last k whose color is shown', () => {
  const orbitOf = Int32Array.of(0, 1, 2, 1, 1, 2);
  // 2 colors: k = 1, 3, 5 have color 1. Orbit {0} has no such k.
  assert.deepEqual([...buildDrawOrder(orbitOf, 3, 6, 2, new Set([1]))], [3, 5]);
  assert.deepEqual([...buildDrawOrder(orbitOf, 3, 6, 2, new Set([0]))], [0, 2, 4]);
  // 3 colors, classes 0 and 2 shown: k = 0, 2, 3, 5.
  assert.deepEqual([...buildDrawOrder(orbitOf, 3, 6, 3, new Set([0, 2]))], [0, 3, 5]);
});

test('buildDrawOrder paints what drawing every shown k paints', () => {
  for (const [n, w, colorCount] of [
    [13, 3, 1],
    [100, 3, 4],
    [1001, 10, 7],
    [3003, 5, 11]
  ]) {
    const { orbitOf, reals } = computeGaussianPeriods(n, w);
    for (const selected of [[], [0], [colorCount - 1], [0, colorCount >> 1]]) {
      const selectedColors = new Set(selected);
      for (const count of [n, 1, n >> 1, n - 1]) {
        const order = buildDrawOrder(orbitOf, reals.length, count, colorCount, selectedColors);
        const label = `n=${n} w=${w} c=${colorCount} selected=${selected} count=${count}`;
        assert.deepEqual(
          paint(order, orbitOf, colorCount),
          paint(everyShownK(count, colorCount, selectedColors), orbitOf, colorCount),
          label
        );
        assert.deepEqual(
          [...order],
          [...order].sort((a, b) => a - b),
          `${label}: increasing`
        );
        assert.equal(new Set(Array.from(order, (k) => orbitOf[k])).size, order.length, label);
      }
    }
  }
});

// A state showing the orbits {0}, {1, 3, 4}, {2, 5} in 2 colors.
function orbitState() {
  const state = createState();
  resetPlotState(
    state,
    {
      orbitOf: Int32Array.of(0, 1, 2, 1, 1, 2),
      reals: Float64Array.of(3, 0, -1),
      imags: Float64Array.of(0, 1, 0)
    },
    2
  );
  return state;
}

test('drawOrder follows the plot, the animation, the selection and the color count', () => {
  const state = orbitState();
  assert.deepEqual([...drawOrder(state)], [0, 4, 5]);

  state.animation.k = 4;
  assert.deepEqual([...drawOrder(state)], [0, 2, 3]);
  state.animation.k = 0;

  state.selection.colors.add(1); // changed in place
  assert.deepEqual([...drawOrder(state)], [3, 5]);

  setColorCount(state, 3); // color 1: k = 1, 4
  assert.deepEqual([...drawOrder(state)], [4]);

  state.selection.colors.clear();
  resetPlotState(
    state,
    { orbitOf: Int32Array.of(0, 0), reals: Float64Array.of(1), imags: Float64Array.of(0) },
    1
  );
  assert.deepEqual([...drawOrder(state)], [1]);
});

test('drawOrder is built once while nothing it depends on changes', () => {
  const state = orbitState();
  const order = drawOrder(state);
  Object.assign(state.viewport, { panX: 40, zoomFactor: 3, canvasW: 300 });
  state.plot.trackedK = 2;
  assert.equal(drawOrder(state), order);
  state.selection.colors.add(0);
  assert.notEqual(drawOrder(state), order);
});

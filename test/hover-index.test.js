import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findHoverPoint, hoverGrid, buildHoverGrid } from '../modules/hover-index.js';
import { createState, resetPlotState, setPlotMode, setColorCount } from '../modules/state.js';
import { plotTransform, drawnPoints, isColorShown } from '../modules/plot-layout.js';
import { getColorClass, buildDrawOrder } from '../modules/color-utils.js';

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
  resetPlotState(
    state,
    pts([
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1]
    ]),
    2
  );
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
  assert.equal(findHoverPoint(state, 184, 100), null); // k = 0 has color 0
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
  assert.deepEqual(findHoverPoint(state, 16, 100), {
    sx: 16,
    sy: 100,
    k: 2,
    color: 0,
    real: -1,
    imag: 0
  });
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

test('findHoverPoint: of points at one place, the one drawn first', () => {
  const state = plot4();
  resetPlotState(
    state,
    pts([
      [0, 1],
      [1, 0],
      [0, 1],
      [1, 0]
    ]),
    2
  );
  assert.equal(findHoverPoint(state, 184, 100)?.k, 1);
  setPlotMode(state, 'colorClass'); // drawing order k = 0, 2, 1, 3
  assert.equal(findHoverPoint(state, 184, 100)?.k, 1);
  assert.equal(findHoverPoint(state, 100, 16)?.k, 0);
  state.selection.colors.add(1);
  assert.equal(findHoverPoint(state, 184, 100)?.k, 1);
  state.selection.colors = new Set([0]);
  state.animation.k = 1;
  assert.equal(findHoverPoint(state, 100, 16)?.k, 0);
});

test('the hover grid is kept through pan, zoom, resize, selection and animation', () => {
  const state = plot4();
  const grid = hoverGrid(state.plot);
  Object.assign(state.viewport, { panX: 40, panY: -25, zoomFactor: 3, canvasW: 300 });
  state.selection.colors.add(1);
  state.animation.k = 3;
  // k = 1 at (150 * 3 + 40, 16 * 3 - 25) on the 300 x 200 canvas
  assert.equal(findHoverPoint(state, 490, 23)?.k, 1);
  assert.equal(hoverGrid(state.plot), grid);
});

test('the hover grid is rebuilt for a new plot, a recolor and a mode switch', () => {
  const state = plot4();
  const grid = hoverGrid(state.plot);

  setPlotMode(state, 'colorClass');
  const byClass = hoverGrid(state.plot);
  assert.notEqual(byClass, grid);

  setColorCount(state, 3); // a new drawing order
  const recolored = hoverGrid(state.plot);
  assert.notEqual(recolored, byClass);
  assert.deepEqual(findHoverPoint(state, 100, 184), {
    sx: 100,
    sy: 184,
    k: 3,
    color: 0,
    real: 0,
    imag: -1
  });

  resetPlotState(
    state,
    pts([
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1]
    ]),
    3
  );
  assert.notEqual(hoverGrid(state.plot), recolored);
});

test('a recolor in number mode keeps the grid and shows the new colors', () => {
  const state = plot4();
  const grid = hoverGrid(state.plot);
  setColorCount(state, 3);
  assert.equal(hoverGrid(state.plot), grid);
  assert.equal(findHoverPoint(state, 100, 184)?.color, 0); // k = 3, 3 colors
});

// A small deterministic random number generator in [0, 1).
function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

test('buildHoverGrid puts every point once in its cell, by increasing rank in each cell', () => {
  const rand = lcg(7);
  const n = 500;
  const reals = Float64Array.from({ length: n }, () => Math.round(rand() * 20) - 10);
  const imags = Float64Array.from({ length: n }, () => rand() * 3);
  const order = buildDrawOrder(n, 7, 'colorClass');
  const { minRe, minIm, inv, cols, rows, start, ranks } = buildHoverGrid(reals, imags, order);
  assert.equal(start.length, cols * rows + 1);
  assert.equal(start[cols * rows], n);
  assert.deepEqual(
    [...ranks].sort((a, b) => a - b),
    Array.from({ length: n }, (_, i) => i)
  );
  for (let cell = 0; cell < cols * rows; cell++) {
    for (let j = start[cell]; j < start[cell + 1]; j++) {
      const k = order[ranks[j]];
      const col = Math.floor((reals[k] - minRe) * inv);
      const row = Math.floor((imags[k] - minIm) * inv);
      assert.equal(row * cols + col, cell);
      if (j > start[cell]) assert.ok(ranks[j] > ranks[j - 1]);
    }
  }
});

test('buildHoverGrid: no points, or all at one place, is one cell', () => {
  const empty = buildHoverGrid(new Float64Array(0), new Float64Array(0), null);
  assert.equal(empty.cols * empty.rows, 1);
  const same = buildHoverGrid(Float64Array.of(2, 2), Float64Array.of(1, 1), null);
  assert.deepEqual(
    [same.cols, same.rows, [...same.start], [...same.ranks]],
    [1, 1, [0, 2], [0, 1]]
  );
});

// The nearest shown point by checking every drawn point: the smallest canvas
// distance within the radius, the first drawn of equally near points.
function bruteForce(state, mouseX, mouseY) {
  const { plot, selection, viewport } = state;
  const { reals, imags } = plot;
  const { centerX, centerY, scale } = plotTransform(reals, imags, viewport);
  const { order, count } = drawnPoints(state);
  const { zoomFactor, panX, panY } = viewport;
  let best = null,
    bestDist = Infinity;
  for (let i = 0; i < count; i++) {
    const k = order ? order[i] : i;
    const color = getColorClass(k, plot.colorCount);
    if (!isColorShown(selection.colors, color)) continue;
    const real = reals[k],
      imag = imags[k];
    const sx = (centerX + real * scale) * zoomFactor + panX;
    const sy = (centerY - imag * scale) * zoomFactor + panY;
    const d = Math.hypot(mouseX - sx, mouseY - sy);
    if (d < bestDist) {
      bestDist = d;
      best = { sx, sy, k, color, real, imag };
    }
  }
  const radius = reals.length > 8000 ? 5 : 10;
  return bestDist <= radius ? best : null;
}

test('findHoverPoint matches the brute-force nearest point within the radius', () => {
  const rand = lcg(12345);
  for (const n of [1, 37, 900, 9001]) {
    // Half the points on a few shared positions (Gaussian periods often
    // coincide), half spread out.
    const pool = Array.from({ length: Math.max(1, n >> 3) }, () => [
      rand() * 8 - 4,
      rand() * 2 - 1
    ]);
    const coords = Array.from({ length: n }, () =>
      rand() < 0.5 ? pool[(rand() * pool.length) | 0] : [rand() * 8 - 4, rand() * 2 - 1]
    );
    const state = createState();
    state.viewport.canvasW = 640;
    state.viewport.canvasH = 480;
    resetPlotState(state, pts(coords), 1 + ((rand() * 9) | 0));

    let hits = 0;
    for (let trial = 0; trial < 400; trial++) {
      const { viewport, plot } = state;
      if (trial % 100 === 50) setPlotMode(state, plot.mode === 'number' ? 'colorClass' : 'number');
      if (trial % 10 === 0) {
        viewport.zoomFactor = [0.05, 0.3, 1, 2.5, 17, 200][(rand() * 6) | 0];
        viewport.panX = (0.5 - rand()) * 640 * viewport.zoomFactor;
        viewport.panY = (0.5 - rand()) * 480 * viewport.zoomFactor;
        state.selection.colors = new Set(
          Array.from({ length: plot.colorCount }, (_, c) => c).filter(() => rand() < 0.3)
        );
        state.animation.k = rand() < 0.3 ? 1 + ((rand() * n) | 0) : 0;
      }
      // Near a point, or anywhere on the canvas.
      let mx = rand() * 640,
        my = rand() * 480;
      if (rand() < 0.8) {
        const { centerX, centerY, scale } = plotTransform(plot.reals, plot.imags, viewport);
        const k = (rand() * n) | 0;
        mx =
          (centerX + plot.reals[k] * scale) * viewport.zoomFactor +
          viewport.panX +
          (rand() - 0.5) * 24;
        my =
          (centerY - plot.imags[k] * scale) * viewport.zoomFactor +
          viewport.panY +
          (rand() - 0.5) * 24;
      }
      const expected = bruteForce(state, mx, my);
      assert.deepEqual(findHoverPoint(state, mx, my), expected, `n=${n} trial ${trial}`);
      if (expected) hits++;
    }
    assert.ok(hits > 40, `n=${n}: only ${hits} hits`);
  }
});

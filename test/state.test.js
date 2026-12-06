import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState,
  cancelAnimationLoop,
  resetAnimationState,
  resetPlotState,
  setColorCount,
  setPlotMode,
  setSelectedColors,
  pointCount
} from '../modules/state.js';
import { buildPalette } from '../modules/color-utils.js';

// n points k + 0i, as the worker returns them.
const pts = (n) => ({
  reals: Float64Array.from({ length: n }, (_, k) => k),
  imags: new Float64Array(n)
});

// A paused animation partway through its run.
function pausedPartway(state) {
  Object.assign(state.animation, {
    isPlaying: false,
    k: 5,
    startTime: 100,
    elapsedTime: 400,
    lastFrameTime: 500
  });
}

test('createState returns independent states', () => {
  const a = createState();
  const b = createState();
  resetPlotState(a, pts(3), 2);
  a.selection.colors.add(1);
  a.viewport.zoomFactor = 2;
  a.interaction.drag.active = true;
  assert.equal(pointCount(a.plot), 3);
  assert.equal(pointCount(b.plot), 0);
  assert.equal(b.plot.drawOrder, null);
  assert.equal(b.selection.colors.size, 0);
  assert.equal(b.viewport.zoomFactor, 1);
  assert.equal(b.interaction.drag.active, false);
});

test('cancelAnimationLoop cancels the pending frame once', (t) => {
  const cancelled = [];
  globalThis.cancelAnimationFrame = (id) => cancelled.push(id);
  t.after(() => {
    delete globalThis.cancelAnimationFrame;
  });
  const state = createState();
  state.animation.frameId = 42;
  cancelAnimationLoop(state);
  cancelAnimationLoop(state);
  assert.deepEqual(cancelled, [42]);
  assert.equal(state.animation.frameId, null);
});

test('resetAnimationState rewinds to the start and keeps the speed', () => {
  const state = createState();
  pausedPartway(state);
  state.animation.speed = 3;
  resetAnimationState(state);
  assert.deepEqual(
    { ...state.animation },
    {
      isPlaying: false,
      k: 0,
      speed: 3,
      startTime: null,
      elapsedTime: 0,
      lastFrameTime: null,
      frameId: null
    }
  );
});

test("resetPlotState sets the points and colors, and forgets the old plot's k and animation", () => {
  const state = createState();
  pausedPartway(state);
  state.plot.trackedK = 3;
  const points = pts(6);
  resetPlotState(state, points, 4);
  assert.equal(state.plot.reals, points.reals);
  assert.equal(state.plot.imags, points.imags);
  assert.equal(pointCount(state.plot), 6);
  assert.equal(state.plot.colorCount, 4);
  assert.deepEqual(state.plot.palette, buildPalette(4));
  assert.equal(state.plot.drawOrder, null);
  assert.equal(state.plot.trackedK, null);
  assert.equal(state.animation.k, 0);
  assert.equal(state.animation.elapsedTime, 0);
});

test('setColorCount updates the palette and the color-class drawing order', () => {
  const state = createState();
  setPlotMode(state, 'colorClass');
  resetPlotState(state, pts(6), 3);
  // 3 colors: class order 0, 2, 1
  assert.deepEqual([...state.plot.drawOrder], [0, 3, 2, 5, 1, 4]);
  setColorCount(state, 2);
  assert.equal(state.plot.colorCount, 2);
  assert.deepEqual(state.plot.palette, buildPalette(2));
  assert.deepEqual([...state.plot.drawOrder], [0, 2, 4, 1, 3, 5]);
});

test('setPlotMode switches the drawing order', () => {
  const state = createState();
  resetPlotState(state, pts(4), 2);
  setPlotMode(state, 'colorClass');
  assert.equal(state.plot.mode, 'colorClass');
  assert.deepEqual([...state.plot.drawOrder], [0, 2, 1, 3]);
  setPlotMode(state, 'number');
  assert.equal(state.plot.drawOrder, null);
});

test('setSelectedColors keeps only whole indices below the color count', () => {
  const state = createState();
  resetPlotState(state, pts(5), 3);
  setSelectedColors(state, [0, 2, 3, -1, 1.5, NaN, 2]);
  assert.deepEqual([...state.selection.colors], [0, 2]);
  setSelectedColors(state, []);
  assert.equal(state.selection.colors.size, 0);
});

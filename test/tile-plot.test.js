import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pointSize,
  tileLayout,
  MAX_POINT_SIZE,
  PLOT_RADIUS_FRACTION
} from '../modules/home/tile-plot.js';

test('a dense plot gets one-pixel points', () => {
  assert.equal(pointSize(100_000, 640), 1);
  assert.equal(pointSize(10_000_000, 640), 1);
});

test('a sparse plot gets larger points, up to the maximum', () => {
  assert.equal(pointSize(2000, 640), 2);
  assert.equal(pointSize(1184, 640), 3);
  assert.equal(pointSize(10, 640), MAX_POINT_SIZE);
});

test('points grow with the square they are drawn in', () => {
  assert.equal(pointSize(20_000, 640), 1);
  assert.equal(pointSize(20_000, 1600), 2);
});

test('a plot with no points still has a point size', () => {
  assert.equal(pointSize(0, 640), 1);
});

test('tileLayout centers the plot and puts its farthest point at the radius fraction', () => {
  const layout = tileLayout(1280, 1280, 2, 4, 100_000);
  assert.equal(layout.originX, 640);
  assert.equal(layout.originY, 640);
  assert.equal(layout.scale * 4, PLOT_RADIUS_FRACTION * 1280);
  // In a box that is not square, the smaller side decides.
  const wide = tileLayout(900, 400, 1, 2, 100_000);
  assert.deepEqual([wide.originX, wide.originY], [450, 200]);
  assert.equal(wide.scale * 2, PLOT_RADIUS_FRACTION * 400);
});

test('tileLayout sizes the points in CSS pixels, whatever the pixel ratio', () => {
  // 640 CSS pixels a side at ratios 1, 2 and 1.5.
  for (const distinctCount of [10, 2000, 100_000]) {
    const css = pointSize(distinctCount, 640);
    assert.equal(tileLayout(640, 640, 1, 1, distinctCount).size, css);
    assert.equal(tileLayout(1280, 1280, 2, 1, distinctCount).size, css * 2);
    assert.equal(tileLayout(960, 960, 1.5, 1, distinctCount).size, Math.round(css * 1.5));
  }
  // Never less than one pixel, even on a canvas smaller than its box.
  assert.equal(tileLayout(320, 320, 0.5, 1, 100_000).size, 1);
});

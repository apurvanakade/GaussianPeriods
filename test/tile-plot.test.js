import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointSize, MAX_POINT_SIZE } from '../modules/home/tile-plot.js';
import { pointsDrawnAt } from '../modules/home/live-plot.js';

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

test('the live tile draws its points evenly over the drawing time', () => {
  assert.equal(pointsDrawnAt(0, 1000, 8000), 0);
  assert.equal(pointsDrawnAt(2000, 1000, 8000), 250);
  assert.equal(pointsDrawnAt(7999, 1000, 8000), 999);
  assert.equal(pointsDrawnAt(8000, 1000, 8000), 1000);
  assert.equal(pointsDrawnAt(20_000, 1000, 8000), 1000);
  assert.equal(pointsDrawnAt(-5, 1000, 8000), 0);
});

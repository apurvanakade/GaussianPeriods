import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointSize, MAX_POINT_SIZE } from '../modules/home/tile-plot.js';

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

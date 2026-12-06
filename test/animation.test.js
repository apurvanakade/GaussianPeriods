import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pointDuration, animationKAt, elapsedForK } from '../modules/animation.js';

test('pointDuration: 100 points per second at speed 1 is 10 ms a point', () => {
  assert.equal(pointDuration(100, 1), 10);
  assert.equal(pointDuration(100, 2), 5);
  assert.equal(pointDuration(100, 0.5), 20);
});

test('animationKAt shows the first point at once, then one per point duration', () => {
  assert.equal(animationKAt(0, 100, 1), 1);
  assert.equal(animationKAt(9.99, 100, 1), 1);
  assert.equal(animationKAt(10, 100, 1), 2);
  assert.equal(animationKAt(1000, 100, 1), 101);
});

test('animationKAt scales with speed', () => {
  assert.equal(animationKAt(1000, 100, 2), 201);
  assert.equal(animationKAt(1000, 100, 0.5), 51);
});

test('elapsedForK is when a run starts showing k points', () => {
  assert.equal(elapsedForK(1, 100, 1), 0);
  assert.equal(elapsedForK(2, 100, 1), 10);
  assert.equal(elapsedForK(101, 100, 2), 500);
  for (const speed of [0.1, 1, 2.5, 50]) {
    for (const k of [1, 2, 37, 500]) {
      // Half a point past the boundary, so float rounding can't move k.
      const half = pointDuration(100, speed) / 2;
      const elapsed = elapsedForK(k, 100, speed);
      assert.equal(animationKAt(elapsed + half, 100, speed), k, `speed ${speed}, k ${k}`);
    }
  }
});

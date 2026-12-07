import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speedFromSlider, speedLabel } from '../modules/animation.js';

test('speedFromSlider doubles the speed at each step', () => {
  assert.deepEqual(
    [-3, -2, -1, 0, 1, 2, 3, 4].map(speedFromSlider),
    [0.125, 0.25, 0.5, 1, 2, 4, 8, 16]
  );
});

test('speedLabel names the speed and the time a run takes', () => {
  assert.equal(speedLabel(1, 8000), '1x · 8 s');
  assert.equal(speedLabel(0.125, 8000), '0.125x · 64 s');
  assert.equal(speedLabel(16, 8000), '16x · 0.5 s');
});

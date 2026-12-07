import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  runDuration,
  animationKAt,
  elapsedForK,
  speedFromSlider,
  speedLabel
} from '../modules/animation.js';
import { ANIMATION_DURATION_MS } from '../modules/config.js';

test('runDuration: the base time over the speed', () => {
  assert.equal(runDuration(1), ANIMATION_DURATION_MS);
  assert.equal(runDuration(1, 8000), 8000);
  assert.equal(runDuration(2, 8000), 4000);
  assert.equal(runDuration(0.25, 8000), 32000);
});

test('animationKAt shows the first point at once and the last before the end', () => {
  assert.equal(animationKAt(0, 100, 8000), 1);
  assert.equal(animationKAt(79.99, 100, 8000), 1);
  assert.equal(animationKAt(80, 100, 8000), 2);
  assert.equal(animationKAt(4000, 100, 8000), 51);
  assert.equal(animationKAt(7920, 100, 8000), 100);
  assert.equal(animationKAt(8000, 100, 8000), 100);
  assert.equal(animationKAt(1e9, 100, 8000), 100);
});

test('animationKAt: a run takes the same time whatever n is', () => {
  for (const n of [2, 7, 1000, 20_000_000]) {
    assert.equal(animationKAt(0, n, 8000), 1, `n ${n} start`);
    assert.equal(animationKAt(4000, n, 8000), n / 2 + (n % 2 ? 0.5 : 1), `n ${n} half`);
    assert.ok(animationKAt(7999.9 * (1 - 1 / n), n, 8000) < n, `n ${n} before the end`);
    assert.equal(animationKAt(8000, n, 8000), n, `n ${n} end`);
  }
});

test('elapsedForK is a time at which a run shows k points', () => {
  assert.equal(elapsedForK(1, 100, 8000), 40);
  assert.equal(elapsedForK(51, 100, 8000), 4040);
  for (const duration of [1000, 8000, 32000]) {
    for (const n of [2, 7, 1000, 16383, 20_000_000]) {
      for (const k of [1, 2, Math.ceil(n / 3), n - 1, n]) {
        const elapsed = elapsedForK(k, n, duration);
        assert.equal(animationKAt(elapsed, n, duration), k, `duration ${duration}, n ${n}, k ${k}`);
      }
    }
  }
});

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

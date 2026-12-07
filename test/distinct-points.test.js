import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  countDistinctPoints,
  labelDistinctPoints,
  roundedKey
} from '../compute/distinct-points.js';
import { computeGaussianPeriods } from '../compute/gaussian-periods.js';

// The rule countDistinctPoints must follow, with a Set of strings.
function countByKeys(reals, imags) {
  const seen = new Set();
  for (let i = 0; i < reals.length; i++) {
    seen.add(`${roundedKey(reals[i])},${roundedKey(imags[i])}`);
  }
  return seen.size;
}

// A seeded generator (mulberry32), so that a failure replays.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

test('roundedKey rounds to the nearest multiple of 10^-6', () => {
  assert.equal(roundedKey(1), 1e6);
  assert.equal(roundedKey(-0.5), -5e5);
  assert.equal(roundedKey(1.2345674), 1234567);
  assert.equal(roundedKey(1.2345676), 1234568);
  assert.equal(roundedKey(-1.2345676), -1234568);
});

test('roundedKey: values a rounding error either side of 0 or of an integer agree', () => {
  for (const x of [0, 1, -1, 3, -0.5, 1e7]) {
    for (const error of [1e-9, -1e-9, 4e-16, -4e-16, 4e-7, -4e-7]) {
      assert.equal(roundedKey(x + error), roundedKey(x), `${x} + ${error}`);
    }
  }
  assert.ok(Object.is(roundedKey(-0), 0));
  assert.ok(Object.is(roundedKey(-1e-9), 0));
  assert.notEqual(roundedKey(6e-7), roundedKey(0));
  assert.notEqual(roundedKey(-6e-7), roundedKey(6e-7));
});

test('countDistinctPoints counts points equal to 6 decimals once', () => {
  const reals = Float64Array.of(1, 1 + 1e-9, 1, 0, -0.5);
  const imags = Float64Array.of(0, 0, 1e-3, 0, 0);
  assert.equal(countDistinctPoints(reals, imags), 4);
  assert.equal(countDistinctPoints(new Float64Array(0), new Float64Array(0)), 0);
  // 0 computed as a tiny number of either sign is one point.
  assert.equal(
    countDistinctPoints(Float64Array.of(0, -0, -1e-9, 1e-9), Float64Array.of(-0, 0, 1e-13, -1e-13)),
    1
  );
});

test('countDistinctPoints equals the number of distinct pairs of rounded coordinates', () => {
  const rand = random(42);
  const cases = [];
  const points = (n, point) => {
    const reals = new Float64Array(n),
      imags = new Float64Array(n);
    for (let i = 0; i < n; i++) [reals[i], imags[i]] = point();
    cases.push([reals, imags]);
  };
  // Random points in boxes of several sizes.
  for (const scale of [1e-6, 1e-3, 1, 100, 1e7]) {
    points(3000, () => [(rand() * 2 - 1) * scale, (rand() * 2 - 1) * scale]);
  }
  // Repeats of a few thousand points, some nudged by an ulp or two or by
  // 1e-7: enough distinct points to grow the table.
  const base = Array.from({ length: 5000 }, () => [rand() * 4 - 2, rand() * 4 - 2]);
  const nudges = [0, 0, 1e-7, -1e-7, 4e-16, -4e-16];
  points(50000, () => {
    const [re, im] = base[Math.floor(rand() * base.length)];
    return [re + nudges[Math.floor(rand() * nudges.length)], im];
  });
  // Gaussian periods, as the worker counts them.
  for (const [n, w] of [
    [13, 3],
    [91205, 39626],
    [100000, 45807],
    [30030, 1693],
    [20000, 1]
  ]) {
    const { reals, imags } = computeGaussianPeriods(n, w);
    cases.push([reals, imags]);
  }
  for (const [reals, imags] of cases) {
    assert.equal(countDistinctPoints(reals, imags), countByKeys(reals, imags));

    // labelDistinctPoints numbers the points 0, 1, ... in order of first
    // appearance, equal points alike.
    const { count, pointOf } = labelDistinctPoints(reals, imags);
    assert.equal(count, countByKeys(reals, imags));
    const numberOf = new Map();
    for (let i = 0; i < reals.length; i++) {
      const key = `${roundedKey(reals[i])},${roundedKey(imags[i])}`;
      if (!numberOf.has(key)) numberOf.set(key, numberOf.size);
      if (pointOf[i] !== numberOf.get(key)) assert.fail(`entry ${i} of ${reals.length}`);
    }
  }
});

test('labelDistinctPoints: no points', () => {
  const { count, pointOf } = labelDistinctPoints(new Float64Array(0), new Float64Array(0));
  assert.equal(count, 0);
  assert.deepEqual(pointOf, new Int32Array(0));
});

test('Gaussian periods: at most one distinct point per orbit', () => {
  // n = 13, w = 3: the period at k = 0 and the 4 coset periods.
  const small = computeGaussianPeriods(13, 3);
  assert.equal(countDistinctPoints(small.reals, small.imags), 5);
  // A primitive root: k = 0 gives 12, every other k gives -1.
  const two = computeGaussianPeriods(13, 2);
  assert.equal(countDistinctPoints(two.reals, two.imags), 2);
  // n = 185925, w = 766: 22329 orbits, many with the same period.
  const { reals, imags } = computeGaussianPeriods(185925, 766);
  assert.equal(reals.length, 22329);
  assert.equal(countDistinctPoints(reals, imags), 12406);
});

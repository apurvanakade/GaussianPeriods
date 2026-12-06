import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPlotInfo,
  setPlotInfoColorCount,
  buildStatusText,
  formatFactorization
} from '../modules/plot-info.js';
import { computeGaussianPeriods } from '../modules/gaussian-periods.js';
import { countDistinctPoints } from '../modules/math-utils.js';

// The worker's result for the n = 13, omega = 3 plot (order 3).
function plot13() {
  const { reals, imags, order } = computeGaussianPeriods(13, 3);
  return { order, distinctCount: countDistinctPoints(reals, imags) };
}

// One point at 0.
const origin = { distinctCount: 1 };

test('formatFactorization writes prime powers, marks primes, and leaves 0 and 1', () => {
  assert.equal(formatFactorization(0), '0');
  assert.equal(formatFactorization(1), '1');
  assert.equal(formatFactorization(13), '13 (prime)');
  assert.equal(formatFactorization(8), '2^3');
  assert.equal(formatFactorization(40), '2^3 · 5');
  assert.equal(formatFactorization(91205), '5 · 17 · 29 · 37');
});

test('buildPlotInfo computes the status panel numbers', () => {
  const info = buildPlotInfo({ n: 13, w: 3, c: 1, ...plot13() });
  assert.deepEqual(info, {
    n: 13,
    w: 3,
    c: 1,
    order: 3,
    distinctCount: 5, // the period at k = 0 and the 4 periods of the subgroup's cosets
    factorsN: '13 (prime)',
    factorsOmega: '3 (prime)',
    factorsOmegaMinusOne: '2 (prime)',
    gcdOmegaMinusOne: 1,
    gcdColorsN: 1,
    gcdColorsOrder: 1,
    omegaInverse: 9 // 3 * 9 = 27 = 1 mod 13
  });
});

test('buildPlotInfo: factorizations and gcds with omega - 1, colors and the order', () => {
  const info = buildPlotInfo({ n: 12, w: 7, c: 4, order: 2, ...origin });
  assert.equal(info.factorsN, '2^2 · 3');
  assert.equal(info.factorsOmegaMinusOne, '2 · 3');
  assert.equal(info.gcdOmegaMinusOne, 6);
  assert.equal(info.gcdColorsN, 4);
  assert.equal(info.gcdColorsOrder, 2);
  assert.equal(info.omegaInverse, 7); // 7 * 7 = 49 = 1 mod 12
});

test('buildPlotInfo: omega = 1 has omega - 1 = 0', () => {
  const info = buildPlotInfo({ n: 12, w: 1, c: 1, order: 1, ...origin });
  assert.equal(info.factorsOmega, '1');
  assert.equal(info.factorsOmegaMinusOne, '0');
  assert.equal(info.gcdOmegaMinusOne, 12);
});

test('setPlotInfoColorCount updates c and its gcds, and nothing else', () => {
  const info = buildPlotInfo({ n: 12, w: 5, c: 2, order: 2, ...origin });
  const before = { ...info };
  setPlotInfoColorCount(info, 3);
  assert.deepEqual(info, { ...before, c: 3, gcdColorsN: 3, gcdColorsOrder: 1 });
});

test('buildStatusText lists the metadata, one line each', () => {
  const info = buildPlotInfo({ n: 91205, w: 39626, c: 5, order: 4, distinctCount: 22801 });
  assert.equal(
    buildStatusText(info),
    [
      'N = 5 · 17 · 29 · 37',
      'omega = 2 · 19813',
      'omega - 1 = 5^3 · 317',
      'ord_N(omega): 4',
      'distinct visible: 22801 / 91205',
      'gcd(N, omega - 1): 5',
      'gcd(colors, N): 5',
      'gcd(colors, ord_N(omega)): 1',
      'omega inverse mod N: ' + info.omegaInverse
    ].join('\n')
  );
});

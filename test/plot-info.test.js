import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlotInfo, setPlotInfoColorCount, buildStatusText } from '../modules/plot-info.js';
import { computeGaussianPeriods } from '../modules/gaussian-periods.js';

// The n = 13, omega = 3 plot (order 3), as plot() builds it from the worker's result.
function plot13() {
  const { reals, imags, order } = computeGaussianPeriods(13, 3);
  const points = Array.from({ length: 13 }, (_, k) => ({ k, real: reals[k], imag: imags[k] }));
  return { points, order };
}

test('buildPlotInfo computes the status panel numbers', () => {
  const { points, order } = plot13();
  const info = buildPlotInfo({ n: 13, w: 3, c: 1, order, points, computeTime: 4.5 });
  assert.deepEqual(info, {
    n: 13, w: 3, c: 1,
    order: 3,
    distinctCount: 5,          // the period at k = 0 and the 4 periods of the subgroup's cosets
    gcdOmegaN: 1,
    gcdOmegaMinusOne: 1,
    gcdColorsN: 1,
    gcdColorsOrder: 1,
    omegaInverse: 9,           // 3 * 9 = 27 = 1 mod 13
    computeTime: 4.5
  });
});

test('buildPlotInfo: gcds with omega - 1, colors and the order', () => {
  const points = [{ k: 0, real: 0, imag: 0 }];
  const info = buildPlotInfo({ n: 12, w: 7, c: 4, order: 2, points, computeTime: 0 });
  assert.equal(info.gcdOmegaMinusOne, 6);
  assert.equal(info.gcdColorsN, 4);
  assert.equal(info.gcdColorsOrder, 2);
  assert.equal(info.omegaInverse, 7); // 7 * 7 = 49 = 1 mod 12
});

test('setPlotInfoColorCount updates c and its gcds, and nothing else', () => {
  const points = [{ k: 0, real: 0, imag: 0 }];
  const info = buildPlotInfo({ n: 12, w: 5, c: 2, order: 2, points, computeTime: 1 });
  const before = { ...info };
  setPlotInfoColorCount(info, 3);
  assert.deepEqual(info, { ...before, c: 3, gcdColorsN: 3, gcdColorsOrder: 1 });
});

test('buildStatusText lists the metadata, one line each', () => {
  const { points, order } = plot13();
  const info = buildPlotInfo({ n: 13, w: 3, c: 1, order, points, computeTime: 4.5 });
  assert.equal(buildStatusText(info), [
    'time: 4.50 ms',
    'ord_N(omega): 3',
    'distinct visible: 5 / 13',
    'gcd(N, omega): 1',
    'gcd(N, omega - 1): 1',
    'gcd(colors, N): 1',
    'gcd(colors, ord_N(omega)): 1',
    'omega inverse mod N: 9'
  ].join('\n'));
});

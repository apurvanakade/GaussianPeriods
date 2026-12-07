import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPlotInfo, buildSummaryRows, formatFactorization } from '../modules/plot-info.js';
import { computeGaussianPeriods } from '../compute/gaussian-periods.js';
import { countDistinctPoints } from '../compute/distinct-points.js';
import { factorize } from '../compute/number-theory.js';

// The worker's factorizations of n, w and w - 1.
function factorsOf(n, w) {
  return { n: factorize(n), omega: factorize(w), omegaMinusOne: factorize(w - 1) };
}

// The worker's result for the n = 13, ω = 3 plot (order 3).
function plot13() {
  const { reals, imags, order } = computeGaussianPeriods(13, 3);
  return { order, distinctCount: countDistinctPoints(reals, imags), factors: factorsOf(13, 3) };
}

// One point at 0.
const origin = { distinctCount: 1 };

test('formatFactorization writes prime powers, marks primes, and leaves 0 and 1', () => {
  assert.equal(formatFactorization(0, []), '0');
  assert.equal(formatFactorization(1, []), '1');
  assert.equal(formatFactorization(13, [[13, 1]]), '13 (prime)');
  assert.equal(formatFactorization(8, [[2, 3]]), '2^3');
  assert.equal(
    formatFactorization(40, [
      [2, 3],
      [5, 1]
    ]),
    '2^3 · 5'
  );
  assert.equal(formatFactorization(91205, factorize(91205)), '5 · 17 · 29 · 37');
});

test('formatFactorization only formats the factors it is given', () => {
  // A large prime: the main thread never runs trial division on it.
  assert.equal(
    formatFactorization(9007199254740881, [[9007199254740881, 1]]),
    '9007199254740881 (prime)'
  );
});

test('buildPlotInfo computes the summary numbers', () => {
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
    omegaInverse: 9 // 3 * 9 = 27 = 1 mod 13
  });
});

test('buildPlotInfo: factorizations and the inverse of ω', () => {
  const info = buildPlotInfo({ n: 12, w: 7, c: 4, order: 2, ...origin, factors: factorsOf(12, 7) });
  assert.equal(info.factorsN, '2^2 · 3');
  assert.equal(info.factorsOmegaMinusOne, '2 · 3');
  assert.equal(info.omegaInverse, 7); // 7 * 7 = 49 = 1 mod 12
});

test('buildPlotInfo: ω = 1 has ω - 1 = 0', () => {
  const info = buildPlotInfo({ n: 12, w: 1, c: 1, order: 1, ...origin, factors: factorsOf(12, 1) });
  assert.equal(info.factorsOmega, '1');
  assert.equal(info.factorsOmegaMinusOne, '0');
});

// The rows as "label: value" lines.
const summaryLines = (info) =>
  buildSummaryRows(info).map(({ label, value }) => `${label}: ${value}`);

test('buildSummaryRows lists the metadata, one row each', () => {
  const info = buildPlotInfo({
    n: 91205,
    w: 39626,
    c: 5,
    order: 4,
    distinctCount: 22801,
    factors: factorsOf(91205, 39626)
  });
  assert.deepEqual(summaryLines(info), [
    'N: 5 · 17 · 29 · 37',
    'ω: 2 · 19813',
    'ω − 1: 5^3 · 317',
    'colors: 5 (prime)',
    'ord(ω): 4',
    'ω⁻¹: ' + info.omegaInverse,
    'points: 22801 distinct of 91205'
  ]);
  // Recoloring changes only info.c; the colors row follows it.
  assert.ok(summaryLines({ ...info, c: 1 }).includes('colors: 1'));
});

test('buildSummaryRows: every value is a string, and a short label has a title', () => {
  const info = buildPlotInfo({ n: 13, w: 3, c: 1, ...plot13() });
  const rows = buildSummaryRows(info);
  for (const { label, value } of rows) assert.equal(typeof value, 'string', label);
  for (const label of ['ord(ω)', 'ω⁻¹', 'points']) {
    assert.ok(rows.find((row) => row.label === label).title, label);
  }
});

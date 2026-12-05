import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildContrastingClassOrder, buildOrderedPoints, getColorClass } from '../modules/color-utils.js';

test('buildContrastingClassOrder interleaves the two halves of the palette', () => {
  assert.deepEqual(buildContrastingClassOrder(1), [0]);
  assert.deepEqual(buildContrastingClassOrder(2), [0, 1]);
  assert.deepEqual(buildContrastingClassOrder(4), [0, 2, 1, 3]);
  assert.deepEqual(buildContrastingClassOrder(5), [0, 3, 1, 4, 2]);
  assert.deepEqual(buildContrastingClassOrder(6), [0, 3, 1, 4, 2, 5]);
});

test('buildContrastingClassOrder is a permutation of 0..c-1', () => {
  for (let c = 1; c <= 50; c++) {
    const order = buildContrastingClassOrder(c);
    assert.equal(order.length, c);
    assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: c }, (_, i) => i));
  }
});

test('buildContrastingClassOrder of zero colors is empty', () => {
  assert.deepEqual(buildContrastingClassOrder(0), []);
});

test('getColorClass is k mod the color modulus', () => {
  assert.equal(getColorClass({ k: 0 }, 4), 0);
  assert.equal(getColorClass({ k: 7 }, 4), 3);
  assert.equal(getColorClass({ k: 12 }, 4), 0);
  assert.equal(getColorClass({ k: 5 }, 1), 0);
});

test('getColorClass is non-negative for negative k', () => {
  assert.equal(getColorClass({ k: -1 }, 4), 3);
  assert.equal(getColorClass({ k: -8 }, 4), 0);
  assert.equal(getColorClass({ k: -5 }, 3), 1);
});

const pts = (n) => Array.from({ length: n }, (_, k) => ({ k, real: k, imag: 0 }));

test('buildOrderedPoints keeps the points as given in number mode', () => {
  const points = pts(7);
  assert.equal(buildOrderedPoints(points, 3, 'number'), points);
});

test('buildOrderedPoints groups by color class in contrasting order in colorClass mode', () => {
  // 4 colors: class order 0, 2, 1, 3
  const ks = buildOrderedPoints(pts(10), 4, 'colorClass').map(p => p.k);
  assert.deepEqual(ks, [0, 4, 8, 2, 6, 1, 5, 9, 3, 7]);
});

test('buildOrderedPoints of no points is the empty input', () => {
  const points = [];
  assert.equal(buildOrderedPoints(points, 3, 'colorClass'), points);
});

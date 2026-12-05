import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gcd, modInverse, countDistinctPoints } from '../modules/math-utils.js';

test('gcd of small pairs', () => {
  assert.equal(gcd(12, 18), 6);
  assert.equal(gcd(18, 12), 6);
  assert.equal(gcd(13, 3), 1);
  assert.equal(gcd(17, 17), 17);
  assert.equal(gcd(1, 1000), 1);
  assert.equal(gcd(91205, 2), 1);
  assert.equal(gcd(91205, 5), 5);
});

test('gcd with a zero argument', () => {
  assert.equal(gcd(7, 0), 7);
  assert.equal(gcd(0, 7), 7);
  assert.equal(gcd(0, 0), 0);
});

test('gcd of large safe integers', () => {
  assert.equal(gcd(2 ** 31 - 1, 2 ** 30), 1);
  assert.equal(gcd(2 ** 40, 2 ** 20 * 3), 2 ** 20);
});

test('modInverse satisfies w * inv = 1 (mod n)', () => {
  for (const [w, n] of [[3, 13], [2, 7], [5, 12], [7, 20], [1, 2], [12, 13], [16, 13]]) {
    const inv = modInverse(w, n);
    assert.ok(Number.isInteger(inv) && inv >= 0 && inv < n, `inverse of ${w} mod ${n} in range`);
    assert.equal((w * inv) % n, 1 % n, `${w} * ${inv} mod ${n}`);
  }
});

test('modInverse known values', () => {
  assert.equal(modInverse(3, 13), 9);
  assert.equal(modInverse(2, 7), 4);
  assert.equal(modInverse(5, 12), 5);
  assert.equal(modInverse(12, 13), 12);
});

test('modInverse returns null when w and n are not coprime', () => {
  assert.equal(modInverse(2, 4), null);
  assert.equal(modInverse(6, 9), null);
  assert.equal(modInverse(13, 13), null);
});

test('countDistinctPoints counts points equal to 6 decimals once', () => {
  const reals = Float64Array.of(1, 1 + 1e-9, 1, 0, -0.5);
  const imags = Float64Array.of(0, 0, 1e-3, 0, 0);
  assert.equal(countDistinctPoints(reals, imags), 4);
  assert.equal(countDistinctPoints(reals, imags, 12), 5);
  assert.equal(countDistinctPoints(new Float64Array(0), new Float64Array(0)), 0);
});

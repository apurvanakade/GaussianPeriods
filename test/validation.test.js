import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateInput, validateRecolorInput } from '../modules/validation.js';
import { MAX_N } from '../modules/config.js';

// validateInput and validateRecolorInput report through a status element;
// a plain object with textContent stands in for it.
function status() {
  return { textContent: '' };
}

test('validateInput accepts valid parameters and leaves the status alone', () => {
  for (const [n, w, c] of [
    [13, 3, 1],
    [12, 5, 4],
    [91205, 2, 5],
    [2, 1, 1],
    [MAX_N, 3, 2]
  ]) {
    const s = status();
    assert.equal(validateInput(n, w, c, s), true, `n=${n} w=${w} c=${c}`);
    assert.equal(s.textContent, '');
  }
});

test('validateInput rejects non-integers', () => {
  for (const [n, w, c] of [
    [13.5, 3, 1],
    [13, 3.2, 1],
    [13, 3, 0.5],
    [NaN, 3, 1],
    [13, Infinity, 1]
  ]) {
    const s = status();
    assert.equal(validateInput(n, w, c, s), false);
    assert.equal(s.textContent, 'n, w, and colors must be integers.');
  }
});

test('validateInput rejects values below the minimums', () => {
  for (const [n, w, c] of [
    [1, 1, 1],
    [13, 0, 1],
    [13, 3, 0],
    [-13, 3, 1]
  ]) {
    const s = status();
    assert.equal(validateInput(n, w, c, s), false);
    assert.equal(s.textContent, 'Use n >= 2, w >= 1, and colors >= 1.');
  }
});

test('validateInput rejects n above MAX_N', () => {
  const s = status();
  assert.equal(validateInput(MAX_N + 1, 1, 1, s), false);
  assert.match(s.textContent, /^n can be at most /);
  assert.ok(s.textContent.includes(MAX_N.toLocaleString()));
});

test('validateInput rejects w beyond the safe integer range', () => {
  const s = status();
  assert.equal(validateInput(13, 2 ** 60, 1, s), false);
  assert.equal(s.textContent, 'w is too large to handle exactly; reduce it mod n first.');
});

test('validateInput rejects n and w that are not coprime', () => {
  const s = status();
  assert.equal(validateInput(12, 8, 1, s), false);
  assert.equal(s.textContent, 'n and w must be coprime. gcd(12, 8) = 4.');
});

test('validateInput rejects a color count that does not divide n', () => {
  const s = status();
  assert.equal(validateInput(13, 3, 2, s), false);
  assert.match(s.textContent, /colors must divide n\. 2 does not divide 13\.$/);
});

test('validateInput rejects colors equal to n', () => {
  const s = status();
  assert.equal(validateInput(13, 3, 13, s), false);
  assert.match(s.textContent, /colors must be less than n\.$/);
});

test('validateRecolorInput accepts proper divisors of n', () => {
  for (const [c, n] of [
    [1, 13],
    [2, 12],
    [3, 12],
    [6, 12],
    [5, 91205]
  ]) {
    const s = status();
    assert.equal(validateRecolorInput(c, n, s), true, `c=${c} n=${n}`);
    assert.equal(s.textContent, '');
  }
});

test('validateRecolorInput rejects non-positive or non-integer moduli', () => {
  for (const c of [0, -2, 1.5, NaN]) {
    const s = status();
    assert.equal(validateRecolorInput(c, 12, s), false);
    assert.equal(s.textContent, 'The color modulus must be a positive integer.');
  }
});

test('validateRecolorInput rejects a modulus that does not divide n', () => {
  const s = status();
  assert.equal(validateRecolorInput(5, 12, s), false);
  assert.match(s.textContent, /must divide n\. 5 does not divide 12\.$/);
});

test('validateRecolorInput rejects a modulus equal to n', () => {
  const s = status();
  assert.equal(validateRecolorInput(12, 12, s), false);
  assert.equal(s.textContent, 'The color modulus must be a proper divisor of 12.');
});

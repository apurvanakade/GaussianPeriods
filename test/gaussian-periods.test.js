import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeGaussianPeriods, gaussianPeriodInputError } from '../modules/gaussian-periods.js';
import { MAX_N } from '../modules/config.js';

const EPS = 1e-9;

// Expected values come from the definition, computed here without the module:
// H = { w^j mod n } found by brute force, and the k-th period is
// sum over r in H of e^(2 pi i k r / n), evaluated with Math.cos / Math.sin directly.
function subgroup(n, w) {
  const h = new Set();
  let x = 1 % n;
  while (!h.has(x)) {
    h.add(x);
    x = (x * w) % n;
  }
  return [...h];
}

function periodByDefinition(n, w, k) {
  let re = 0,
    im = 0;
  for (const r of subgroup(n, w)) {
    re += Math.cos((2 * Math.PI * k * r) / n);
    im += Math.sin((2 * Math.PI * k * r) / n);
  }
  return [re, im];
}

function assertClose(actual, expected, label) {
  assert.ok(Math.abs(actual - expected) < EPS, `${label}: got ${actual}, expected ${expected}`);
}

function assertMatchesDefinition(n, w) {
  const { reals, imags, residues, order } = computeGaussianPeriods(n, w);
  const h = subgroup(n, w);
  assert.equal(order, h.length, `order of ${w} mod ${n}`);
  assert.deepEqual(
    [...residues].sort((a, b) => a - b),
    [...h].sort((a, b) => a - b)
  );
  assert.equal(reals.length, n);
  assert.equal(imags.length, n);
  for (let k = 0; k < n; k++) {
    const [re, im] = periodByDefinition(n, w, k);
    assertClose(reals[k], re, `n=${n} w=${w} k=${k} real`);
    assertClose(imags[k], im, `n=${n} w=${w} k=${k} imag`);
  }
}

test('n = 13, w = 3: subgroup {1, 3, 9} in order of powers', () => {
  const { residues, order } = computeGaussianPeriods(13, 3);
  assert.ok(residues instanceof Int32Array);
  assert.deepEqual([...residues], [1, 3, 9]);
  assert.equal(order, 3);
});

test('n = 13, w = 3: every period matches the definition', () => {
  assertMatchesDefinition(13, 3);
});

test('n = 13, w = 3: four distinct periods, roots of x^4 + x^3 + 2x^2 - 4x + 3, summing to -1', () => {
  const { reals, imags } = computeGaussianPeriods(13, 3);
  // k = 0 gives |H| = 3. The four cosets of H in (Z/13Z)* give four periods;
  // -1 is not in H, so they are complex: real parts (-1 +- sqrt 13) / 4.
  assertClose(reals[0], 3, 'k=0 real');
  assertClose(imags[0], 0, 'k=0 imag');
  const mul = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
  let sumRe = 0,
    sumIm = 0;
  for (const k of [1, 2, 4, 7]) {
    const x = [reals[k], imags[k]];
    const x2 = mul(x, x),
      x3 = mul(x2, x),
      x4 = mul(x3, x);
    assertClose(
      x4[0] + x3[0] + 2 * x2[0] - 4 * x[0] + 3,
      0,
      `minimal polynomial real part at k=${k}`
    );
    assertClose(x4[1] + x3[1] + 2 * x2[1] - 4 * x[1], 0, `minimal polynomial imag part at k=${k}`);
    sumRe += x[0];
    sumIm += x[1];
  }
  assertClose(sumRe, -1, 'sum of the four periods, real part');
  assertClose(sumIm, 0, 'sum of the four periods, imag part');
  for (const k of [1, 4]) assertClose(reals[k], (-1 + Math.sqrt(13)) / 4, `real k=${k}`);
  for (const k of [2, 7]) assertClose(reals[k], (-1 - Math.sqrt(13)) / 4, `real k=${k}`);
  // Periods are constant on cosets: k and 3k give the same value.
  for (let k = 1; k < 13; k++) {
    assertClose(reals[k], reals[(3 * k) % 13], `real k=${k} vs 3k`);
    assertClose(imags[k], imags[(3 * k) % 13], `imag k=${k} vs 3k`);
  }
});

test('n = 7, w = 2: periods are (-1 +- i sqrt 7) / 2', () => {
  const { reals, imags } = computeGaussianPeriods(7, 2);
  assertClose(reals[0], 3, 'k=0 real');
  assertClose(imags[0], 0, 'k=0 imag');
  const s = Math.sqrt(7) / 2;
  for (const k of [1, 2, 4]) {
    assertClose(reals[k], -0.5, `k=${k} real`);
    assertClose(imags[k], s, `k=${k} imag`);
  }
  for (const k of [3, 5, 6]) {
    assertClose(reals[k], -0.5, `k=${k} real`);
    assertClose(imags[k], -s, `k=${k} imag`);
  }
});

test('n = 5, w = 4: periods are (-1 +- sqrt 5) / 2', () => {
  const { reals, imags } = computeGaussianPeriods(5, 4);
  assertClose(reals[0], 2, 'k=0');
  for (const k of [1, 4]) assertClose(reals[k], (Math.sqrt(5) - 1) / 2, `k=${k}`);
  for (const k of [2, 3]) assertClose(reals[k], (-Math.sqrt(5) - 1) / 2, `k=${k}`);
  for (let k = 0; k < 5; k++) assertClose(imags[k], 0, `imag k=${k}`);
});

test('n = 13, w = 2 (a primitive root): every nonzero k gives -1', () => {
  const { reals, imags, order } = computeGaussianPeriods(13, 2);
  assert.equal(order, 12);
  assertClose(reals[0], 12, 'k=0');
  for (let k = 1; k < 13; k++) {
    assertClose(reals[k], -1, `k=${k} real`);
    assertClose(imags[k], 0, `k=${k} imag`);
  }
});

test('w = 1: the periods are the n-th roots of unity', () => {
  const { reals, imags, residues } = computeGaussianPeriods(10, 1);
  assert.deepEqual([...residues], [1]);
  for (let k = 0; k < 10; k++) {
    assertClose(reals[k], Math.cos((2 * Math.PI * k) / 10), `k=${k} real`);
    assertClose(imags[k], Math.sin((2 * Math.PI * k) / 10), `k=${k} imag`);
  }
});

test('w is reduced mod n first', () => {
  const a = computeGaussianPeriods(13, 3);
  const b = computeGaussianPeriods(13, 16);
  assert.deepEqual([...b.residues], [...a.residues]);
  assert.deepEqual([...b.reals], [...a.reals]);
  assert.deepEqual([...b.imags], [...a.imags]);
});

test('composite and prime moduli match the definition', () => {
  for (const [n, w] of [
    [2, 1],
    [8, 3],
    [12, 5],
    [12, 7],
    [15, 2],
    [21, 4],
    [31, 5],
    [97, 10],
    [100, 3]
  ]) {
    assertMatchesDefinition(n, w);
  }
});

test('results are independent typed arrays', () => {
  const { reals, imags, residues } = computeGaussianPeriods(13, 3);
  assert.ok(reals instanceof Float64Array);
  assert.ok(imags instanceof Float64Array);
  assert.equal(residues.buffer.byteLength, residues.byteLength, 'residues own their buffer');
  assert.notEqual(reals.buffer, imags.buffer);
});

test('gaussianPeriodInputError accepts valid input', () => {
  assert.equal(gaussianPeriodInputError(13, 3), null);
  assert.equal(gaussianPeriodInputError(2, 1), null);
  assert.equal(gaussianPeriodInputError(MAX_N, 3), null);
  assert.equal(gaussianPeriodInputError(13, 16), null);
});

test('gaussianPeriodInputError rejects n and w that are not coprime', () => {
  assert.equal(gaussianPeriodInputError(4, 2), 'N and omega must be coprime. gcd(4, 2) = 2.');
  assert.equal(gaussianPeriodInputError(12, 8), 'N and omega must be coprime. gcd(12, 8) = 4.');
  assert.equal(gaussianPeriodInputError(13, 13), 'N and omega must be coprime. gcd(13, 13) = 13.');
  assert.equal(gaussianPeriodInputError(13, 26), 'N and omega must be coprime. gcd(13, 26) = 13.');
});

test('gaussianPeriodInputError rejects bad input with the worker message', () => {
  const message = `N must be an integer from 2 to ${MAX_N.toLocaleString()} and omega a positive integer.`;
  for (const [n, w] of [
    [1, 1],
    [MAX_N + 1, 3],
    [13.5, 3],
    [13, 0],
    [13, 2.5],
    [13, 2 ** 60],
    ['13', 3],
    [undefined, 3]
  ]) {
    assert.equal(gaussianPeriodInputError(n, w), message, `n=${n} w=${w}`);
  }
});

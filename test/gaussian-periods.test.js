import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGaussianPeriods,
  gaussianPeriodInputError,
  labelOrbits,
  MAX_N
} from '../compute/gaussian-periods.js';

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

// The periods as one value per k: reals[k] + i imags[k], with the order of w.
function periodsByK(n, w) {
  const { orbitOf, reals, imags, order } = computeGaussianPeriods(n, w);
  return {
    reals: Array.from(orbitOf, (o) => reals[o]),
    imags: Array.from(orbitOf, (o) => imags[o]),
    order
  };
}

function assertMatchesDefinition(n, w) {
  const { orbitOf, reals, imags, order } = computeGaussianPeriods(n, w);
  assert.equal(order, subgroup(n, w).length, `order of ${w} mod ${n}`);
  assert.equal(orbitOf.length, n);
  assert.equal(reals.length, imags.length);
  for (let k = 0; k < n; k++) {
    const [re, im] = periodByDefinition(n, w, k);
    assertClose(reals[orbitOf[k]], re, `n=${n} w=${w} k=${k} real`);
    assertClose(imags[orbitOf[k]], im, `n=${n} w=${w} k=${k} imag`);
  }
}

// The orbits of multiplication by w on Z/nZ, by brute force: sorted lists of
// their elements, in order of their smallest element.
function orbitsByDefinition(n, w) {
  const seen = new Set();
  const orbits = [];
  const h = subgroup(n, w);
  for (let k = 0; k < n; k++) {
    if (seen.has(k)) continue;
    const orbit = [...new Set(h.map((r) => (k * r) % n))].sort((a, b) => a - b);
    for (const j of orbit) seen.add(j);
    orbits.push(orbit);
  }
  return orbits;
}

const MODULI = [
  [2, 1],
  [8, 3],
  [12, 5],
  [12, 7],
  [15, 2],
  [21, 4],
  [31, 5],
  [97, 10],
  [100, 3],
  [360, 7],
  [1001, 10]
];

test('labelOrbits numbers the orbits of multiplication by w, by smallest element', () => {
  const { orbitOf, orbitCount } = labelOrbits(13, 3);
  assert.ok(orbitOf instanceof Int32Array);
  // {0}, {1, 3, 9}, {2, 6, 5}, {4, 12, 10}, {7, 8, 11}
  assert.deepEqual([...orbitOf], [0, 1, 2, 1, 3, 2, 2, 4, 4, 1, 3, 4, 3]);
  assert.equal(orbitCount, 5);

  for (const [n, w] of MODULI) {
    const { orbitOf, orbitCount } = labelOrbits(n, w);
    const expected = orbitsByDefinition(n, w);
    assert.equal(orbitCount, expected.length, `n=${n} w=${w}`);
    expected.forEach((orbit, o) => {
      for (const k of orbit) assert.equal(orbitOf[k], o, `n=${n} w=${w} k=${k}`);
    });
  }
});

test('labelOrbits: w = 1 puts every k in an orbit of its own', () => {
  const { orbitOf, orbitCount } = labelOrbits(10, 1);
  assert.deepEqual([...orbitOf], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(orbitCount, 10);
});

test('n = 13, w = 3: one period per orbit, and the order of w', () => {
  const { orbitOf, reals, imags, order } = computeGaussianPeriods(13, 3);
  assert.equal(order, 3);
  assert.deepEqual([...orbitOf], [...labelOrbits(13, 3).orbitOf]);
  assert.equal(reals.length, 5);
  assert.equal(imags.length, 5);
});

test('n = 13, w = 3: every period matches the definition', () => {
  assertMatchesDefinition(13, 3);
});

test('n = 13, w = 3: four distinct periods, roots of x^4 + x^3 + 2x^2 - 4x + 3, summing to -1', () => {
  const { reals, imags } = periodsByK(13, 3);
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
});

test('n = 7, w = 2: periods are (-1 +- i sqrt 7) / 2', () => {
  const { reals, imags } = periodsByK(7, 2);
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
  const { reals } = periodsByK(5, 4);
  assertClose(reals[0], 2, 'k=0');
  for (const k of [1, 4]) assertClose(reals[k], (Math.sqrt(5) - 1) / 2, `k=${k}`);
  for (const k of [2, 3]) assertClose(reals[k], (-Math.sqrt(5) - 1) / 2, `k=${k}`);
});

test('n = 13, w = 2 (a primitive root): every nonzero k gives -1', () => {
  const { reals, imags, order } = periodsByK(13, 2);
  assert.equal(order, 12);
  assertClose(reals[0], 12, 'k=0');
  for (let k = 1; k < 13; k++) {
    assertClose(reals[k], -1, `k=${k} real`);
    assertClose(imags[k], 0, `k=${k} imag`);
  }
});

test('w = 1: the periods are the n-th roots of unity', () => {
  const { reals, imags, order } = periodsByK(10, 1);
  assert.equal(order, 1);
  for (let k = 0; k < 10; k++) {
    assertClose(reals[k], Math.cos((2 * Math.PI * k) / 10), `k=${k} real`);
    assertClose(imags[k], Math.sin((2 * Math.PI * k) / 10), `k=${k} imag`);
  }
});

test('w is reduced mod n first', () => {
  assert.deepEqual(computeGaussianPeriods(13, 16), computeGaussianPeriods(13, 3));
});

test('composite and prime moduli match the definition', () => {
  for (const [n, w] of MODULI) assertMatchesDefinition(n, w);
});

test('a k that is not a unit: a smaller orbit, and still the sum over all of H', () => {
  // n = 12, w = 5: H = {1, 5}. k = 3 has orbit {3} (3 * 5 = 15 = 3), so the
  // sum over H counts ζ^3 = i twice.
  const { reals, imags } = periodsByK(12, 5);
  assertClose(reals[3], 0, 'k=3 real');
  assertClose(imags[3], 2, 'k=3 imag');
  // k = 6 has orbit {6}: ζ^6 = -1, twice.
  assertClose(reals[6], -2, 'k=6 real');
  assertClose(imags[6], 0, 'k=6 imag');
});

test('the periods of k and n - k are exact conjugates', () => {
  for (const [n, w] of [...MODULI, [91205, 39626]]) {
    const { orbitOf, reals, imags } = computeGaussianPeriods(n, w);
    for (let k = 1; k < n; k++) {
      const a = orbitOf[k],
        b = orbitOf[n - k];
      assert.equal(reals[a], reals[b], `n=${n} w=${w} k=${k} real`);
      // + 0 turns -0 into 0, which assert.equal tells apart.
      assert.equal(imags[a] + 0, -imags[b] + 0, `n=${n} w=${w} k=${k} imag`);
    }
  }
});

test('a period whose orbit holds k and n - k has imaginary part exactly 0', () => {
  // -1 is in H, so every period is real.
  for (const [n, w] of [
    [5, 4],
    [13, 2],
    [13, 12],
    [100, 99]
  ]) {
    const { imags } = computeGaussianPeriods(n, w);
    assert.ok(
      imags.every((im) => im === 0),
      `n=${n} w=${w}`
    );
  }
  // k = 0, and k = n / 2 for even n, are their own conjugates for any w.
  const { orbitOf, imags } = computeGaussianPeriods(100, 3);
  assert.equal(imags[orbitOf[0]], 0);
  assert.equal(imags[orbitOf[50]], 0);
});

test('results are independent typed arrays', () => {
  const { orbitOf, reals, imags } = computeGaussianPeriods(13, 3);
  assert.ok(orbitOf instanceof Int32Array);
  assert.ok(reals instanceof Float64Array);
  assert.ok(imags instanceof Float64Array);
  assert.notEqual(reals.buffer, imags.buffer);
});

test('gaussianPeriodInputError accepts valid input', () => {
  assert.equal(gaussianPeriodInputError(13, 3), null);
  assert.equal(gaussianPeriodInputError(2, 1), null);
  assert.equal(gaussianPeriodInputError(MAX_N, 3), null);
  assert.equal(gaussianPeriodInputError(13, 16), null);
});

test('gaussianPeriodInputError rejects n and w that are not coprime', () => {
  assert.equal(gaussianPeriodInputError(4, 2), 'N and ω must be coprime. gcd(4, 2) = 2.');
  assert.equal(gaussianPeriodInputError(12, 8), 'N and ω must be coprime. gcd(12, 8) = 4.');
  assert.equal(gaussianPeriodInputError(13, 13), 'N and ω must be coprime. gcd(13, 13) = 13.');
  assert.equal(gaussianPeriodInputError(13, 26), 'N and ω must be coprime. gcd(13, 26) = 13.');
});

test('gaussianPeriodInputError rejects bad input with the worker message', () => {
  const message = `N must be an integer from 2 to ${MAX_N.toLocaleString()} and ω a positive integer.`;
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

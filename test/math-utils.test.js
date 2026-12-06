import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  gcd,
  modInverse,
  factorize,
  countDistinctPoints,
  fixedKey
} from '../modules/math-utils.js';
import { computeGaussianPeriods } from '../modules/gaussian-periods.js';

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
  for (const [w, n] of [
    [3, 13],
    [2, 7],
    [5, 12],
    [7, 20],
    [1, 2],
    [12, 13],
    [16, 13]
  ]) {
    const inv = modInverse(w, n);
    assert.ok(Number.isInteger(inv) && inv >= 0 && inv < n, `inverse of ${w} mod ${n} in range`);
    assert.equal((w * inv) % n, 1 % n, `${w} * ${inv} mod ${n}`);
  }
});

test('factorize gives the prime powers in increasing order', () => {
  assert.deepEqual(factorize(2), [[2, 1]]);
  assert.deepEqual(factorize(13), [[13, 1]]);
  assert.deepEqual(factorize(1024), [[2, 10]]);
  assert.deepEqual(factorize(360), [
    [2, 3],
    [3, 2],
    [5, 1]
  ]);
  assert.deepEqual(factorize(91205), [
    [5, 1],
    [17, 1],
    [29, 1],
    [37, 1]
  ]);
  assert.deepEqual(factorize(49), [[7, 2]]);
});

test('factorize of 0 and 1 is empty', () => {
  assert.deepEqual(factorize(0), []);
  assert.deepEqual(factorize(1), []);
});

test('factorize multiplies back to the number', () => {
  for (const m of [19999999, 20000000, 2 ** 31 - 1, 2 ** 40 + 1, 999983 * 1000003]) {
    const product = factorize(m).reduce((acc, [p, e]) => acc * p ** e, 1);
    assert.equal(product, m);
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

// The rule countDistinctPoints must follow: the number of distinct toFixed(6) strings.
function countByStrings(reals, imags) {
  const seen = new Set();
  for (let k = 0; k < reals.length; k++) {
    seen.add(`${reals[k].toFixed(6)},${imags[k].toFixed(6)}`);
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

const scratch = new Float64Array(1);
const scratchBits = new BigInt64Array(scratch.buffer);

// The next double above (step 1) or below (step -1) x, for finite x > 0.
function nextDouble(x, step) {
  scratch[0] = x;
  scratchBits[0] += BigInt(step);
  return scratch[0];
}

// Numbers at, and a few ulps either side of, 6-decimal ties (d.dddddd5),
// integers and 0, with both signs: where rounding |x| * 10^6 in floating
// point could disagree with toFixed.
function boundaryValues() {
  const centers = [
    1e-7,
    4e-7,
    5e-7,
    6e-7,
    1e-300,
    Number.MIN_VALUE,
    1,
    0.5,
    1.0000005,
    2.5e-6,
    1.2345675
  ];
  const rand = random(7);
  for (let i = 0; i < 400; i++) {
    const scale = 10 ** Math.floor(rand() * 8); // 1 to 10^7, the plot's largest coordinates
    centers.push((Math.floor(rand() * scale * 1e6) + 0.5) / 1e6, Math.floor(rand() * scale) + 1);
  }
  const values = [0, -0];
  for (const c of centers) {
    let up = c,
      down = c;
    values.push(c, -c);
    for (let j = 0; j < 3; j++) {
      up = nextDouble(up, 1);
      if (down > Number.MIN_VALUE) down = nextDouble(down, -1);
      values.push(up, -up, down, -down);
    }
  }
  return values;
}

test('fixedKey is equal for two numbers exactly when their toFixed(6) strings are', () => {
  const keyOf = new Map(); // toFixed string -> key
  const stringOf = new Map(); // key -> toFixed string
  for (const x of boundaryValues()) {
    const s = x.toFixed(6),
      key = fixedKey(x);
    assert.ok(Number.isSafeInteger(key), `key of ${x}`);
    if (!keyOf.has(s)) keyOf.set(s, key);
    assert.equal(key, keyOf.get(s), `${x} gives ${s}`);
    if (!stringOf.has(key)) stringOf.set(key, s);
    assert.equal(s, stringOf.get(key), `${x} has key ${key}`);
  }
});

test('fixedKey is the integer toFixed(6) writes, as -m - 1 for negatives', () => {
  for (const x of boundaryValues()) {
    const s = x.toFixed(6);
    const m = Number(s.replace('-', '').replace('.', ''));
    assert.equal(fixedKey(x), s.startsWith('-') ? -m - 1 : m, `${x} gives ${s}`);
  }
});

test('fixedKey: 0 and -0 agree, and small negatives differ from them, as in toFixed', () => {
  assert.equal(fixedKey(0), fixedKey(-0)); // "0.000000"
  assert.equal(fixedKey(0), fixedKey(4e-7)); // "0.000000"
  assert.equal(fixedKey(-1e-9), fixedKey(-4e-7)); // "-0.000000"
  assert.notEqual(fixedKey(-1e-9), fixedKey(0));
  assert.notEqual(fixedKey(-6e-7), fixedKey(6e-7)); // "-0.000001", "0.000001"
});

test('countDistinctPoints counts points equal to 6 decimals once', () => {
  const reals = Float64Array.of(1, 1 + 1e-9, 1, 0, -0.5);
  const imags = Float64Array.of(0, 0, 1e-3, 0, 0);
  assert.equal(countDistinctPoints(reals, imags), 4);
  assert.equal(countDistinctPoints(new Float64Array(0), new Float64Array(0)), 0);
  assert.equal(countDistinctPoints(Float64Array.of(0, -0, -1e-9), Float64Array.of(-0, 0, 0)), 2);
});

test('countDistinctPoints equals the number of distinct toFixed(6) strings', () => {
  const rand = random(42);
  const cases = [];
  const points = (n, point) => {
    const reals = new Float64Array(n),
      imags = new Float64Array(n);
    for (let k = 0; k < n; k++) [reals[k], imags[k]] = point();
    cases.push([reals, imags]);
  };
  // Random points in boxes of several sizes.
  for (const scale of [1e-6, 1e-3, 1, 100, 1e7]) {
    points(3000, () => [(rand() * 2 - 1) * scale, (rand() * 2 - 1) * scale]);
  }
  // Repeats of a few points, some nudged by an ulp or two or by 1e-7.
  const base = Array.from({ length: 50 }, () => [rand() * 4 - 2, rand() * 4 - 2]);
  const nudges = [0, 0, 1e-7, -1e-7, 4e-16, -4e-16];
  points(20000, () => {
    const [re, im] = base[Math.floor(rand() * base.length)];
    return [re + nudges[Math.floor(rand() * nudges.length)], im];
  });
  // Repeats of a few ties as large as the plot's coordinates, an ulp or two either side.
  const ties = Array.from({ length: 20 }, () => (Math.floor(rand() * 1e13) + 0.5) / 1e6);
  points(20000, () => {
    const t = ties[Math.floor(rand() * ties.length)];
    const near = nextDouble(t, Math.floor(rand() * 5) - 2);
    return [rand() < 0.5 ? near : -near, ties[Math.floor(rand() * 3)]];
  });
  // Coordinates at the tie and zero boundaries; enough points to grow the table.
  const boundary = boundaryValues();
  const pick = () => boundary[Math.floor(rand() * boundary.length)];
  points(50000, () => [pick(), pick()]);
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
    assert.equal(countDistinctPoints(reals, imags), countByStrings(reals, imags));
  }
});

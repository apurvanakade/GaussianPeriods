import { MAX_N } from './config.js';
import { gcd } from './math-utils.js';

// The worker's math, kept free of worker and DOM APIs so it can be tested in Node.

// Returns an error message if the worker cannot compute (n, w), or null.
// Guards against callers that skipped validateInput: above MAX_N the buffers get
// too large, and k * r below would exceed Number.MAX_SAFE_INTEGER.
// computeGaussianPeriods needs gcd(n, w) = 1.
export function gaussianPeriodInputError(n, w) {
  if (!Number.isSafeInteger(n) || n < 2 || n > MAX_N || !Number.isSafeInteger(w) || w < 1) {
    return `n must be an integer from 2 to ${MAX_N.toLocaleString()} and omega a positive integer.`;
  }
  // Without this, the powers of w never return to 1 and the loop below never ends.
  const d = gcd(n, w);
  if (d !== 1) {
    return `n and omega must be coprime. gcd(${n}, ${w}) = ${d}.`;
  }
  return null;
}

// For each k in 0..n-1, the Gaussian period sum over r in the subgroup <w> of (Z/nZ)*
// of e^(2 pi i k r / n). Expects input that gaussianPeriodInputError accepts.
// Returns { reals, imags, residues, order }: reals[k] + i imags[k] is the k-th sum,
// residues lists 1, w, w^2, ... mod n, and order is their count.
export function computeGaussianPeriods(n, w) {
  w %= n;
  const residuesBuf = new Int32Array(n);
  let res = 1;
  let order = 0;
  do {
    residuesBuf[order++] = res;
    res = (res * w) % n;
  } while (res !== 1);

  const residues = residuesBuf.slice(0, order);

  const cosA = new Float64Array(n);
  const sinA = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n;
    cosA[i] = Math.cos(angle);
    sinA[i] = Math.sin(angle);
  }

  const reals = new Float64Array(n);
  const imags = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    let real = 0,
      imag = 0;
    for (const r of residues) {
      const idx = (k * r) % n;
      real += cosA[idx];
      imag += sinA[idx];
    }
    reals[k] = real;
    imags[k] = imag;
  }

  return { reals, imags, residues, order: residues.length };
}

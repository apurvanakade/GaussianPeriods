// Metadata of the plot on screen (state.plot.current): n, omega, colors, the
// order of omega, and the prime factorizations, gcd and inverse of omega
// shown in the status panel, and the status panel's text. Pure functions;
// plotting.js keeps it current. The factorizations come from the worker:
// nothing here factors on the main thread.

import { gcd, modInverse } from './math-utils.js';

// A whole number m >= 0 as a product of prime powers, e.g. "2^3 · 5", from
// factors, its factorize pairs [prime, exponent]; a prime is marked
// "(prime)", and 0 and 1 are written as they are.
export function formatFactorization(m, factors) {
  if (m < 2) return String(m);
  if (factors.length === 1 && factors[0][1] === 1) return `${m} (prime)`;
  return factors.map(([p, e]) => (e === 1 ? `${p}` : `${p}^${e}`)).join(' · ');
}

// Metadata of a plot for the status panel, downloads and recoloring (not the
// points). order is ord_n(w), distinctCount the number of distinct points
// (countDistinctPoints) and factors the factorize pairs of n, w and w - 1
// ({ n, omega, omegaMinusOne }), from the worker.
export function buildPlotInfo({ n, w, c, order, distinctCount, factors }) {
  return {
    n,
    w,
    c,
    order,
    distinctCount,
    factorsN: formatFactorization(n, factors.n),
    factorsOmega: formatFactorization(w, factors.omega),
    factorsOmegaMinusOne: formatFactorization(w - 1, factors.omegaMinusOne),
    gcdOmegaMinusOne: gcd(w - 1, n),
    omegaInverse: modInverse(w, n)
  };
}

// The status panel's text for plot metadata from buildPlotInfo. gcd(N, omega)
// is not listed: a plot needs it to be 1 (validation.js). Nothing listed
// depends on the color count.
export function buildStatusText(info) {
  return [
    `N = ${info.factorsN}`,
    `omega = ${info.factorsOmega}`,
    `omega - 1 = ${info.factorsOmegaMinusOne}`,
    `ord_N(omega): ${info.order}`,
    `distinct visible: ${info.distinctCount} / ${info.n}`,
    `gcd(N, omega - 1): ${info.gcdOmegaMinusOne}`,
    `omega inverse mod N: ${info.omegaInverse}`
  ].join('\n');
}

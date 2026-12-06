// Metadata of the plot on screen (state.plot.current): n, omega, colors, the
// order of omega, and the prime factorizations, gcds and inverse of omega
// shown in the status panel, and the status panel's text. Pure functions;
// plotting.js keeps it current.

import { gcd, modInverse, factorize } from './math-utils.js';

// A whole number m >= 0 as a product of prime powers, e.g. "2^3 · 5"; a prime
// is marked "(prime)", and 0 and 1 are written as they are.
export function formatFactorization(m) {
  if (m < 2) return String(m);
  const factors = factorize(m);
  if (factors.length === 1 && factors[0][1] === 1) return `${m} (prime)`;
  return factors.map(([p, e]) => (e === 1 ? `${p}` : `${p}^${e}`)).join(' · ');
}

// Metadata of a plot for the status panel, downloads and recoloring (not the
// points). order is ord_n(w) and distinctCount the number of distinct points
// (countDistinctPoints), from the worker.
export function buildPlotInfo({ n, w, c, order, distinctCount }) {
  return {
    n,
    w,
    c,
    order,
    distinctCount,
    factorsN: formatFactorization(n),
    factorsOmega: formatFactorization(w),
    factorsOmegaMinusOne: formatFactorization(w - 1),
    gcdOmegaMinusOne: gcd(w - 1, n),
    gcdColorsN: gcd(c, n),
    gcdColorsOrder: gcd(c, order),
    omegaInverse: modInverse(w, n)
  };
}

// Update plot metadata from buildPlotInfo for a new color count c.
export function setPlotInfoColorCount(info, c) {
  info.c = c;
  info.gcdColorsN = gcd(c, info.n);
  info.gcdColorsOrder = gcd(c, info.order);
}

// The status panel's text for plot metadata from buildPlotInfo. gcd(N, omega)
// is not listed: a plot needs it to be 1 (validation.js).
export function buildStatusText(info) {
  return [
    `N = ${info.factorsN}`,
    `omega = ${info.factorsOmega}`,
    `omega - 1 = ${info.factorsOmegaMinusOne}`,
    `ord_N(omega): ${info.order}`,
    `distinct visible: ${info.distinctCount} / ${info.n}`,
    `gcd(N, omega - 1): ${info.gcdOmegaMinusOne}`,
    `gcd(colors, N): ${info.gcdColorsN}`,
    `gcd(colors, ord_N(omega)): ${info.gcdColorsOrder}`,
    `omega inverse mod N: ${info.omegaInverse}`
  ].join('\n');
}

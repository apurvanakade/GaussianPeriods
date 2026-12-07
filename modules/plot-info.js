// Metadata of the plot on screen (state.plot.current): n, ω, colors, the
// order of ω, and the prime factorizations, gcd and inverse of ω
// shown in the status panel, and the status panel's text. Pure functions;
// plotting.js keeps it current. The factorizations of N, ω and ω - 1 come from
// the worker; only the color count, a divisor of N, is factored here, since it
// changes without a new computation.

import { factorize, gcd, modInverse } from './math-utils.js';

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

// The status panel's text for plot metadata from buildPlotInfo. gcd(N, ω)
// is not listed: a plot needs it to be 1 (validation.js).
export function buildStatusText(info) {
  return [
    `N = ${info.factorsN}`,
    `ω = ${info.factorsOmega}`,
    `ω - 1 = ${info.factorsOmegaMinusOne}`,
    `colors = ${formatFactorization(info.c, factorize(info.c))}`,
    `ord_N(ω): ${info.order}`,
    `visible/total = ${info.distinctCount}/${info.n}`,
    `gcd(N, ω - 1): ${info.gcdOmegaMinusOne}`,
    `ω⁻¹ mod N: ${info.omegaInverse}`
  ].join('\n');
}

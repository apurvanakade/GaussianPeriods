// Metadata of the plot on screen (state.plot.current): n, ω, colors, the
// order of ω, and the prime factorizations and inverse of ω
// shown in the summary, and the summary's rows. Pure functions;
// plotting.js keeps it current. The factorizations of N, ω and ω - 1 come from
// the worker; only the color count, a divisor of N, is factored here, since it
// changes without a new computation.

import { factorize, modInverse } from '../compute/number-theory.js';

// A whole number m >= 0 as a product of prime powers, e.g. "2^3 · 5", from
// factors, its factorize pairs [prime, exponent]; a prime is marked
// "(prime)", and 0 and 1 are written as they are.
export function formatFactorization(m, factors) {
  if (m < 2) return String(m);
  if (factors.length === 1 && factors[0][1] === 1) return `${m} (prime)`;
  return factors.map(([p, e]) => (e === 1 ? `${p}` : `${p}^${e}`)).join(' · ');
}

// Metadata of a plot for the summary, downloads and recoloring (not the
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
    omegaInverse: modInverse(w, n)
  };
}

// The summary's rows for plot metadata from buildPlotInfo: { label, value },
// and a title that spells out a short label. gcd(N, ω) is not listed: a plot
// needs it to be 1 (validation.js).
export function buildSummaryRows(info) {
  return [
    { label: 'N', value: info.factorsN },
    { label: 'ω', value: info.factorsOmega },
    { label: 'ω − 1', value: info.factorsOmegaMinusOne },
    { label: 'colors', value: formatFactorization(info.c, factorize(info.c)) },
    { label: 'ord(ω)', title: 'The order of ω modulo N', value: String(info.order) },
    { label: 'ω⁻¹', title: 'The inverse of ω modulo N', value: String(info.omegaInverse) },
    {
      label: 'points',
      title: 'Distinct points, of the N plotted',
      value: `${info.distinctCount} distinct of ${info.n}`
    }
  ];
}

// Metadata of the plot on screen (state.plot.current): n, omega, colors, the
// order of omega, the gcds and the inverse of omega shown in the status panel,
// and the status panel's text. Pure functions; plotting.js keeps it current.

import { gcd, modInverse, countDistinctPoints } from './math-utils.js';

// Metadata of a plot for the status panel, downloads and recoloring (not the
// points). order is ord_n(w) and reals, imags the points, from the worker;
// computeTime is in ms.
export function buildPlotInfo({ n, w, c, order, reals, imags, computeTime }) {
  return {
    n, w, c,
    order,
    distinctCount: countDistinctPoints(reals, imags),
    gcdOmegaN: gcd(n, w),
    gcdOmegaMinusOne: gcd(w - 1, n),
    gcdColorsN: gcd(c, n),
    gcdColorsOrder: gcd(c, order),
    omegaInverse: modInverse(w, n),
    computeTime
  };
}

// Update plot metadata from buildPlotInfo for a new color count c.
export function setPlotInfoColorCount(info, c) {
  info.c = c;
  info.gcdColorsN = gcd(c, info.n);
  info.gcdColorsOrder = gcd(c, info.order);
}

// The status panel's text for plot metadata from buildPlotInfo.
export function buildStatusText(info) {
  return [
    `time: ${info.computeTime.toFixed(2)} ms`,
    `ord_N(omega): ${info.order}`,
    `distinct visible: ${info.distinctCount} / ${info.n}`,
    `gcd(N, omega): ${info.gcdOmegaN}`,
    `gcd(N, omega - 1): ${info.gcdOmegaMinusOne}`,
    `gcd(colors, N): ${info.gcdColorsN}`,
    `gcd(colors, ord_N(omega)): ${info.gcdColorsOrder}`,
    `omega inverse mod N: ${info.omegaInverse}`
  ].join('\n');
}

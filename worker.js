import { gaussianPeriodInputError, computeGaussianPeriods } from './modules/gaussian-periods.js';
import { countDistinctPoints } from './modules/math-utils.js';

// Posts the points, their residues and order, and the status panel's count of
// distinct points (here, off the main thread). countTime (ms) is the count's
// share of the time to the reply, which the status panel's time leaves out.
self.onmessage = function({ data: { n, w } }) {
  const error = gaussianPeriodInputError(n, w);
  if (error) {
    self.postMessage({ error });
    return;
  }
  const { reals, imags, residues, order } = computeGaussianPeriods(n, w);
  const t0 = performance.now();
  const distinctCount = countDistinctPoints(reals, imags);
  const countTime = performance.now() - t0;
  self.postMessage({ reals, imags, residues, order, distinctCount, countTime },
    [reals.buffer, imags.buffer, residues.buffer]);
};

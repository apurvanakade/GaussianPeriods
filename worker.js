import { gaussianPeriodInputError, computeGaussianPeriods } from './modules/gaussian-periods.js';
import { countDistinctPoints } from './modules/math-utils.js';

// Posts { computed: true } once the points are computed, then the points,
// their residues and order, and the status panel's count of distinct points,
// counted here, off the main thread, before the points are given away.
self.onmessage = function ({ data: { n, w } }) {
  const error = gaussianPeriodInputError(n, w);
  if (error) {
    self.postMessage({ error });
    return;
  }
  const { reals, imags, residues, order } = computeGaussianPeriods(n, w);
  self.postMessage({ computed: true });
  const distinctCount = countDistinctPoints(reals, imags);
  self.postMessage({ reals, imags, residues, order, distinctCount }, [
    reals.buffer,
    imags.buffer,
    residues.buffer
  ]);
};

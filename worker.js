import { gaussianPeriodInputError, computeGaussianPeriods } from './modules/gaussian-periods.js';
import { countDistinctPoints, factorize } from './modules/math-utils.js';

// Posts { computed: true } once the points are computed, then the points,
// their residues and order, and the status panel's count of distinct points
// and prime factorizations of N, omega and omega - 1 (factorize's [prime,
// exponent] pairs), worked out here, off the main thread: trial division of a
// large omega takes most of a second.
self.onmessage = function ({ data: { n, w } }) {
  const error = gaussianPeriodInputError(n, w);
  if (error) {
    self.postMessage({ error });
    return;
  }
  const { reals, imags, residues, order } = computeGaussianPeriods(n, w);
  self.postMessage({ computed: true });
  const distinctCount = countDistinctPoints(reals, imags);
  const factors = { n: factorize(n), omega: factorize(w), omegaMinusOne: factorize(w - 1) };
  self.postMessage({ reals, imags, residues, order, distinctCount, factors }, [
    reals.buffer,
    imags.buffer,
    residues.buffer
  ]);
};

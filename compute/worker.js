// Runs the computation off the page's main thread, in a module worker that
// modules/worker-manager.js starts. The mathematics is in the modules imported
// here; this file only passes messages.

import { gaussianPeriodInputError, computeGaussianPeriods } from './gaussian-periods.js';
import { countDistinctPoints } from './distinct-points.js';
import { factorize } from './number-theory.js';

// For a message { n, w }, posts { error } if the input cannot be computed.
// Otherwise posts { computed: true } once the periods are computed, then
// { orbitOf, reals, imags, order, distinctCount, factors }: the periods
// (computeGaussianPeriods), the number of distinct ones, and the prime
// factorizations of N, ω and ω - 1 (factorize's [prime, exponent] pairs).
// Trial division of a large ω takes most of a second, which is why it is done
// here and not on the page.
self.onmessage = function ({ data: { n, w } }) {
  const error = gaussianPeriodInputError(n, w);
  if (error) {
    self.postMessage({ error });
    return;
  }
  const { orbitOf, reals, imags, order } = computeGaussianPeriods(n, w);
  self.postMessage({ computed: true });
  // One period per orbit: counting them counts the distinct points of the plot.
  const distinctCount = countDistinctPoints(reals, imags);
  const factors = { n: factorize(n), omega: factorize(w), omegaMinusOne: factorize(w - 1) };
  self.postMessage({ orbitOf, reals, imags, order, distinctCount, factors }, [
    orbitOf.buffer,
    reals.buffer,
    imags.buffer
  ]);
};

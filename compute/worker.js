// Runs the computation off the page's main thread.
//
// A browser draws the page and answers clicks on one thread. A computation
// that takes half a second there would freeze the page for half a second. So
// the page (modules/worker-manager.js) starts this file as a web worker, a
// second thread, sends it N and ω, and gets the result back as a message.
//
// There is no mathematics in this file. It calls, in order:
//
//   gaussian-periods.js   the periods, one per orbit
//   distinct-points.js    which of them are equal, and how many are distinct
//   number-theory.js      the prime factorizations for the plot's summary
//
//
// THE MESSAGES
//
// The page sends one message:
//
//   { n, w }
//
// The worker answers with either
//
//   { error }               the input cannot be computed; error is the reason
//
// or with two messages:
//
//   { computed: true }      the periods are computed; the rest is on its way
//   { orbitOf, reals, imags, pointOf, order, distinctCount, factors }
//
// where
//
// - orbitOf, reals, imags, order are what computeGaussianPeriods returns:
//   the period of k is reals[orbitOf[k]] + i imags[orbitOf[k]], and order is
//   the order of ω mod N;
// - distinctCount is the number of distinct periods, and pointOf[o] the
//   number of orbit o's period among them, from 0 to distinctCount - 1: two
//   orbits have the same period exactly when their numbers agree
//   (labelDistinctPoints);
// - factors is { n, omega, omegaMinusOne }: the prime factorizations of N, ω
//   and ω - 1, each a list of [prime, exponent] pairs (factorize).
//
// Why { computed: true } is sent first: the page gives up on a computation
// that takes too long. That limit is meant for computing the periods. The
// factoring that follows has its own, unrelated cost (trial division of a
// large prime ω takes most of a second), so the worker says when the periods
// are done and the page stops its clock there.

import { gaussianPeriodInputError, computeGaussianPeriods } from './gaussian-periods.js';
import { labelDistinctPoints } from './distinct-points.js';
import { factorize } from './number-theory.js';

self.onmessage = function ({ data: { n, w } }) {
  // The page checks its inputs too, but the worker does not rely on that:
  // computeGaussianPeriods would not finish for n and w with a common factor.
  const error = gaussianPeriodInputError(n, w);
  if (error) {
    self.postMessage({ error });
    return;
  }

  const { orbitOf, reals, imags, order } = computeGaussianPeriods(n, w);
  self.postMessage({ computed: true });

  // reals and imags hold one period per orbit, and the points of a plot are
  // exactly these periods, so counting the distinct ones among them counts
  // the distinct points of the plot.
  const { count: distinctCount, pointOf } = labelDistinctPoints(reals, imags);
  const factors = { n: factorize(n), omega: factorize(w), omegaMinusOne: factorize(w - 1) };

  // The second argument lists the arrays' memory to transfer: it is handed
  // over to the page, not copied. orbitOf alone is 4 bytes per k, 80 MB for
  // the largest N. After this call the worker can no longer read the four
  // arrays, and it has nothing left to do with them.
  self.postMessage({ orbitOf, reals, imags, pointOf, order, distinctCount, factors }, [
    orbitOf.buffer,
    reals.buffer,
    imags.buffer,
    pointOf.buffer
  ]);
};

import { gaussianPeriodInputError, computeGaussianPeriods } from './modules/gaussian-periods.js';

self.onmessage = function({ data: { n, w } }) {
  const error = gaussianPeriodInputError(n, w);
  if (error) {
    self.postMessage({ error });
    return;
  }
  const { reals, imags, residues, order } = computeGaussianPeriods(n, w);
  self.postMessage({ reals, imags, residues, order },
    [reals.buffer, imags.buffer, residues.buffer]);
};

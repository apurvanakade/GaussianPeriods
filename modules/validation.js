// Checks the visualizer's inputs before anything is computed: n, omega and
// colors for a new plot, and a new color count for the plot on screen. Each
// check writes the reason for a rejection to the status element it is given.

import { MAX_N } from './config.js';
import { gcd } from './math-utils.js';

// Validate n, w, c parameters before computing
// Rules: w and n coprime (required for primitive root), colors divides n (residue-class coloring)
export function validateInput(n, w, c, statusText) {
  if (!Number.isInteger(n) || !Number.isInteger(w) || !Number.isInteger(c)) {
    statusText.textContent = 'n, w, and colors must be integers.';
    return false;
  }

  if (n < 2 || w < 1 || c < 1) {
    statusText.textContent = 'Use n >= 2, w >= 1, and colors >= 1.';
    return false;
  }

  if (n > MAX_N) {
    statusText.textContent =
      `n can be at most ${MAX_N.toLocaleString()}; larger plots need more memory than a browser tab has.`;
    return false;
  }

  if (!Number.isSafeInteger(w)) {
    statusText.textContent = `w is too large to handle exactly; reduce it mod n first.`;
    return false;
  }

  if (gcd(n, w) !== 1) {
    statusText.textContent =
      `n and w must be coprime. gcd(${n}, ${w}) = ${gcd(n, w)}.`;
    return false;
  }

  if (n % c !== 0) {
    statusText.textContent =
      `To match the paper's residue-class coloring, colors must divide n. ` +
      `${c} does not divide ${n}.`;
    return false;
  }

  if (c === n) {
    statusText.textContent =
      `Use a proper divisor of n for the paper's coloring rule; colors must be less than n.`;
    return false;
  }

  return true;
}

// Validate recoloring with new color count on existing plot
export function validateRecolorInput(newC, n, statusText) {
  if (!Number.isInteger(newC) || newC < 1) {
    statusText.textContent = 'The color modulus must be a positive integer.';
    return false;
  }

  if (n % newC !== 0) {
    statusText.textContent =
      `For the paper's coloring, the color modulus must divide n. ` +
      `${newC} does not divide ${n}.`;
    return false;
  }

  if (newC >= n) {
    statusText.textContent =
      `The color modulus must be a proper divisor of ${n}.`;
    return false;
  }

  return true;
}

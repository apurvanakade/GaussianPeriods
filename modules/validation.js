// Checks the visualizer's inputs before anything is computed: n, ω and
// colors for a new plot, and a new color count for the plot on screen. Each
// check writes the reason for a rejection to the status element it is given.

import { MAX_N } from '../compute/gaussian-periods.js';
import { gcd } from '../compute/number-theory.js';

// Validate n, w, c parameters before computing
// Rules: w and n coprime, colors a proper divisor of n (point k has color k mod colors)
export function validateInput(n, w, c, statusText) {
  if (!Number.isInteger(n) || !Number.isInteger(w) || !Number.isInteger(c)) {
    statusText.textContent = 'N, ω and colors must be integers.';
    return false;
  }

  if (n < 2 || w < 1 || c < 1) {
    statusText.textContent = 'Use N >= 2, ω >= 1 and colors >= 1.';
    return false;
  }

  if (n > MAX_N) {
    statusText.textContent = `N can be at most ${MAX_N.toLocaleString()}; larger plots need more memory than a browser tab has.`;
    return false;
  }

  if (!Number.isSafeInteger(w)) {
    statusText.textContent = 'ω is too large to handle exactly; reduce it mod N first.';
    return false;
  }

  if (gcd(n, w) !== 1) {
    statusText.textContent = `N and ω must be coprime. gcd(${n}, ${w}) = ${gcd(n, w)}.`;
    return false;
  }

  if (n % c !== 0) {
    statusText.textContent = `colors must divide N. ${c} does not divide ${n}.`;
    return false;
  }

  if (c === n) {
    statusText.textContent = 'colors must be less than N.';
    return false;
  }

  return true;
}

// Validate recoloring with new color count on existing plot
export function validateRecolorInput(newC, n, statusText) {
  if (!Number.isInteger(newC) || newC < 1) {
    statusText.textContent = 'colors must be a positive integer.';
    return false;
  }

  if (n % newC !== 0) {
    statusText.textContent = `colors must divide N. ${newC} does not divide ${n}.`;
    return false;
  }

  if (newC >= n) {
    statusText.textContent = 'colors must be less than N.';
    return false;
  }

  return true;
}

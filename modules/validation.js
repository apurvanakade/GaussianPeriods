// Checks the visualizer's inputs before anything is computed: n, ω and
// colors for a new plot, and a new color count for the plot on screen. The
// validate functions write the reason for a rejection to the status element
// they are given; inputError returns it (the embedded plots use that).

import { MAX_N } from '../compute/gaussian-periods.js';
import { gcd } from '../compute/number-theory.js';

// Why n, w, c can't be plotted, or null if they can.
// Rules: w and n coprime, colors a proper divisor of n (point k has color k mod colors)
export function inputError(n, w, c) {
  if (!Number.isInteger(n) || !Number.isInteger(w) || !Number.isInteger(c)) {
    return 'N, ω and colors must be integers.';
  }

  if (n < 2 || w < 1 || c < 1) {
    return 'Use N >= 2, ω >= 1 and colors >= 1.';
  }

  if (n > MAX_N) {
    return `N can be at most ${MAX_N.toLocaleString()}; larger plots need more memory than a browser tab has.`;
  }

  if (!Number.isSafeInteger(w)) {
    return 'ω is too large to handle exactly; reduce it mod N first.';
  }

  if (gcd(n, w) !== 1) {
    return `N and ω must be coprime. gcd(${n}, ${w}) = ${gcd(n, w)}.`;
  }

  if (n % c !== 0) {
    return `colors must divide N. ${c} does not divide ${n}.`;
  }

  if (c === n) {
    return 'colors must be less than N.';
  }

  return null;
}

// Validate n, w, c parameters before computing: whether they can be plotted,
// with the reason written to statusText if not.
export function validateInput(n, w, c, statusText) {
  const error = inputError(n, w, c);
  if (error) statusText.textContent = error;
  return error === null;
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

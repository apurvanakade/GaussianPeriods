// How many points of a plot are shown at each moment of an animation that
// draws them in order of k: the visualizer's (animation.js) and the home
// page's live tile (home/live-plot.js). Pure functions.

import { ANIMATION_DURATION_MS } from './config.js';

// Milliseconds a run takes to draw a whole plot at the given speed.
export function runDuration(speed, baseMs = ANIMATION_DURATION_MS) {
  return baseMs / speed;
}

// Number of the n points shown elapsed ms into a run that takes duration ms:
// the first point shows at once, the last when the run's last n-th begins.
export function animationKAt(elapsed, n, duration) {
  return Math.min(n, Math.floor((elapsed * n) / duration) + 1);
}

// Milliseconds into a run of n points over duration ms at which it shows k
// points (k >= 1), so a run can carry on from k after a seek or a speed
// change. It is the middle of the time k points are shown, so that float
// rounding can't make animationKAt answer k - 1.
export function elapsedForK(k, n, duration) {
  return ((k - 0.5) * duration) / n;
}

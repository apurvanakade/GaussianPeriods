// Where the plot's points go on the canvas and which of them are drawn, for
// canvas-renderer.js and hover-index.js alike. Pure functions of the state.
//
// Point k is reals[o] + i imags[o] for o = orbitOf[k] (state.js): reals and
// imags hold one point per orbit.
//
// A point (real, imag) sits at world position
//   wx = centerX + real * scale,  wy = centerY - imag * scale
// and the viewport's zoom and pan then put it at canvas pixel
//   sx = wx * zoomFactor + panX,  sy = wy * zoomFactor + panY.

// Largest |reals[o] + i imags[o]| of each plot, by its reals array. A plot's
// arrays are never changed in place (state.js replaces them), so the value
// holds for as long as the array lives.
const maxAbsCache = new WeakMap();

// The largest |reals[o] + i imags[o]|, or 1 if every point is 0 (or there are
// none). Computed once per plot.
export function plotMaxAbs(reals, imags) {
  const cached = maxAbsCache.get(reals);
  if (cached && cached.imags === imags) return cached.maxAbs;

  let maxAbs = 0;
  for (let o = 0; o < reals.length; o++) {
    const a = Math.hypot(reals[o], imags[o]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs === 0) maxAbs = 1;

  maxAbsCache.set(reals, { imags, maxAbs });
  return maxAbs;
}

// centerX, centerY and scale for the points reals[o] + i imags[o] on a canvas
// of the viewport's size: the point farthest from 0 lands at the viewport's
// plotRadius (a share of the canvas's smaller side) from its center.
export function plotTransform(reals, imags, viewport) {
  const width = viewport.canvasW;
  const height = viewport.canvasH;

  return {
    centerX: width / 2,
    centerY: height / 2,
    scale: (viewport.plotRadius * Math.min(width, height)) / plotMaxAbs(reals, imags)
  };
}

// How many points are drawn, in order of k: all of them, or the first
// animation.k (k = 0 .. animation.k - 1) while the animation is playing or
// paused. Of those, only the selected color classes are shown (isColorShown).
export function drawnCount(state) {
  const { plot, animation } = state;
  return animation.k > 0 ? animation.k : plot.orbitOf.length;
}

// Whether points of color class col are shown: every class when none is selected.
export function isColorShown(selectedColors, col) {
  return selectedColors.size === 0 || selectedColors.has(col);
}

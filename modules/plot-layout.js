// Where the plot's points go on the canvas and which of them are drawn, for
// canvas-renderer.js and hover-index.js alike. Pure functions of the state.
//
// A point (real, imag) sits at world position
//   wx = centerX + real * scale,  wy = centerY - imag * scale
// and the viewport's zoom and pan then put it at canvas pixel
//   sx = wx * zoomFactor + panX,  sy = wy * zoomFactor + panY.

// centerX, centerY and scale for the points reals[k] + i imags[k] on a canvas
// of the viewport's size: the point farthest from 0 lands at 0.42 of the
// canvas's smaller side from its center.
export function plotTransform(reals, imags, viewport) {
  const width = viewport.canvasW;
  const height = viewport.canvasH;

  let maxAbs = 0;
  for (let k = 0; k < reals.length; k++) {
    const a = Math.hypot(reals[k], imags[k]);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs === 0) maxAbs = 1;

  return {
    centerX: width / 2,
    centerY: height / 2,
    scale: 0.42 * Math.min(width, height) / maxAbs
  };
}

// The drawing order and how many points of it are drawn: all of them, or the
// first animation.k while the animation is playing or paused. The i-th point
// drawn is k = order[i], or k = i when order is null ('number' mode). Of those,
// only the selected color classes are shown (isColorShown).
export function drawnPoints(state) {
  const { plot, animation } = state;
  const order = plot.drawOrder;
  const count = animation.k > 0 ? animation.k : plot.reals.length;
  return { order, count };
}

// Whether points of color class col are shown: every class when none is selected.
export function isColorShown(selectedColors, col) {
  return selectedColors.size === 0 || selectedColors.has(col);
}

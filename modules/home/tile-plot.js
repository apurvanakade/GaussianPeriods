// How a plot is drawn alone in a square, with no axes or grid: in a mosaic
// tile's image (scripts/render-thumbnails.mjs) and in the live tile
// (live-plot.js). Pure functions.

// How far the plot's farthest point sits from the center of its square, as a
// fraction of the square's side.
export const PLOT_RADIUS_FRACTION = 0.46;

// A plot with few distinct points gets larger ones (up to MAX_POINT_SIZE
// pixels a side), so that its points together cover about this much of the
// square if none overlap. One-pixel points would leave it nearly black.
export const MIN_COVERAGE = 0.025;
export const MAX_POINT_SIZE = 3;

// The side of each point's square, in pixels, for a plot of distinctCount
// distinct points drawn in a square of side pixels.
export function pointSize(distinctCount, side) {
  if (distinctCount <= 0) return 1;
  const size = Math.sqrt((MIN_COVERAGE * side * side) / distinctCount);
  return Math.max(1, Math.min(MAX_POINT_SIZE, Math.round(size)));
}

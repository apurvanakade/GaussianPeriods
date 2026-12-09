// How a plot is drawn alone in a square, with no axes or grid: in a mosaic
// tile's image (scripts/render-thumbnails.mjs) and in the previews of the
// visualizer's color strip (color-filter.js), which paint it with
// pixel-painter.js, laid out by tileLayout. An embedded plot (embed/embed.js)
// takes its size in its box and its points' size from here too, so it looks
// as the tiles do. Pure functions.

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

// pixel-painter.js's layout for a plot drawn alone in an image of width by
// height pixels: centered, its farthest point (maxAbs from 0, plot-layout.js's
// plotMaxAbs) at PLOT_RADIUS_FRACTION of the smaller side, its points sized
// for distinctCount distinct ones. ratio is the image's pixels per CSS pixel
// (or per pixel of the finished image, for one that is scaled down): the
// points are sized in those, so they look the same at any ratio.
export function tileLayout(width, height, ratio, maxAbs, distinctCount) {
  const side = Math.min(width, height);
  return {
    originX: width / 2,
    originY: height / 2,
    scale: (PLOT_RADIUS_FRACTION * side) / maxAbs,
    size: Math.max(1, Math.round(pointSize(distinctCount, side / ratio) * ratio))
  };
}

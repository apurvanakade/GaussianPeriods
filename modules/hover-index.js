// Finds the drawn point under the pointer, for the tooltip.
//
// Every point of the plot goes into a grid of square cells in plot
// coordinates (real, imag), built on the first lookup after the points or
// their drawing order change (a new plot, a recolor in color-class mode, a mode
// switch). Pan, zoom, canvas size, selection, animation and a recolor in number
// mode (colors are read at lookup) leave it as it is: a lookup turns the
// pointer and the hover radius into plot coordinates, reads the cells they
// cover, and keeps only the points drawn now (plot-layout.js).
//
// The grid is two typed arrays, sorted by cell with a counting sort: ranks
// holds each point's position in the drawing order (k = drawOrder[rank], or
// k = rank in 'number' mode), cell by cell and by increasing rank within a
// cell; the points of cell c are ranks[start[c]] .. ranks[start[c + 1] - 1].

import { getColorClass } from './color-utils.js';
import { plotTransform, drawnPoints, isColorShown } from './plot-layout.js';
import { BIG_PLOT_POINTS, HOVER_RADIUS, BIG_PLOT_HOVER_RADIUS } from './config.js';

// About this many points per cell, if they were spread evenly over the
// points' bounding box.
const POINTS_PER_CELL = 4;

// The grid and the arrays it was built from; private to this module.
let cache = { reals: null, imags: null, drawOrder: null, grid: null };

// The grid of points reals[k] + i imags[k], in the drawing order drawOrder
// (null: by k): { minRe, minIm, inv, cols, rows, start, ranks }, where the
// point (re, im) is in column floor((re - minRe) * inv), row
// floor((im - minIm) * inv).
export function buildHoverGrid(reals, imags, drawOrder) {
  const n = reals.length;
  let minRe = Infinity,
    maxRe = -Infinity,
    minIm = Infinity,
    maxIm = -Infinity;
  for (let k = 0; k < n; k++) {
    const re = reals[k],
      im = imags[k];
    if (re < minRe) minRe = re;
    if (re > maxRe) maxRe = re;
    if (im < minIm) minIm = im;
    if (im > maxIm) maxIm = im;
  }
  if (n === 0) minRe = maxRe = minIm = maxIm = 0;

  const span = Math.max(maxRe - minRe, maxIm - minIm);
  const side = Math.max(1, Math.ceil(Math.sqrt(n / POINTS_PER_CELL)));
  const inv = span > 0 ? side / span : 1;
  const cols = Math.floor((maxRe - minRe) * inv) + 1;
  const rows = Math.floor((maxIm - minIm) * inv) + 1;
  const cellOf = (k) =>
    Math.floor((imags[k] - minIm) * inv) * cols + Math.floor((reals[k] - minRe) * inv);

  // Count the points of each cell into start[c + 1], then sum: start[c] is
  // where cell c begins in ranks.
  const start = new Uint32Array(cols * rows + 1);
  for (let k = 0; k < n; k++) start[cellOf(k) + 1]++;
  for (let c = 1; c < start.length; c++) start[c] += start[c - 1];

  const next = start.slice(0, -1);
  const ranks = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    const k = drawOrder ? drawOrder[i] : i;
    ranks[next[cellOf(k)]++] = i;
  }

  return { minRe, minIm, inv, cols, rows, start, ranks };
}

// The grid of the plot on screen, built if its points or drawing order
// changed since the last call.
export function hoverGrid(plot) {
  const { reals, imags, drawOrder } = plot;
  if (cache.reals !== reals || cache.imags !== imags || cache.drawOrder !== drawOrder) {
    cache = { reals, imags, drawOrder, grid: buildHoverGrid(reals, imags, drawOrder) };
  }
  return cache.grid;
}

// The shown point nearest to (mouseX, mouseY) in canvas pixels, as
// { sx, sy, k, color, real, imag } with (sx, sy) its canvas pixel, or null if
// none is within the hover radius (smaller for dense plots, so neighbors don't
// crowd each other out). Of points equally near, the one drawn first.
export function findHoverPoint(state, mouseX, mouseY) {
  const { plot, selection, viewport } = state;
  const { reals, imags, colorCount } = plot;
  const n = reals.length;
  if (n === 0) return null;

  const grid = hoverGrid(plot);
  const { centerX, centerY, scale } = plotTransform(reals, imags, viewport);
  const { order, count } = drawnPoints(state);
  const { zoomFactor, panX, panY } = viewport;
  const radius = n > BIG_PLOT_POINTS ? BIG_PLOT_HOVER_RADIUS : HOVER_RADIUS;

  // The pointer and the radius in plot coordinates; one more cell on each
  // side keeps rounding from leaving out a point at the radius's edge.
  const re = ((mouseX - panX) / zoomFactor - centerX) / scale;
  const im = (centerY - (mouseY - panY) / zoomFactor) / scale;
  const r = radius / (scale * zoomFactor);
  const { minRe, minIm, inv, cols, rows, start, ranks } = grid;
  const col0 = Math.max(0, Math.floor((re - r - minRe) * inv) - 1);
  const col1 = Math.min(cols - 1, Math.floor((re + r - minRe) * inv) + 1);
  const row0 = Math.max(0, Math.floor((im - r - minIm) * inv) - 1);
  const row1 = Math.min(rows - 1, Math.floor((im + r - minIm) * inv) + 1);

  const allShown = selection.colors.size === 0; // as isColorShown, without the color
  let bestK = -1,
    bestSx = NaN,
    bestSy = NaN,
    bestDist = Infinity,
    bestRank = Infinity;
  let bestD2Bound = Infinity;

  for (let row = row0; row <= row1; row++) {
    for (let col = col0; col <= col1; col++) {
      const cell = row * cols + col;
      for (let j = start[cell]; j < start[cell + 1]; j++) {
        const i = ranks[j];
        if (i >= count) break; // not drawn yet, nor the rest of the cell
        const k = order ? order[i] : i;
        if (!allShown && !isColorShown(selection.colors, getColorClass(k, colorCount))) continue;

        const sx = (centerX + reals[k] * scale) * zoomFactor + panX;
        const sy = (centerY - imags[k] * scale) * zoomFactor + panY;
        // A point at the best one's place (plots often repeat a point many
        // times) is as near: it wins only if drawn first.
        if (sx === bestSx && sy === bestSy) {
          if (i < bestRank) {
            bestRank = i;
            bestK = k;
          }
          continue;
        }
        // Farther than the radius along one axis is farther than the radius.
        const dx = mouseX - sx,
          dy = mouseY - sy;
        if (dx > radius || dx < -radius || dy > radius || dy < -radius) continue;
        // A squared distance this much above the best one's is farther
        // whatever the rounding, so Math.hypot (slower) can't tie or beat it.
        const d2 = dx * dx + dy * dy;
        if (d2 > bestD2Bound) continue;
        const d = Math.hypot(dx, dy);
        if (d < bestDist || (d === bestDist && i < bestRank)) {
          bestD2Bound = d2 * (1 + 1e-9);
          bestDist = d;
          bestRank = i;
          bestK = k;
          bestSx = sx;
          bestSy = sy;
        }
      }
    }
  }

  if (bestDist > radius) return null;
  return {
    sx: bestSx,
    sy: bestSy,
    k: bestK,
    color: getColorClass(bestK, colorCount),
    real: reals[bestK],
    imag: imags[bestK]
  };
}

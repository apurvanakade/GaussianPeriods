// Finds the drawn point under the pointer, for the tooltip.
//
// Point k is reals[o] + i imags[o] for o = orbitOf[k] (state.js). Every
// point of the plot goes into a grid of square cells in plot
// coordinates (real, imag), built on the first lookup after the points change
// (a new plot). Pan, zoom, canvas size, selection, animation and a recolor
// (colors are read at lookup) leave it as it is: a lookup turns the pointer
// and the hover radius into plot coordinates, reads the cells they cover, and
// keeps only the points drawn now (plot-layout.js).
//
// The grid is two typed arrays, sorted by cell with a counting sort: ks holds
// the points' indices k, cell by cell and by increasing k within a cell (the
// order they are drawn in); the points of cell c are
// ks[start[c]] .. ks[start[c + 1] - 1].

import { getColorClass } from './color-utils.js';
import { plotTransform, drawnCount, isColorShown } from './plot-layout.js';
import { BIG_PLOT_POINTS, HOVER_RADIUS, BIG_PLOT_HOVER_RADIUS } from './config.js';

// About this many points per cell, if they were spread evenly over the
// points' bounding box.
const POINTS_PER_CELL = 4;

// The grid and the arrays it was built from; private to this module.
let cache = { orbitOf: null, reals: null, imags: null, grid: null };

// The grid of the points k = 0 .. orbitOf.length - 1:
// { minRe, minIm, inv, cols, rows, start, ks }, where the point (re, im) is in
// column floor((re - minRe) * inv), row floor((im - minIm) * inv).
export function buildHoverGrid(orbitOf, reals, imags) {
  const n = orbitOf.length;
  const orbitCount = reals.length;
  let minRe = Infinity,
    maxRe = -Infinity,
    minIm = Infinity,
    maxIm = -Infinity;
  for (let o = 0; o < orbitCount; o++) {
    const re = reals[o],
      im = imags[o];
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
  // The cell of each orbit's point, then of each k.
  const orbitCell = new Uint32Array(orbitCount);
  for (let o = 0; o < orbitCount; o++) {
    orbitCell[o] =
      Math.floor((imags[o] - minIm) * inv) * cols + Math.floor((reals[o] - minRe) * inv);
  }
  const cellOf = (k) => orbitCell[orbitOf[k]];

  // Count the points of each cell into start[c + 1], then sum: start[c] is
  // where cell c begins in ks.
  const start = new Uint32Array(cols * rows + 1);
  for (let k = 0; k < n; k++) start[cellOf(k) + 1]++;
  for (let c = 1; c < start.length; c++) start[c] += start[c - 1];

  const next = start.slice(0, -1);
  const ks = new Uint32Array(n);
  for (let k = 0; k < n; k++) ks[next[cellOf(k)]++] = k;

  return { minRe, minIm, inv, cols, rows, start, ks };
}

// The grid of the plot on screen, built if its points changed since the last
// call.
export function hoverGrid(plot) {
  const { orbitOf, reals, imags } = plot;
  if (cache.orbitOf !== orbitOf || cache.reals !== reals || cache.imags !== imags) {
    cache = { orbitOf, reals, imags, grid: buildHoverGrid(orbitOf, reals, imags) };
  }
  return cache.grid;
}

// The shown point nearest to (mouseX, mouseY) in canvas pixels, as
// { sx, sy, k, color, real, imag } with (sx, sy) its canvas pixel, or null if
// none is within the hover radius (smaller for dense plots, so neighbors don't
// crowd each other out). Of points equally near, the one drawn first (the
// lowest k).
export function findHoverPoint(state, mouseX, mouseY) {
  const { plot, selection, viewport } = state;
  const { orbitOf, reals, imags, colorCount } = plot;
  const n = orbitOf.length;
  if (n === 0) return null;

  const grid = hoverGrid(plot);
  const { centerX, centerY, scale } = plotTransform(reals, imags, viewport);
  const count = drawnCount(state);
  const { zoomFactor, panX, panY } = viewport;
  const radius = n > BIG_PLOT_POINTS ? BIG_PLOT_HOVER_RADIUS : HOVER_RADIUS;

  // The pointer and the radius in plot coordinates; one more cell on each
  // side keeps rounding from leaving out a point at the radius's edge.
  const re = ((mouseX - panX) / zoomFactor - centerX) / scale;
  const im = (centerY - (mouseY - panY) / zoomFactor) / scale;
  const r = radius / (scale * zoomFactor);
  const { minRe, minIm, inv, cols, rows, start, ks } = grid;
  const col0 = Math.max(0, Math.floor((re - r - minRe) * inv) - 1);
  const col1 = Math.min(cols - 1, Math.floor((re + r - minRe) * inv) + 1);
  const row0 = Math.max(0, Math.floor((im - r - minIm) * inv) - 1);
  const row1 = Math.min(rows - 1, Math.floor((im + r - minIm) * inv) + 1);

  const allShown = selection.colors.size === 0; // as isColorShown, without the color
  let bestK = -1,
    bestSx = NaN,
    bestSy = NaN,
    bestDist = Infinity;
  let bestD2Bound = Infinity;

  for (let row = row0; row <= row1; row++) {
    for (let col = col0; col <= col1; col++) {
      const cell = row * cols + col;
      for (let j = start[cell]; j < start[cell + 1]; j++) {
        const k = ks[j];
        if (k >= count) break; // not drawn yet, nor the rest of the cell
        if (!allShown && !isColorShown(selection.colors, getColorClass(k, colorCount))) continue;

        const orbit = orbitOf[k];
        const sx = (centerX + reals[orbit] * scale) * zoomFactor + panX;
        const sy = (centerY - imags[orbit] * scale) * zoomFactor + panY;
        // A point at the best one's place (plots often repeat a point many
        // times) is as near: it wins only if drawn first.
        if (sx === bestSx && sy === bestSy) {
          if (k < bestK) bestK = k;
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
        if (d < bestDist || (d === bestDist && k < bestK)) {
          bestD2Bound = d2 * (1 + 1e-9);
          bestDist = d;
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
    real: reals[orbitOf[bestK]],
    imag: imags[orbitOf[bestK]]
  };
}

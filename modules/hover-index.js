// Finds the drawn point under the pointer, for the tooltip. The points shown
// on the canvas (plot-layout.js) go into a spatial hash of HOVER_CELL-pixel
// cells (config.js), searched in the pointer's cell and its 8 neighbors. The hash is built
// on the first lookup after the view changes (points, colors, selection,
// animation, pan, zoom or canvas size), independently of drawing.

import { getColorClass } from './color-utils.js';
import { plotTransform, drawnPoints, isColorShown } from './plot-layout.js';
import { BIG_PLOT_POINTS, HOVER_CELL, HOVER_RADIUS, BIG_PLOT_HOVER_RADIUS } from './config.js';

// The hash and the view it was built for; private to this module.
let index = { view: null, grid: new Map() };

// What the hash depends on. Arrays by identity; the selection, which is
// changed in place, by value.
function viewOf(state) {
  const { plot, selection, animation, viewport } = state;
  return {
    reals: plot.reals,
    imags: plot.imags,
    drawOrder: plot.drawOrder,
    colorCount: plot.colorCount,
    selected: Array.from(selection.colors).join(','),
    animationK: animation.k,
    zoomFactor: viewport.zoomFactor,
    panX: viewport.panX,
    panY: viewport.panY,
    canvasW: viewport.canvasW,
    canvasH: viewport.canvasH
  };
}

function sameView(a, b) {
  return a !== null && Object.keys(b).every(key => a[key] === b[key]);
}

function cellKey(cx, cy) {
  return `${cx},${cy}`;
}

// Bucket every shown point by the canvas cell it is drawn in.
function buildGrid(state) {
  const grid = new Map();
  const { plot, selection, viewport } = state;
  const { reals, imags } = plot;
  if (reals.length === 0) return grid;

  const { centerX, centerY, scale } = plotTransform(reals, imags, viewport);
  const { order, count } = drawnPoints(state);
  const { zoomFactor, panX, panY } = viewport;

  for (let i = 0; i < count; i++) {
    const k = order ? order[i] : i;
    const color = getColorClass(k, plot.colorCount);
    if (!isColorShown(selection.colors, color)) continue;

    const real = reals[k];
    const imag = imags[k];
    const sx = (centerX + real * scale) * zoomFactor + panX;
    const sy = (centerY - imag * scale) * zoomFactor + panY;
    const key = cellKey((sx / HOVER_CELL) | 0, (sy / HOVER_CELL) | 0);

    let bucket = grid.get(key);
    if (!bucket) {
      bucket = [];
      grid.set(key, bucket);
    }
    bucket.push({ sx, sy, k, color, real, imag });
  }

  return grid;
}

// The shown point nearest to (mouseX, mouseY) in canvas pixels, as
// { sx, sy, k, color, real, imag }, or null if none is within the hover
// radius (smaller for dense plots, so neighbors don't crowd each other out).
export function findHoverPoint(state, mouseX, mouseY) {
  const view = viewOf(state);
  if (!sameView(index.view, view)) index = { view, grid: buildGrid(state) };

  const cx = (mouseX / HOVER_CELL) | 0;
  const cy = (mouseY / HOVER_CELL) | 0;
  let best = null, bestDist = Infinity;

  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const bucket = index.grid.get(cellKey(cx + dx, cy + dy));
      if (!bucket) continue;
      for (const p of bucket) {
        const d = Math.hypot(mouseX - p.sx, mouseY - p.sy);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
    }
  }

  const radius = state.plot.reals.length > BIG_PLOT_POINTS ? BIG_PLOT_HOVER_RADIUS : HOVER_RADIUS;
  return bestDist <= radius ? best : null;
}

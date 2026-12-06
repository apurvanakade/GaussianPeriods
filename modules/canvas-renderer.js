// Draws the plot on a canvas: background, axes, grid lines, the points shown
// (plot-layout.js) and the tracked k's ring, plus the box being dragged in
// box-zoom mode, in the colors canvas-theme.js reads from styles.css. Every
// function takes the canvas's 2D context; the canvas is ctx.canvas. Nothing
// here touches the DOM on import. drawPlot also draws the light PNG download
// (export.js) on a canvas of its own, in other colors.

import { getColorClass } from './color-utils.js';
import { plotTransform, drawnPoints, isColorShown } from './plot-layout.js';
import { BIG_PLOT_POINTS } from './config.js';
import { canvasTheme } from './canvas-theme.js';

const TAU = 2 * Math.PI;

// Size the canvas's backing store to its CSS size times the device pixel
// ratio, and record the size in the viewport. Returns whether it changed.
export function syncCanvasSize(ctx, viewport) {
  const canvas = ctx.canvas;
  const rect = canvas.getBoundingClientRect();
  const newDpr = window.devicePixelRatio || 1;
  const newW = Math.floor(rect.width * newDpr);
  const newH = Math.floor(rect.height * newDpr);

  if (newW === canvas.width && newH === canvas.height && newDpr === viewport.dpr) {
    return false;
  }

  canvas.width = newW;
  canvas.height = newH;
  viewport.dpr = newDpr;
  viewport.canvasW = rect.width;
  viewport.canvasH = rect.height;
  ctx.setTransform(newDpr, 0, 0, newDpr, 0, 0);
  return true;
}

// drawPoint(wx, wy) for a filled circle of radius r (world units) centered there.
function circleDrawer(ctx, r) {
  return (wx, wy) => {
    ctx.beginPath();
    ctx.arc(wx, wy, r, 0, TAU);
    ctx.fill();
  };
}

// drawPoint(wx, wy) for a filled size x size square (world units) at that corner.
function pixelDrawer(ctx, size) {
  return (wx, wy) => ctx.fillRect(wx, wy, size, size);
}

// Draw faint grid lines at 1-unit intervals in complex plane
function drawGrid(ctx, viewport, color, scale, width, height, centerX, centerY) {
  if (!viewport.showGridlines) return;

  ctx.strokeStyle = color;
  ctx.lineWidth = 1 / viewport.zoomFactor;

  const gridSpacing = 1 * scale; // 1 unit in complex coords
  if (gridSpacing < 2) return; // Don't draw grid if spacing too small

  // Calculate range with margin to cover pan/zoom area
  // Extend well beyond visible canvas to handle all pan/zoom scenarios
  const margin = 1000;
  const minReal = Math.floor((0 - centerX - margin) / scale);
  const maxReal = Math.ceil((width - centerX + margin) / scale);
  const minImag = Math.floor((centerY - height - margin) / scale);
  const maxImag = Math.ceil((centerY + margin) / scale);

  // Draw vertical grid lines (constant real part)
  for (let re = minReal; re <= maxReal; re++) {
    const wx = centerX + re * scale;
    ctx.beginPath();
    ctx.moveTo(wx, -margin);
    ctx.lineTo(wx, height + margin);
    ctx.stroke();
  }

  // Draw horizontal grid lines (constant imaginary part)
  for (let im = minImag; im <= maxImag; im++) {
    const wy = centerY - im * scale;
    ctx.beginPath();
    ctx.moveTo(-margin, wy);
    ctx.lineTo(width + margin, wy);
    ctx.stroke();
  }
}

// Render the plot on the page's canvas with the viewport's zoom/pan, the
// animation's progress and the selected colors, in the canvas colors and the
// plot's palette.
export function draw(ctx, state) {
  const { plot, viewport } = state;
  syncCanvasSize(ctx, viewport);
  drawPlot(ctx, state, { theme: canvasTheme(), palette: plot.palette });
}

// Render the plot as draw does, but in the given colors: theme's background,
// axes, grid and trackedRing, and palette[c] for color class c. ctx's canvas
// is already the size draw last gave the page's canvas (state.viewport), with
// the device pixel ratio as its transform.
export function drawPlot(ctx, state, { theme, palette }) {
  const { plot, viewport } = state;
  const selectedColors = state.selection.colors;
  const width = viewport.canvasW;
  const height = viewport.canvasH;

  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(viewport.panX, viewport.panY);
  ctx.scale(viewport.zoomFactor, viewport.zoomFactor);

  // Where the complex plane's origin is and its scale (plot-layout.js, as for
  // the hover index)
  const { reals, imags } = plot;
  const n = reals.length;
  const { centerX, centerY, scale } = plotTransform(reals, imags, viewport);

  // Draw crosshairs (adjust for visible viewport)
  const visL = (0 - viewport.panX) / viewport.zoomFactor;
  const visR = (width - viewport.panX) / viewport.zoomFactor;
  const visT = (0 - viewport.panY) / viewport.zoomFactor;
  const visB = (height - viewport.panY) / viewport.zoomFactor;

  ctx.strokeStyle = theme.axes;
  ctx.lineWidth = 1 / viewport.zoomFactor;
  ctx.beginPath();
  ctx.moveTo(visL, centerY);
  ctx.lineTo(visR, centerY);
  ctx.moveTo(centerX, visT);
  ctx.lineTo(centerX, visB);
  ctx.stroke();

  if (n === 0) {
    ctx.restore();
    return;
  }

  // The points to draw, in order: the first maxK of the drawing order
  const { order, count: maxK } = drawnPoints(state);

  const radius = Math.max(1, Math.min(8, scale / 25));

  // Draw grid before points
  drawGrid(ctx, viewport, theme.grid, scale, width, height, centerX, centerY);

  // A point is a circle, or a one-pixel square in a big plot (much faster
  // for many points). Both keep their screen size at any zoom.
  const bigPlot = n > BIG_PLOT_POINTS;
  const drawPoint = bigPlot
    ? pixelDrawer(ctx, 1 / viewport.zoomFactor)
    : circleDrawer(ctx, radius / viewport.zoomFactor);

  // A point whose shape lies wholly outside the canvas changes no pixel, so
  // it is skipped: the shape reaches at most `reach` (its size, plus a pixel
  // to spare) from (wx, wy).
  const reach = ((bigPlot ? 1 : radius) + 1) / viewport.zoomFactor;
  const minX = visL - reach,
    maxX = visR + reach;
  const minY = visT - reach,
    maxY = visB + reach;
  let lastCol = -1;

  for (let i = 0; i < maxK; i++) {
    const k = order ? order[i] : i;
    const col = getColorClass(k, plot.colorCount);
    if (!isColorShown(selectedColors, col)) continue;

    const wx = centerX + reals[k] * scale;
    const wy = centerY - imags[k] * scale;
    if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;

    if (col !== lastCol) {
      ctx.fillStyle = palette[col];
      lastCol = col;
    }

    drawPoint(wx, wy);
  }

  // Highlight tracked k point with a glowing ring
  const { trackedK } = plot;
  if (trackedK !== null && trackedK >= 0 && trackedK < n) {
    const wx = centerX + reals[trackedK] * scale;
    const wy = centerY - imags[trackedK] * scale;

    ctx.strokeStyle = theme.trackedRing;
    ctx.lineWidth = 3 / viewport.zoomFactor;
    ctx.beginPath();
    const highlightRadius = (radius * 2) / viewport.zoomFactor;
    ctx.arc(wx, wy, highlightRadius, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

// Draw the box-zoom rectangle { x, y, width, height } (canvas pixels) over the plot.
export function drawBoxZoomRect(ctx, boxZoomRect) {
  if (!boxZoomRect) return;

  const theme = canvasTheme();
  ctx.strokeStyle = theme.boxZoomStroke;
  ctx.fillStyle = theme.boxZoomFill;
  ctx.lineWidth = 2;

  ctx.fillRect(boxZoomRect.x, boxZoomRect.y, boxZoomRect.width, boxZoomRect.height);
  ctx.strokeRect(boxZoomRect.x, boxZoomRect.y, boxZoomRect.width, boxZoomRect.height);
}

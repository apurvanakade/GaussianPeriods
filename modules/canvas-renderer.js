// Draws the plot on a canvas: background, axes, grid lines, the points shown
// (plot-layout.js) and the tracked k's ring, plus the box being dragged in
// box-zoom mode, in the colors of the site's theme (canvas-theme.js). Every
// function takes the canvas's 2D context; the canvas is ctx.canvas. Nothing
// here touches the DOM on import.

import { getColorClass } from './color-utils.js';
import { plotTransform, drawnPoints, isColorShown } from './plot-layout.js';
import { BIG_PLOT_POINTS } from './config.js';
import { canvasTheme, currentPalette } from './canvas-theme.js';

const TAU = 2 * Math.PI;

// Size the canvas's backing store to its CSS size times the device pixel
// ratio, and record the size in the viewport. Returns whether it changed.
export function syncCanvasSize(ctx, viewport) {
  const canvas = ctx.canvas;
  const rect = canvas.getBoundingClientRect();
  const newDpr = window.devicePixelRatio || 1;
  const newW = Math.floor(rect.width * newDpr);
  const newH = Math.floor(rect.height * newDpr);

  if (
    newW === canvas.width &&
    newH === canvas.height &&
    newDpr === viewport.dpr
  ) {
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
function drawGrid(ctx, viewport, scale, width, height, centerX, centerY) {
  if (!viewport.showGridlines) return;

  ctx.strokeStyle = canvasTheme().grid;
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

// Render the plot with the viewport's zoom/pan, the animation's progress and
// the selected colors
export function draw(ctx, state) {
  const { plot, viewport } = state;
  const selectedColors = state.selection.colors;
  syncCanvasSize(ctx, viewport);

  const width = viewport.canvasW;
  const height = viewport.canvasH;
  const theme = canvasTheme();

  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(viewport.panX, viewport.panY);
  ctx.scale(viewport.zoomFactor, viewport.zoomFactor);

  // Where the complex plane's origin is and its scale (plot-layout.js, as for
  // the hover index)
  const { centerX, centerY, scale } = plotTransform(plot.points, viewport);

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

  if (plot.points.length === 0) {
    ctx.restore();
    return;
  }

  // The points to draw, in order: the first maxK of pointsToDraw
  const { points: pointsToDraw, count: maxK } = drawnPoints(state);

  const radius = Math.max(1, Math.min(8, scale / 25));

  // Draw grid before points
  drawGrid(ctx, viewport, scale, width, height, centerX, centerY);

  // A point is a circle, or a one-pixel square in a big plot (much faster
  // for many points). Both keep their screen size at any zoom.
  const drawPoint = plot.points.length > BIG_PLOT_POINTS
    ? pixelDrawer(ctx, 1 / viewport.zoomFactor)
    : circleDrawer(ctx, radius / viewport.zoomFactor);
  const palette = currentPalette(plot.palette);
  let lastCol = -1;

  for (let k = 0; k < maxK; k++) {
    const p = pointsToDraw[k];
    const col = getColorClass(p, plot.colorCount);
    if (!isColorShown(selectedColors, col)) continue;

    if (col !== lastCol) {
      ctx.fillStyle = palette[col];
      lastCol = col;
    }

    drawPoint(centerX + p.real * scale, centerY - p.imag * scale);
  }

  // Highlight tracked k point with a glowing ring
  if (plot.trackedK !== null && plot.trackedK >= 0 && plot.trackedK < plot.points.length) {
    const trackedPoint = plot.points[plot.trackedK];
    const wx = centerX + trackedPoint.real * scale;
    const wy = centerY - trackedPoint.imag * scale;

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

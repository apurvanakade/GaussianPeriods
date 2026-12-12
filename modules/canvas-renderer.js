// Draws the plot on a canvas: background, axes, grid lines, the points shown
// (plot-layout.js) and the tracked k's ring, plus the box being dragged in
// box-zoom mode, in the colors canvas-theme.js reads from styles.css. Every
// function takes the canvas's 2D context; the canvas is ctx.canvas. Nothing
// here touches the DOM on import. drawPlot also draws the light PNG download
// (export.js) on a canvas of its own, in other colors, and an embedded plot
// (embed/embed.js) on its canvas, from a state of its own.
//
// The points are drawn in one of two ways:
// - a plot of up to BIG_PLOT_POINTS points: a circle per orbit (draw-order.js),
//   all of them again at every draw;
// - a bigger plot: a square of whole device pixels per point, painted into a
//   points layer (points-layer.js) that is then drawn over the axes and grid.
//   The layer keeps its pixels between draws, so the animation paints only
//   the points it adds, and a draw that changes nothing about the points (the
//   box being dragged, the tracked k) paints none.

import { getColorClass } from './color-utils.js';
import { packPalette } from './pixel-painter.js';
import { plotTransform, drawnCount } from './plot-layout.js';
import { drawOrder } from './draw-order.js';
import { BIG_PLOT_POINTS } from './config.js';
import { canvasTheme } from './canvas-theme.js';
import { setView, viewOf } from './viewport.js';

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

// The selected color classes as paintPoints' shown and a string naming them
// (points-layer.js's shownKey): null and '' when every class is shown.
function shownClasses(selectedColors, colorCount) {
  if (selectedColors.size === 0) return { shown: null, shownKey: '' };
  const shown = new Uint8Array(colorCount);
  for (const color of selectedColors) shown[color] = 1;
  return { shown, shownKey: [...selectedColors].join(',') };
}

// Draw a big plot's points: show them in the layer, at the viewport's zoom
// and pan, and draw the layer over what is on the canvas. ctx's canvas and
// the layer are in device pixels, so the points land on whole ones.
function drawBigPlot(ctx, state, layer, palette, { centerX, centerY, scale }) {
  const { plot, viewport, selection } = state;
  const { zoomFactor, panX, panY, dpr } = viewport;

  layer.resize(ctx.canvas.width, ctx.canvas.height);
  layer.show({
    points: plot,
    layout: {
      originX: (centerX * zoomFactor + panX) * dpr,
      originY: (centerY * zoomFactor + panY) * dpr,
      scale: scale * zoomFactor * dpr,
      // The same size at any zoom (one CSS pixel a side in the visualizer),
      // and never less than a device pixel.
      size: Math.max(1, Math.round(viewport.bigPointSize * dpr))
    },
    colors: packPalette(palette),
    colorCount: plot.colorCount,
    ...shownClasses(selection.colors, plot.colorCount),
    count: drawnCount(state),
    order: () => drawOrder(state)
  });

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer.canvas, 0, 0);
  ctx.restore();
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

// Draw a plot's points as circles: one per orbit, in the color of the last of
// its k that is shown. ctx has the viewport's zoom and pan as its transform;
// the circles keep their screen size at any zoom.
function drawCircles(ctx, state, palette, layout) {
  const { plot, viewport } = state;
  const { orbitOf, reals, imags } = plot;
  const { centerX, centerY, scale, radius, visL, visR, visT, visB } = layout;
  const drawPoint = circleDrawer(ctx, radius / viewport.zoomFactor);

  // A circle wholly outside the canvas changes no pixel, so it is skipped: it
  // reaches at most `reach` (its radius, plus a pixel to spare) from (wx, wy).
  const reach = (radius + 1) / viewport.zoomFactor;
  const minX = visL - reach,
    maxX = visR + reach;
  const minY = visT - reach,
    maxY = visB + reach;
  let lastCol = -1;

  const order = drawOrder(state);
  for (let i = 0; i < order.length; i++) {
    const k = order[i];
    const orbit = orbitOf[k];
    const wx = centerX + reals[orbit] * scale;
    const wy = centerY - imags[orbit] * scale;
    if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;

    const col = getColorClass(k, plot.colorCount);
    if (col !== lastCol) {
      ctx.fillStyle = palette[col];
      lastCol = col;
    }

    drawPoint(wx, wy);
  }
}

// syncCanvasSize, keeping the view: a canvas that changes size (the window, the
// panel beside it or the color strip under it did) keeps its zoom and the
// point at its middle, which pan, being in pixels, would not.
function syncViewToCanvas(ctx, plot, viewport) {
  const { canvasW, canvasH } = viewport;
  const scaleOf = () => plotTransform(plot.reals, plot.imags, viewport).scale;
  const view = canvasW > 0 && canvasH > 0 ? viewOf(viewport, scaleOf()) : null;
  syncCanvasSize(ctx, viewport);
  const resized = viewport.canvasW !== canvasW || viewport.canvasH !== canvasH;
  if (view && resized && viewport.canvasW > 0 && viewport.canvasH > 0) {
    setView(viewport, scaleOf(), view);
  }
}

// Render the plot on the page's canvas with the viewport's zoom/pan, the
// animation's progress and the selected colors, in the canvas colors and the
// plot's palette. layer is the page's points layer, kept from draw to draw.
export function draw(ctx, state, layer) {
  const { plot, viewport } = state;
  syncViewToCanvas(ctx, plot, viewport);
  drawPlot(ctx, state, { theme: canvasTheme(), palette: plot.palette, layer });
}

// Render the plot as draw does, but in the given colors: theme's background,
// axes, grid and trackedRing, and palette[c] for color class c. ctx's canvas
// is already the size draw last gave the page's canvas (state.viewport), with
// the device pixel ratio as its transform. layer is a points layer for a big
// plot's points (a plot of up to BIG_PLOT_POINTS points needs none).
export function drawPlot(ctx, state, { theme, palette, layer }) {
  const { plot, viewport } = state;
  const width = viewport.canvasW;
  const height = viewport.canvasH;

  ctx.fillStyle = theme.background;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(viewport.panX, viewport.panY);
  ctx.scale(viewport.zoomFactor, viewport.zoomFactor);

  // Where the complex plane's origin is and its scale (plot-layout.js, as for
  // the hover index)
  const { orbitOf, reals, imags } = plot;
  const n = orbitOf.length;
  const { centerX, centerY, scale } = plotTransform(reals, imags, viewport);

  // Draw crosshairs (adjust for visible viewport)
  const visL = (0 - viewport.panX) / viewport.zoomFactor;
  const visR = (width - viewport.panX) / viewport.zoomFactor;
  const visT = (0 - viewport.panY) / viewport.zoomFactor;
  const visB = (height - viewport.panY) / viewport.zoomFactor;

  if (viewport.showAxes) {
    ctx.strokeStyle = theme.axes;
    ctx.lineWidth = 1 / viewport.zoomFactor;
    ctx.beginPath();
    ctx.moveTo(visL, centerY);
    ctx.lineTo(visR, centerY);
    ctx.moveTo(centerX, visT);
    ctx.lineTo(centerX, visB);
    ctx.stroke();
  }

  if (n === 0) {
    ctx.restore();
    return;
  }

  const radius = Math.max(1, Math.min(8, scale / 25));

  // Draw grid before points
  drawGrid(ctx, viewport, theme.grid, scale, width, height, centerX, centerY);

  if (n > BIG_PLOT_POINTS) {
    drawBigPlot(ctx, state, layer, palette, { centerX, centerY, scale });
  } else {
    drawCircles(ctx, state, palette, { centerX, centerY, scale, radius, visL, visR, visT, visB });
  }

  // Highlight tracked k point with a glowing ring
  const { trackedK } = plot;
  if (trackedK !== null && trackedK >= 0 && trackedK < n) {
    const wx = centerX + reals[orbitOf[trackedK]] * scale;
    const wy = centerY - imags[orbitOf[trackedK]] * scale;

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

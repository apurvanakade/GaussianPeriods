import { getColorClass } from './color-utils.js';
import { clearHoverGrid, addHoverPoint, findNearestHoverPoint } from './hover-system.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Handle DPI scaling and canvas resize to match CSS dimensions (takes state.viewport)
export function syncCanvasSize(viewport) {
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

export function getCanvasElement() {
  return canvas;
}

// Draw faint grid lines at 1-unit intervals in complex plane
function drawGrid(viewport, scale, width, height, centerX, centerY) {
  if (!viewport.showGridlines) return;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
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
export function draw(state) {
  const { plot, viewport, animation } = state;
  const selectedColors = state.selection.colors;
  syncCanvasSize(viewport);

  const width = viewport.canvasW;
  const height = viewport.canvasH;
  const centerX = width / 2;
  const centerY = height / 2;

  ctx.fillStyle = 'black';
  ctx.fillRect(0, 0, width, height);

  clearHoverGrid();
  ctx.save();
  ctx.translate(viewport.panX, viewport.panY);
  ctx.scale(viewport.zoomFactor, viewport.zoomFactor);

  // Draw crosshairs (adjust for visible viewport)
  const visL = (0 - viewport.panX) / viewport.zoomFactor;
  const visR = (width - viewport.panX) / viewport.zoomFactor;
  const visT = (0 - viewport.panY) / viewport.zoomFactor;
  const visB = (height - viewport.panY) / viewport.zoomFactor;

  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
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

  const pointsToDraw = plot.orderedPoints.length ? plot.orderedPoints : plot.points;

  // Determine how many points to draw (all or up to animation index)
  // If animating or paused mid-animation, show up to animationK; otherwise show all
  const maxK = animation.k > 0 ? animation.k : pointsToDraw.length;

  // Autoscale complex plane to fit canvas
  let maxAbs = 0;
  for (const p of plot.points) {
    const a = Math.hypot(p.real, p.imag);
    if (a > maxAbs) maxAbs = a;
  }
  if (maxAbs === 0) maxAbs = 1;

  const scale = 0.42 * Math.min(width, height) / maxAbs;
  const baseRadius = Math.max(1, Math.min(8, scale / 25));
  const radius = baseRadius;
  const bigData = plot.points.length > 8000;

  const showAll = selectedColors.size === 0;

  // Draw grid before points
  drawGrid(viewport, scale, width, height, centerX, centerY);

  // Render as circles for <8k points, pixels for larger sets (performance optimization)
  if (!bigData) {
    const r = radius / viewport.zoomFactor;
    const TAU = 2 * Math.PI;
    let lastCol = -1;

    for (let k = 0; k < maxK; k++) {
      const p = pointsToDraw[k];
      const col = getColorClass(p, plot.colorCount);
      if (!showAll && !selectedColors.has(col)) continue;

      const wx = centerX + p.real * scale;
      const wy = centerY - p.imag * scale;

      if (col !== lastCol) {
        ctx.fillStyle = plot.palette[col];
        lastCol = col;
      }

      ctx.beginPath();
      ctx.arc(wx, wy, r, 0, TAU);
      ctx.fill();
      addHoverPoint(wx * viewport.zoomFactor + viewport.panX, wy * viewport.zoomFactor + viewport.panY, p, col);
    }
  } else {
    const pxSize = 1 / viewport.zoomFactor;
    let lastCol = -1;

    for (let k = 0; k < maxK; k++) {
      const p = pointsToDraw[k];
      const col = getColorClass(p, plot.colorCount);
      if (!showAll && !selectedColors.has(col)) continue;

      const wx = centerX + p.real * scale;
      const wy = centerY - p.imag * scale;

      if (col !== lastCol) {
        ctx.fillStyle = plot.palette[col];
        lastCol = col;
      }

      ctx.fillRect(wx, wy, pxSize, pxSize);
      addHoverPoint(wx * viewport.zoomFactor + viewport.panX, wy * viewport.zoomFactor + viewport.panY, p, col);
    }
  }

  // Highlight tracked k point with a glowing ring
  if (plot.trackedK !== null && plot.trackedK >= 0 && plot.trackedK < plot.points.length) {
    const trackedPoint = plot.points[plot.trackedK];
    const wx = centerX + trackedPoint.real * scale;
    const wy = centerY - trackedPoint.imag * scale;

    ctx.strokeStyle = '#ffff00';
    ctx.lineWidth = 3 / viewport.zoomFactor;
    ctx.beginPath();
    const highlightRadius = (radius * 2) / viewport.zoomFactor;
    ctx.arc(wx, wy, highlightRadius, 0, 2 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

export function getHoverPoint(mouseX, mouseY, state) {
  return findNearestHoverPoint(mouseX, mouseY, state.plot.points.length);
}

export function drawBoxZoomRect(boxZoomRect) {
  if (!boxZoomRect) return;

  const canvas = document.getElementById('canvas');
  const context = canvas.getContext('2d');

  context.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  context.fillStyle = 'rgba(255, 255, 255, 0.1)';
  context.lineWidth = 2;

  context.fillRect(boxZoomRect.x, boxZoomRect.y, boxZoomRect.width, boxZoomRect.height);
  context.strokeRect(boxZoomRect.x, boxZoomRect.y, boxZoomRect.width, boxZoomRect.height);
}

import { MIN_ZOOM, MAX_ZOOM } from './config.js';

// Viewport functions take state.viewport.

// Zoom while keeping a world point fixed on screen under mouse cursor
// Converts screen → world before zoom, then world → screen after to maintain position
export function zoomAt(viewport, mouseX, mouseY, newZoom) {
  newZoom = Math.max(MIN_ZOOM, Math.min(newZoom, MAX_ZOOM));
  const worldX = (mouseX - viewport.panX) / viewport.zoomFactor;
  const worldY = (mouseY - viewport.panY) / viewport.zoomFactor;
  viewport.zoomFactor = newZoom;
  viewport.panX = mouseX - worldX * newZoom;
  viewport.panY = mouseY - worldY * newZoom;
}

// The view as a link holds it, whatever the canvas's size: the zoom factor and
// the point x + iy shown at the middle of the canvas. scale: canvas pixels per
// unit at zoom 1 (plot-layout.js's plotTransform).
export function viewOf(viewport, scale) {
  const { zoomFactor, panX, panY, canvasW, canvasH } = viewport;
  return {
    zoom: zoomFactor,
    x: ((canvasW / 2 - panX) / zoomFactor - canvasW / 2) / scale,
    y: -((canvasH / 2 - panY) / zoomFactor - canvasH / 2) / scale
  };
}

// Show the view viewOf describes: its zoom (kept within the limits) with
// x + iy at the middle of the canvas.
export function setView(viewport, scale, { zoom, x, y }) {
  const { canvasW, canvasH } = viewport;
  const zoomFactor = Math.max(MIN_ZOOM, Math.min(zoom, MAX_ZOOM));
  viewport.zoomFactor = zoomFactor;
  viewport.panX = canvasW / 2 - (canvasW / 2 + x * scale) * zoomFactor;
  viewport.panY = canvasH / 2 - (canvasH / 2 - y * scale) * zoomFactor;
}

export function resetViewport(viewport) {
  viewport.zoomFactor = 1;
  viewport.panX = 0;
  viewport.panY = 0;
}

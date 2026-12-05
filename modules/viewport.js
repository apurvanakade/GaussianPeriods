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

export function resetViewport(viewport) {
  viewport.zoomFactor = 1;
  viewport.panX = 0;
  viewport.panY = 0;
}

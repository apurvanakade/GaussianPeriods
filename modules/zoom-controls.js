// Owns the toolbar's zoom controls: reset axis, zoom in and out about the
// canvas center, and box zoom (drag a rectangle on the canvas to zoom to it).
// The box being dragged is state.interaction.boxZoom; the main script draws
// it over the plot. Wheel, pinch, drag and double-click are canvas-gestures.js's.

import { state } from './state.js';
import { zoomAt, resetViewport } from './viewport.js';

const ZOOM_STEP = 1.5; // zoom in/out factor of the + and - buttons
const MIN_BOX_SIZE = 5; // CSS pixels; a smaller box is a click, not a zoom
const BOX_FIT = 0.9; // the box fills this much of the canvas after zooming

let canvas;
let redraw; // schedules a redraw of the canvas

// The rectangle { x, y, width, height } with corners a and b ({ x, y } each).
export function boxFromCorners(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y)
  };
}

// Zoom the viewport so the box (canvas pixels) fills BOX_FIT of the canvas,
// and move the box's center to the canvas center. zoomAt applies the zoom
// limits, so at a limit the box is centered but not fitted.
export function zoomToBox(viewport, box) {
  const fit = Math.min(viewport.canvasW / box.width, viewport.canvasH / box.height) * BOX_FIT;
  const boxCenterX = box.x + box.width / 2;
  const boxCenterY = box.y + box.height / 2;
  zoomAt(viewport, boxCenterX, boxCenterY, viewport.zoomFactor * fit);
  viewport.panX += viewport.canvasW / 2 - boxCenterX;
  viewport.panY += viewport.canvasH / 2 - boxCenterY;
}

// Attach the zoom buttons and the box-zoom drag. canvas is the plot's canvas;
// redraw schedules a redraw of it.
export function initZoomControls({ canvas: plotCanvas, redraw: requestRedraw }) {
  canvas = plotCanvas;
  redraw = requestRedraw;
  const { viewport } = state;
  const { boxZoom } = state.interaction;
  const boxZoomBtn = document.getElementById('boxZoomBtn');

  document.getElementById('resetAxisBtn').addEventListener('click', () => {
    resetViewport(viewport);
    redraw();
  });
  document.getElementById('zoomInBtn').addEventListener('click', () => zoomAtCenter(ZOOM_STEP));
  document
    .getElementById('zoomOutBtn')
    .addEventListener('click', () => zoomAtCenter(1 / ZOOM_STEP));

  boxZoomBtn.addEventListener('click', () => {
    boxZoom.active = !boxZoom.active;
    boxZoomBtn.classList.toggle('active', boxZoom.active);
    canvas.style.cursor = boxZoom.active ? 'crosshair' : 'default';
  });

  // Capture phase, so these run before the pan handlers on the canvas.
  canvas.addEventListener(
    'mousedown',
    (e) => {
      if (!boxZoom.active) return;
      e.preventDefault();
      e.stopPropagation();
      boxZoom.start = canvasPoint(e);
    },
    true
  );

  canvas.addEventListener(
    'mousemove',
    (e) => {
      if (!boxZoom.active || !boxZoom.start) return;
      e.preventDefault();
      e.stopPropagation();
      boxZoom.rect = boxFromCorners(boxZoom.start, canvasPoint(e));
      redraw();
    },
    true
  );

  // On window, so a release outside the canvas also ends the selection. Every
  // release clears the start point, including a click with no drag: otherwise
  // the box would keep following the cursor with no button held.
  window.addEventListener('mouseup', (e) => {
    if (!boxZoom.active || !boxZoom.start) return;
    e.preventDefault();

    const box = boxZoom.rect;
    boxZoom.start = null;
    boxZoom.rect = null;

    if (box && box.width > MIN_BOX_SIZE && box.height > MIN_BOX_SIZE) {
      zoomToBox(viewport, box);
    }

    redraw();
  });
}

// The mouse event's position in canvas pixels.
function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

// Zoom by a factor, keeping the canvas center fixed (zoomAt applies the limits)
function zoomAtCenter(factor) {
  const { viewport } = state;
  zoomAt(viewport, viewport.canvasW / 2, viewport.canvasH / 2, viewport.zoomFactor * factor);
  redraw();
}

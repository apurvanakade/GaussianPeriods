// Owns the toolbar's zoom controls: reset axis, zoom in and out about the
// canvas center, and box zoom (drag a rectangle on the canvas to zoom to it).
// The box being dragged is state.interaction.boxZoom; the main script draws
// it over the plot. Wheel, pinch, drag and double-click are canvas-gestures.js's.
// While the view is locked (state.js's viewLocked: the animation is playing)
// the buttons are disabled and box-zoom mode is off.

import { state, viewLocked } from './state.js';
import { zoomAt, resetViewport } from './viewport.js';

const ZOOM_STEP = 1.5; // zoom in/out factor of the + and - buttons
const MIN_BOX_SIZE = 5; // CSS pixels; a smaller box is a click, not a zoom
const BOX_FIT = 0.9; // the box fills this much of the canvas after zooming

let canvas;
let redraw; // schedules a redraw of the canvas
let buttons; // the four zoom buttons, by name
let shownLocked = false; // whether the buttons last showed a locked view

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
  buttons = {
    reset: document.getElementById('resetAxisBtn'),
    zoomIn: document.getElementById('zoomInBtn'),
    zoomOut: document.getElementById('zoomOutBtn'),
    boxZoom: document.getElementById('boxZoomBtn')
  };
  shownLocked = false;

  // A disabled button gets no click; the checks are for a click made by script.
  buttons.reset.addEventListener('click', () => {
    if (viewLocked(state)) return;
    resetViewport(viewport);
    redraw();
  });
  buttons.zoomIn.addEventListener('click', () => zoomAtCenter(ZOOM_STEP));
  buttons.zoomOut.addEventListener('click', () => zoomAtCenter(1 / ZOOM_STEP));
  buttons.boxZoom.addEventListener('click', () => {
    if (viewLocked(state)) return;
    setBoxZoomMode(!boxZoom.active);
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

// Make the zoom buttons show whether the view is locked: disabled while it
// is, and box-zoom mode (with any box being dragged) ended when it locks.
export function syncZoomControls() {
  const locked = viewLocked(state);
  if (locked === shownLocked) return;
  shownLocked = locked;
  for (const button of Object.values(buttons)) button.disabled = locked;
  if (locked && state.interaction.boxZoom.active) setBoxZoomMode(false);
}

// Turn box-zoom mode on or off; off also drops a box being dragged.
function setBoxZoomMode(active) {
  const { boxZoom } = state.interaction;
  boxZoom.active = active;
  if (!active) {
    boxZoom.start = null;
    boxZoom.rect = null;
  }
  buttons.boxZoom.classList.toggle('active', active);
  canvas.style.cursor = active ? 'crosshair' : 'default';
}

// The mouse event's position in canvas pixels.
function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

// Zoom by a factor, keeping the canvas center fixed (zoomAt applies the limits)
function zoomAtCenter(factor) {
  if (viewLocked(state)) return;
  const { viewport } = state;
  zoomAt(viewport, viewport.canvasW / 2, viewport.canvasH / 2, viewport.zoomFactor * factor);
  redraw();
}

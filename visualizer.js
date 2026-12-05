// Entry point of visualizer.html: sizes the canvas, connects the modules to
// the canvas and to each other, and plots the view in the URL.
//
// The work is in modules/:
// - plotting.js         inputs -> worker -> plot on screen; recoloring; Back/Forward
// - color-filter.js     color strip and color selection
// - animation.js        point-by-point animation and its controls
// - k-tracking.js       Track k input and slider
// - zoom-controls.js    zoom buttons and box zoom
// - display-controls.js plot mode, grid lines, fullscreen
// - preset-gallery.js   preset gallery
// - export.js           PNG and CSV downloads
// - keyboard.js         keyboard shortcuts
// - tooltip.js          hover tooltip
// - history.js          browser history entries
// - event-handlers.js   pan, wheel, pinch, double-click and right-click on the canvas
// - canvas-renderer.js  drawing; state.js holds all state

import { state } from './modules/state.js';
import {
  draw,
  drawBoxZoomRect,
  syncCanvasSize,
  getCanvasElement
} from './modules/canvas-renderer.js';
import {
  attachMouseEvents,
  attachWheelEvent,
  attachDoubleClickEvent,
  attachRightClickEvent,
  attachTouchEvents,
  attachResizeEvent,
  requestDraw
} from './modules/event-handlers.js';
import { initPlotting, plotFromUrl, plotPreset } from './modules/plotting.js';
import { initPresetGallery } from './modules/preset-gallery.js';
import { initDisplayControls } from './modules/display-controls.js';
import { initExport } from './modules/export.js';
import { initZoomControls } from './modules/zoom-controls.js';
import { initColorFilter } from './modules/color-filter.js';
import { initKeyboard } from './modules/keyboard.js';
import { initKTracking } from './modules/k-tracking.js';
import { initAnimation } from './modules/animation.js';
import { initTooltip } from './modules/tooltip.js';

const canvas = getCanvasElement();
const { boxZoom } = state.interaction;

// Draw the plot, and the box being dragged in box-zoom mode over it.
function drawFrame() {
  draw(state);
  if (boxZoom.rect) {
    drawBoxZoomRect(boxZoom.rect);
  }
}

// Draw at the next animation frame (several requests in one frame draw once).
const redraw = () => requestDraw(drawFrame);

syncCanvasSize(state.viewport);

initDisplayControls({ redraw });
initPresetGallery({ onPick: plotPreset });
initPlotting({ redraw });
initExport({ canvas });
initZoomControls({ canvas, redraw });
initColorFilter({ redraw });
initKeyboard();
initKTracking({ redraw });
initAnimation({ redraw });
initTooltip({ canvas });

attachMouseEvents(drawFrame);
attachWheelEvent(drawFrame);
attachDoubleClickEvent(drawFrame);
attachRightClickEvent(drawFrame);
attachTouchEvents(drawFrame);
attachResizeEvent(redraw);

plotFromUrl();

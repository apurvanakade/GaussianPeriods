// Entry point of visualizer.html: finds the canvas, connects the modules to
// it and to each other, and plots the view in the URL.
//
// The work is in modules/:
// - plotting.js         inputs -> worker -> plot on screen; recoloring; Back/Forward
// - plot-info.js        the plot's metadata and summary rows
// - validation.js       checks n, ω and colors
// - color-filter.js     color strip and color selection
// - animation.js        point-by-point animation and its controls
// - k-tracking.js       Track k switch and input
// - zoom-controls.js    zoom buttons and box zoom
// - canvas-gestures.js  pan, wheel, pinch, double-click and right-click on the canvas
// - display-controls.js axes, grid lines, fullscreen
// - panel-resizer.js    the draggable divider between the plot and the controls
// - preset-gallery.js   preset gallery
// - export.js           PNG and CSV downloads
// - keyboard.js         keyboard shortcuts
// - tooltip.js          hover tooltip; hover-index.js finds the point under the pointer
// - history.js          the URL and browser history entries; url-state.js is the URL format
// - canvas-renderer.js  drawing; plot-layout.js places the points;
//                       points-layer.js and pixel-painter.js paint a big plot's
//                       points
// - canvas-theme.js     the canvas's colors, from styles.css
// - state.js            all state; config.js the limits and defaults

import { state } from './modules/state.js';
import { draw, drawBoxZoomRect, syncCanvasSize } from './modules/canvas-renderer.js';
import { initCanvasGestures } from './modules/canvas-gestures.js';
import { initPlotting, plotFromUrl, plotPreset } from './modules/plotting.js';
import { initPresetGallery } from './modules/preset-gallery.js';
import { initDisplayControls } from './modules/display-controls.js';
import { initPanelResizer } from './modules/panel-resizer.js';
import { initExport } from './modules/export.js';
import { initZoomControls } from './modules/zoom-controls.js';
import { initColorFilter } from './modules/color-filter.js';
import { initKeyboard } from './modules/keyboard.js';
import { initKTracking } from './modules/k-tracking.js';
import { initAnimation } from './modules/animation.js';
import { initTooltip } from './modules/tooltip.js';
import { createPointsLayer } from './modules/points-layer.js';
import { scheduleUrlSync } from './modules/history.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const { interaction } = state;
// A big plot's points, painted off screen and drawn onto the canvas.
const pointsLayer = createPointsLayer(document.createElement('canvas'));

// Draw the plot, and the box being dragged in box-zoom mode over it.
function drawFrame() {
  draw(ctx, state, pointsLayer);
  if (interaction.boxZoom.rect) {
    drawBoxZoomRect(ctx, interaction.boxZoom.rect);
  }
  // What is drawn is what the URL holds. Not while the animation plays: the
  // URL then says only that it plays (history.js).
  if (!state.animation.isPlaying) scheduleUrlSync();
}

// Draw at the next animation frame (several requests in one frame draw once).
function redraw() {
  if (interaction.drawPending) return;
  interaction.drawPending = true;
  requestAnimationFrame(() => {
    interaction.drawPending = false;
    drawFrame();
  });
}

// Before the canvas is sized: a stored panel width changes the canvas's.
initPanelResizer({ redraw });
syncCanvasSize(ctx, state.viewport);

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
initCanvasGestures({ canvas, state, draw: drawFrame, redraw });

window.addEventListener('resize', redraw);
// The canvas's box also changes when the color strip under it does.
new ResizeObserver(redraw).observe(canvas);

plotFromUrl();

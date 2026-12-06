// Owns the display options: the grid-line toggle
// (state.viewport.showGridlines) and fullscreen.

import { state } from './state.js';

let ui; // the controls, found by initDisplayControls
let redraw; // schedules a redraw of the canvas

// Attach the controls; redraw schedules a redraw of the canvas.
export function initDisplayControls({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  ui = {
    gridlineBtn: document.getElementById('gridlineBtn'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    app: document.querySelector('.app')
  };

  ui.gridlineBtn.addEventListener('click', () => {
    const { viewport } = state;
    viewport.showGridlines = !viewport.showGridlines;
    ui.gridlineBtn.classList.toggle('active', viewport.showGridlines);
    redraw();
  });

  ui.fullscreenBtn.addEventListener('click', toggleFullscreen);
}

export function isFullscreen() {
  return ui.app.classList.contains('fullscreen');
}

export function toggleFullscreen() {
  const isOn = ui.app.classList.toggle('fullscreen');
  document.body.classList.toggle('visualizer-fullscreen', isOn);
  ui.fullscreenBtn.classList.toggle('active', isOn);

  // Trigger resize event to update canvas
  window.dispatchEvent(new Event('resize'));
}

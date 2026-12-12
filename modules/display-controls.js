// Owns the display options: the axes and grid-line toggles
// (state.viewport.showAxes and showGridlines) and fullscreen.

import { state } from './state.js';

let ui; // the controls, found by initDisplayControls
let redraw; // schedules a redraw of the canvas

// Attach the controls; redraw schedules a redraw of the canvas.
export function initDisplayControls({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  ui = {
    axesBtn: document.getElementById('axesBtn'),
    gridlineBtn: document.getElementById('gridlineBtn'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    app: document.querySelector('.app')
  };

  bindToggle(ui.axesBtn, 'showAxes');
  bindToggle(ui.gridlineBtn, 'showGridlines');

  ui.fullscreenBtn.addEventListener('click', toggleFullscreen);
}

// A click on button flips state.viewport[option]; the button is active while
// the option is on.
function bindToggle(button, option) {
  button.addEventListener('click', () => {
    const { viewport } = state;
    viewport[option] = !viewport[option];
    button.classList.toggle('active', viewport[option]);
    redraw();
  });
}

// Turn the axes and the grid lines on or off, as the buttons do.
export function setDisplayOptions({ axes, grid }) {
  const { viewport } = state;
  viewport.showAxes = axes;
  viewport.showGridlines = grid;
  ui.axesBtn.classList.toggle('active', axes);
  ui.gridlineBtn.classList.toggle('active', grid);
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

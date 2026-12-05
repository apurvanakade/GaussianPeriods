// Owns the display options: the plot-by-number / plot-by-color-class switch
// (state.plot.mode), the grid-line toggle (state.viewport.showGridlines) and
// fullscreen.

import { state, setPlotMode as setPlotModeState, pointCount } from './state.js';

let ui;      // the controls, found by initDisplayControls
let redraw;  // schedules a redraw of the canvas

// Attach the controls and show the current plot mode; redraw schedules a
// redraw of the canvas.
export function initDisplayControls({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  ui = {
    plotModeToggle: document.getElementById('plotModeToggle'),
    plotModeLabelNumber: document.getElementById('plotModeLabelNumber'),
    plotModeLabelColor: document.getElementById('plotModeLabelColor'),
    gridlineBtn: document.getElementById('gridlineBtn'),
    fullscreenBtn: document.getElementById('fullscreenBtn'),
    app: document.querySelector('.app')
  };

  syncPlotModeUI();

  ui.plotModeToggle.addEventListener('click', () => {
    setPlotMode(state.plot.mode === 'number' ? 'colorClass' : 'number');
  });
  ui.plotModeLabelNumber.addEventListener('click', () => setPlotMode('number'));
  ui.plotModeLabelColor.addEventListener('click', () => setPlotMode('colorClass'));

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

function setPlotMode(plotMode) {
  setPlotModeState(state, plotMode);
  syncPlotModeUI();

  if (pointCount(state.plot) > 0) {
    redraw();
  }
}

function syncPlotModeUI() {
  const { mode } = state.plot;
  const isColorClassMode = mode === 'colorClass';

  ui.plotModeToggle.dataset.mode = mode;
  ui.plotModeToggle.setAttribute('aria-checked', isColorClassMode ? 'true' : 'false');
  ui.plotModeLabelNumber.classList.toggle('active', !isColorClassMode);
  ui.plotModeLabelColor.classList.toggle('active', isColorClassMode);
}

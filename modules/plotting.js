// Owns making the plot on screen from the n / omega / colors inputs: reading
// and validating them, computing the points in the worker behind the loading
// overlay, recoloring in place when only colors changes, the summary in the
// status text, and showing a history entry's view on Back/Forward.
// The plot's data is state.plot; its metadata and status text are plot-info.js's.

import { state, resetPlotState, setColorCount, pointCount } from './state.js';
import { evaluateExpression } from './expression.js';
import { validateInput, validateRecolorInput } from './validation.js';
import { resetViewport } from './viewport.js';
import { computeAsync, terminateWorker } from './worker-manager.js';
import { getParamsFromUrl } from './url-state.js';
import { buildPlotInfo, setPlotInfoColorCount, buildStatusText } from './plot-info.js';
import { saveView, onHistoryNavigate } from './history.js';
import { generateColorPreviews } from './color-filter.js';
import { syncPresetSelection } from './preset-gallery.js';
import { setAnimationUI } from './animation.js';
import { resetKTracking } from './k-tracking.js';

const RECOLOR_DEBOUNCE_MS = 300;

let ui;      // the inputs, Plot button, loading overlay and status text, found by initPlotting
let redraw;  // schedules a redraw of the canvas

// Attach the Plot button, the colors input and Back/Forward; redraw schedules
// a redraw of the canvas.
export function initPlotting({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  ui = {
    nInput: document.getElementById('nInput'),
    wInput: document.getElementById('wInput'),
    cInput: document.getElementById('cInput'),
    plotButton: document.getElementById('plotButton'),
    statusText: document.getElementById('status'),
    canvasWrap: document.querySelector('.canvas-wrap'),
    loadingOverlay: document.getElementById('loadingOverlay'),
    loadingN: document.querySelector('[data-loading-n]'),
    loadingW: document.querySelector('[data-loading-w]'),
    loadingC: document.querySelector('[data-loading-c]')
  };
  const { interaction } = state;

  ui.plotButton.addEventListener('click', () => plot());

  // Debounce color input to avoid recomputing on every keystroke
  ui.cInput.addEventListener('input', () => {
    clearTimeout(interaction.recolorTimer);
    interaction.recolorTimer = setTimeout(() => recolorCurrentPlot(), RECOLOR_DEBOUNCE_MS);
  });

  onHistoryNavigate(showHistoryEntry);
}

// Whether el is one of the n / omega / colors inputs.
export function isParameterInput(el) {
  return el === ui.nInput || el === ui.wInput || el === ui.cInput;
}

// Plot the view in the URL, rewriting the current history entry (first load).
export function plotFromUrl() {
  const params = getParamsFromUrl();
  setInputs(params);
  plot({ url: 'replace', selectedColors: params.selectedColors });
}

// Plot a preset from the gallery, with every color shown and the view reset.
export function plotPreset({ n, w, c }) {
  setInputs({ n, w, c });
  state.selection.colors.clear();
  resetViewport(state.viewport);
  plot();
}

// Compute Gaussian period points asynchronously, save result, and render.
// url: 'push' makes the new plot a Back step, 'replace' rewrites the current
// entry (first load), 'none' leaves the URL alone (Back/Forward).
// selectedColors: color indices to select once the plot is drawn.
export function plot({ url = 'push', selectedColors = [] } = {}) {
  const { statusText } = ui;
  // A recolor still waiting on its debounce would overwrite this plot's status message.
  clearTimeout(state.interaction.recolorTimer);

  const n = safeEvaluate(ui.nInput.value, 'n');
  const w = safeEvaluate(ui.wInput.value, 'w');
  const c = safeEvaluate(ui.cInput.value, 'colors');

  if (n === null || w === null || c === null) return;
  if (!validateInput(n, w, c, statusText)) return;
  syncPresetSelection(n, w, c);

  const t0 = performance.now();
  statusText.textContent = 'Computing...';
  setLoadingState(true, { n, w, c });

  computeAsync(n, w, (result, error) => {
    setLoadingState(false);

    if (error) {
      statusText.textContent = error.message;
      return;
    }

    const { reals, imags, order, distinctCount, countTime } = result;
    // The time to compute the points: the worker's count of distinct points is not part of it.
    const computeTime = performance.now() - t0 - countTime;
    resetPlotState(state, { reals, imags }, c);
    resetKTracking(n);
    setAnimationUI(false);

    // Build the strip first: it settles the selection that goes into the URL.
    generateColorPreviews(selectedColors);

    const info = buildPlotInfo({ n, w, c, order, distinctCount, computeTime });
    state.plot.current = info;
    if (url !== 'none') saveView({ replace: url === 'replace' });
    statusText.textContent = buildStatusText(info);
    redraw();
  });
}

// Change the color count without recomputing points (debounced on color input
// change). save: make it a Back step (off for Back/Forward).
// selectedColors: color indices to select on the new strip.
function recolorCurrentPlot({ save = true, selectedColors = [] } = {}) {
  const { plot } = state;
  if (pointCount(plot) === 0 || !plot.current) return;

  const raw = ui.cInput.value.trim();
  if (!raw) return;

  const newC = safeEvaluate(raw, 'colors');
  if (newC === null) return;

  const info = plot.current;

  if (!validateRecolorInput(newC, info.n, ui.statusText)) return;

  setColorCount(state, newC);
  setPlotInfoColorCount(info, newC);

  generateColorPreviews(selectedColors);
  if (save) saveView();
  ui.statusText.textContent = buildStatusText(info);
  redraw();
}

// Back/Forward: show the entry's view without adding history. Same n and w:
// recolor in place (c and selection); otherwise recompute. A computation
// still running belongs to another entry: stop it before comparing.
function showHistoryEntry() {
  const { plot: plotState, interaction } = state;
  clearTimeout(interaction.recolorTimer);
  terminateWorker();
  setLoadingState(false);
  if (plotState.current) ui.statusText.textContent = buildStatusText(plotState.current);
  const params = getParamsFromUrl();
  setInputs(params);
  const { n, w, selectedColors } = params;
  const cur = plotState.current;
  if (cur && String(cur.n) === n && String(cur.w) === w) {
    recolorCurrentPlot({ save: false, selectedColors });
  } else {
    plot({ url: 'none', selectedColors });
  }
}

// Put n, omega and colors in their inputs.
function setInputs({ n, w, c }) {
  ui.nInput.value = n;
  ui.wInput.value = w;
  ui.cInput.value = c;
}

function setLoadingState(isLoading, params = {}) {
  const { canvasWrap } = ui;
  canvasWrap.classList.toggle('is-loading', isLoading);
  canvasWrap.setAttribute('aria-busy', isLoading ? 'true' : 'false');
  ui.loadingOverlay.setAttribute('aria-hidden', isLoading ? 'false' : 'true');
  ui.plotButton.disabled = isLoading;

  if (params.n !== undefined) ui.loadingN.textContent = `n = ${params.n}`;
  if (params.w !== undefined) ui.loadingW.textContent = `omega = ${params.w}`;
  if (params.c !== undefined) ui.loadingC.textContent = `colors = ${params.c}`;
}

// Safely evaluate expression and catch parsing/evaluation errors
function safeEvaluate(expr, displayName) {
  try {
    return evaluateExpression(expr);
  } catch (err) {
    ui.statusText.textContent = `Error in ${displayName}: ${err.message}`;
    return null;
  }
}

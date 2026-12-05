// Main orchestration: imports modules and wires event flow
// Delegates computation to worker, rendering to canvas, and state to central store

import { evaluateExpression } from './modules/expression.js';
import {
  state,
  resetPlotState,
  setColorCount
} from './modules/state.js';
import { gcd, modInverse, countDistinctPoints } from './modules/math-utils.js';
import { resetViewport } from './modules/viewport.js';
import { draw, syncCanvasSize, getCanvasElement } from './modules/canvas-renderer.js';
import { computeAsync, terminateWorker } from './modules/worker-manager.js';
import {
  getParamsFromUrl,
  loadParamsFromUrl,
  buildStatusText
} from './modules/url-state.js';
import { drawBoxZoomRect } from './modules/canvas-renderer.js';
import {
  attachMouseEvents,
  attachWheelEvent,
  attachDoubleClickEvent,
  attachRightClickEvent,
  attachTouchEvents,
  attachResizeEvent,
  requestDraw
} from './modules/event-handlers.js';
import { validateInput, validateRecolorInput } from './modules/computation.js';
import { initExport } from './modules/export.js';
import {
  initPresetGallery,
  syncPresetSelection,
  isPresetGalleryOpen,
  closePresetGallery
} from './modules/preset-gallery.js';
import { initAnimation, setAnimationUI } from './modules/animation.js';
import { saveView, onHistoryNavigate } from './modules/history.js';
import {
  initColorFilter,
  generateColorPreviews,
  navigateColorGroups,
  clearColorSelection
} from './modules/color-filter.js';
import { initZoomControls } from './modules/zoom-controls.js';
import { initDisplayControls, isFullscreen, toggleFullscreen } from './modules/display-controls.js';
import { initKTracking, resetKTracking } from './modules/k-tracking.js';
import { initTooltip } from './modules/tooltip.js';

const canvas = getCanvasElement();
const canvasWrap = document.querySelector('.canvas-wrap');
const nInput = document.getElementById('nInput');
const wInput = document.getElementById('wInput');
const cInput = document.getElementById('cInput');
const plotButton = document.getElementById('plotButton');
const statusText = document.getElementById('status');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingN = document.querySelector('[data-loading-n]');
const loadingW = document.querySelector('[data-loading-w]');
const loadingC = document.querySelector('[data-loading-c]');

const { plot: plotState, selection, viewport, interaction } = state;
const { boxZoom } = interaction;

function setLoadingState(isLoading, params = {}) {
  canvasWrap.classList.toggle('is-loading', isLoading);
  canvasWrap.setAttribute('aria-busy', isLoading ? 'true' : 'false');
  loadingOverlay.setAttribute('aria-hidden', isLoading ? 'false' : 'true');
  plotButton.disabled = isLoading;

  if (params.n !== undefined) loadingN.textContent = `n = ${params.n}`;
  if (params.w !== undefined) loadingW.textContent = `omega = ${params.w}`;
  if (params.c !== undefined) loadingC.textContent = `colors = ${params.c}`;
}

// Safely evaluate expression and catch parsing/evaluation errors
function safeEvaluate(expr, displayName) {
  try {
    return evaluateExpression(expr);
  } catch (err) {
    statusText.textContent = `Error in ${displayName}: ${err.message}`;
    return null;
  }
}

function drawWrapped() {
  draw(state);
  if (boxZoom.rect) {
    drawBoxZoomRect(boxZoom.rect);
  }
}

// Draw at the next animation frame (several requests in one frame draw once).
const redraw = () => requestDraw(drawWrapped);

// Compute Gaussian period points asynchronously, save result, and render.
// url: 'push' makes the new plot a Back step, 'replace' rewrites the current
// entry (first load), 'none' leaves the URL alone (Back/Forward).
// selectedColors: color indices to select once the plot is drawn.
function plot({ url = 'push', selectedColors = [] } = {}) {
  // A recolor still waiting on its debounce would overwrite this plot's status message.
  clearTimeout(interaction.recolorTimer);

  const n = safeEvaluate(nInput.value, 'n');
  const w = safeEvaluate(wInput.value, 'w');
  const c = safeEvaluate(cInput.value, 'colors');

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

    const { reals, imags, order } = result;
    const computeTime = performance.now() - t0;
    const pts = Array.from({ length: n }, (_, k) => ({
      k,
      real: reals[k],
      imag: imags[k]
    }));

    resetPlotState(state, pts, c);

    resetKTracking(n);
    setAnimationUI(false);

    // Build the strip first: it settles the selection that goes into the URL.
    generateColorPreviews(selectedColors);

    // Metadata for the status panel, downloads and recoloring (not the points)
    const newState = {
      n, w, c,
      order,
      distinctCount: countDistinctPoints(pts),
      gcdOmegaN: gcd(n, w),
      gcdOmegaMinusOne: gcd(w - 1, n),
      gcdColorsN: gcd(c, n),
      gcdColorsOrder: gcd(c, order),
      omegaInverse: modInverse(w, n),
      computeTime
    };

    plotState.current = newState;
    if (url !== 'none') saveView({ replace: url === 'replace' });
    statusText.textContent = buildStatusText(newState);
    requestDraw(drawWrapped);
  });
}

// Change the color count without recomputing points (debounced on color input
// change). save: make it a Back step (off for Back/Forward).
// selectedColors: color indices to select on the new strip.
function recolorCurrentPlot({ save = true, selectedColors = [] } = {}) {
  if (plotState.points.length === 0 || !plotState.current) return;

  const raw = cInput.value.trim();
  if (!raw) return;

  const newC = safeEvaluate(raw, 'colors');
  if (newC === null) return;

  const savedState = plotState.current;

  if (!validateRecolorInput(newC, savedState.n, statusText)) return;

  setColorCount(state, newC);

  savedState.c = newC;
  savedState.gcdColorsN = gcd(newC, savedState.n);
  savedState.gcdColorsOrder = gcd(newC, savedState.order);

  generateColorPreviews(selectedColors);
  if (save) saveView();
  statusText.textContent = buildStatusText(savedState);
  requestDraw(drawWrapped);
}

// Plot a preset from the gallery, with every color shown and the view reset.
function plotPreset({ n, w, c }) {
  nInput.value = n;
  wInput.value = w;
  cInput.value = c;
  selection.colors.clear();
  resetViewport(viewport);
  plot();
}

function isEditableTarget(el) {
  return el instanceof Element
    && (el.matches('input, textarea, select') || el.isContentEditable);
}

function setupEventListeners() {
  plotButton.addEventListener('click', () => plot());

  initExport({ canvas });
  initZoomControls({ canvas, redraw });

  initColorFilter({ redraw });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (isPresetGalleryOpen()) {
        e.preventDefault();
        closePresetGallery();
      } else if (isFullscreen()) {
        e.preventDefault();
        toggleFullscreen();
      } else if (selection.colors.size > 0) {
        e.preventDefault();
        clearColorSelection();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // Leave arrows to text fields, sliders and selects, and leave Alt+Arrow
      // (browser Back/Forward) and other modified arrows to the browser.
      if (selection.colors.size === 0 || e.altKey || e.ctrlKey || e.metaKey) return;
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
      navigateColorGroups(e.key === 'ArrowLeft' ? 'left' : 'right');
    } else if (e.key === 'Enter') {
      // Plot only from the parameter fields; elsewhere Enter activates the
      // focused button or card as usual.
      if (e.target === nInput || e.target === wInput || e.target === cInput) {
        e.preventDefault();
        plot();
      }
    }
  });

  // Debounce color input to avoid recomputing on every keystroke
  cInput.addEventListener('input', () => {
    clearTimeout(interaction.recolorTimer);
    interaction.recolorTimer = setTimeout(() => recolorCurrentPlot(), 300);
  });

  initKTracking({ redraw });
  initAnimation({ redraw });

  initTooltip({ canvas });

  // Back/Forward: show the entry's view without adding history. Same n and w:
  // recolor in place (c and selection); otherwise recompute. A computation
  // still running belongs to another entry: stop it before comparing.
  onHistoryNavigate(() => {
    clearTimeout(interaction.recolorTimer);
    terminateWorker();
    setLoadingState(false);
    if (plotState.current) statusText.textContent = buildStatusText(plotState.current);
    loadParamsFromUrl(nInput, wInput, cInput);
    const { n, w, selectedColors } = getParamsFromUrl();
    const cur = plotState.current;
    if (cur && String(cur.n) === n && String(cur.w) === w) {
      recolorCurrentPlot({ save: false, selectedColors });
    } else {
      plot({ url: 'none', selectedColors });
    }
  });

  attachMouseEvents(drawWrapped);
  attachWheelEvent(drawWrapped);
  attachDoubleClickEvent(drawWrapped);
  attachRightClickEvent(drawWrapped);
  attachTouchEvents(drawWrapped);
  attachResizeEvent(() => requestDraw(drawWrapped));
}

function initialize() {
  loadParamsFromUrl(nInput, wInput, cInput);
  const { selectedColors: urlSelectedColors } = getParamsFromUrl();
  syncCanvasSize(viewport);
  initDisplayControls({ redraw });
  initPresetGallery({ onPick: plotPreset });
  setupEventListeners();
  plot({ url: 'replace', selectedColors: urlSelectedColors });
}

initialize();

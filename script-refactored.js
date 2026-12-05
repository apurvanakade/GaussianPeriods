// Main orchestration: imports modules and wires event flow
// Delegates computation to worker, rendering to canvas, and state to central store

import { evaluateExpression } from './modules/expression.js';
import {
  state,
  resetAnimationState,
  cancelAnimationLoop,
  resetPlotState,
  setColorCount,
  setPlotMode as setPlotModeState,
  setSelectedColors
} from './modules/state.js';
import { gcd, modInverse, countDistinctPoints } from './modules/math-utils.js';
import { getColorClass } from './modules/color-utils.js';
import { zoomAt, resetViewport } from './modules/viewport.js';
import { draw, syncCanvasSize, getCanvasElement } from './modules/canvas-renderer.js';
import { getHoverPoint } from './modules/canvas-renderer.js';
import { computeAsync, terminateWorker } from './modules/worker-manager.js';
import {
  getParamsFromUrl,
  writeUrl,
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

const canvas = getCanvasElement();
const tooltip = document.getElementById('tooltip');
const canvasWrap = document.querySelector('.canvas-wrap');
const nInput = document.getElementById('nInput');
const wInput = document.getElementById('wInput');
const cInput = document.getElementById('cInput');
const plotButton = document.getElementById('plotButton');
const plotModeToggle = document.getElementById('plotModeToggle');
const plotModeLabelNumber = document.getElementById('plotModeLabelNumber');
const plotModeLabelColor = document.getElementById('plotModeLabelColor');
const statusText = document.getElementById('status');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingN = document.querySelector('[data-loading-n]');
const loadingW = document.querySelector('[data-loading-w]');
const loadingC = document.querySelector('[data-loading-c]');
const kSlider = document.getElementById('kSlider');
const kSliderValue = document.getElementById('kSliderValue');
const kInput = document.getElementById('kInput');
const playButton = document.getElementById('playButton');
const pauseButton = document.getElementById('pauseButton');
const animationCounter = document.getElementById('animationCounter');
const speedSlider = document.getElementById('speedSlider');
const speedValue = document.getElementById('speedValue');
const viewAllButton = document.getElementById('viewAllButton');
const colorPreviewsWrapper = document.getElementById('colorPreviewsWrapper');
const downloadPngBtn = document.getElementById('downloadPngBtn');
const downloadCsvBtn = document.getElementById('downloadCsvBtn');
const resetAxisBtn = document.getElementById('resetAxisBtn');
const zoomInBtn = document.getElementById('zoomInBtn');
const zoomOutBtn = document.getElementById('zoomOutBtn');
const boxZoomBtn = document.getElementById('boxZoomBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const appElement = document.querySelector('.app');
const presetGallery = document.getElementById('presetGallery');
const presetGalleryToggle = document.getElementById('presetGalleryToggle');
const presetGalleryPanel = document.getElementById('presetGalleryPanel');
const presetGalleryClose = document.getElementById('presetGalleryClose');
const presetGalleryGrid = document.getElementById('presetGalleryGrid');

const galleryPresets = [
  { n: 16383, w: 2, c: 3 },
  { n: 19565, w: 171, c: 5 },
  { n: 29070, w: 1189, c: 3 },
  { n: 30030, w: 1693, c: 5 },
  { n: 37367, w: 608, c: 11 },
  { n: 44161, w: 608, c: 13 },
  { n: 51319, w: 27, c: 73 },
  { n: 51319, w: 138, c: 19 },
  { n: 51319, w: 430, c: 37 },
  { n: 52059, w: 766, c: 7 },
  { n: 62160, w: 319, c: 3 },
  { n: 66005, w: 613, c: 43 },
  { n: 68913, w: 88, c: 3 },
  { n: 70091, w: 3447, c: 17 },
  { n: 70091, w: 21792, c: 7 },
  { n: 82677, w: 8147, c: 21 },
  { n: 91205, w: 1322, c: 37 },
  { n: 91205, w: 2337, c: 17 },
  { n: 91205, w: 39626, c: 5 },
  { n: 95095, w: 626, c: 5 },
  { n: 100000, w: 45807, c: 8 },
  { n: 185925, w: 766, c: 25 },
  { n: 245820, w: 4609, c: 12 },
  { n: 255255, w: 254, c: 7 },
  { n: 273615, w: 184747, c: 51 },
  { n: 328549, w: 6077, c: 13 },
  { n: 328549, w: 9247, c: 127 },
  { n: 352655, w: 54184, c: 5 },
  { n: 357193, w: 8862, c: 113 },
  { n: 405557, w: 5507, c: 113 },
  { n: 455175, w: 3599, c: 289 },
  { n: 477493, w: 2547, c: 31 },
  { n: 478125, w: 3124, c: 9 },
  { n: 988113, w: 710216, c: 211 },
  { n: 1000000, w: 45807, c: 8 },
  { n: 1432479, w: 1463, c: 73 },
  { n: 1481151, w: 54184, c: 21 },
  { n: 6467729, w: 6085605, c: 401 },
  { n: 10000000, w: 45807, c: 32 }
];

const { plot: plotState, selection, viewport, interaction, animation } = state;
const { boxZoom } = interaction;

let presetCards = []; // the gallery's card elements, filled by initPresetGallery

function setPresetGalleryOpen(isOpen) {
  presetGalleryPanel.hidden = !isOpen;
  presetGalleryToggle.setAttribute('aria-expanded', String(isOpen));
  canvasWrap.classList.toggle('is-preset-gallery-open', isOpen);

  if (isOpen) {
    presetGalleryClose.focus();
  }
}

function syncPresetSelection(n, w, c) {
  presetCards.forEach((card) => {
    const isActive = Number(card.dataset.n) === n
      && Number(card.dataset.w) === w
      && Number(card.dataset.c) === c;
    card.classList.toggle('is-active', isActive);
    card.setAttribute('aria-pressed', String(isActive));
  });
}

function initPresetGallery() {
  const fragment = document.createDocumentFragment();

  galleryPresets.forEach((preset) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'preset-card';
    card.dataset.n = preset.n;
    card.dataset.w = preset.w;
    card.dataset.c = preset.c;
    card.setAttribute('aria-pressed', 'false');
    card.setAttribute('aria-label', `Render n ${preset.n}, omega ${preset.w}, with ${preset.c} colors`);

    const imageWrap = document.createElement('span');
    imageWrap.className = 'preset-card-image';

    const image = document.createElement('img');
    image.src = `images/gaussian-period-n${preset.n}-w${preset.w}-c${preset.c}.png`;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    imageWrap.appendChild(image);

    if (preset.n >= 1000000) {
      const badge = document.createElement('span');
      badge.className = 'preset-card-badge';
      badge.textContent = 'Large';
      imageWrap.appendChild(badge);
    }

    const copy = document.createElement('span');
    copy.className = 'preset-card-copy';

    const title = document.createElement('span');
    title.className = 'preset-card-title';
    title.textContent = `n=${preset.n}`;

    const meta = document.createElement('span');
    meta.className = 'preset-card-meta';
    meta.textContent = `omega=${preset.w}  /  colors=${preset.c}`;

    copy.append(title, meta);
    card.append(imageWrap, copy);
    fragment.appendChild(card);
  });

  presetGalleryGrid.appendChild(fragment);
  presetCards = Array.from(presetGalleryGrid.querySelectorAll('.preset-card'));
}

function syncPlotModeUI() {
  const isColorClassMode = plotState.mode === 'colorClass';

  plotModeToggle.dataset.mode = plotState.mode;
  plotModeToggle.setAttribute('aria-checked', isColorClassMode ? 'true' : 'false');
  plotModeLabelNumber.classList.toggle('active', !isColorClassMode);
  plotModeLabelColor.classList.toggle('active', isColorClassMode);
}

function setPlotMode(plotMode, redraw = true) {
  setPlotModeState(state, plotMode);
  syncPlotModeUI();

  if (redraw && plotState.points.length > 0) {
    requestDraw(drawWrapped);
  }
}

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

// Build the color strip for the plot on screen and select the given color
// indices (indices outside 0..colorCount-1 are dropped). Does not touch the
// URL: the caller writes it.
function generateColorPreviews(selectedColors = []) {
  const { colorCount, points, palette } = plotState;
  colorPreviewsWrapper.innerHTML = '';
  setSelectedColors(state, selectedColors);

  const previewSize = 80;
  const canvasScale = 2;

  // Add start divider
  const startDivider = document.createElement('div');
  startDivider.className = 'color-preview-divider';
  colorPreviewsWrapper.appendChild(startDivider);

  for (let colorIdx = 0; colorIdx < colorCount; colorIdx++) {
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = previewSize * canvasScale;
    previewCanvas.height = previewSize * canvasScale;
    previewCanvas.className = 'color-preview-canvas';

    const ctx = previewCanvas.getContext('2d');
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, previewSize * canvasScale, previewSize * canvasScale);

    let maxAbs = 0;
    const colorPoints = points.filter(p => getColorClass(p, colorCount) === colorIdx);

    if (colorPoints.length > 0) {
      for (const p of colorPoints) {
        const a = Math.hypot(p.real, p.imag);
        if (a > maxAbs) maxAbs = a;
      }
      if (maxAbs === 0) maxAbs = 1;

      const scale = 0.35 * previewSize / maxAbs;
      const centerX = (previewSize / 2) * canvasScale;
      const centerY = (previewSize / 2) * canvasScale;
      const radius = Math.max(1.5, Math.min(4, scale / 25));

      ctx.fillStyle = palette[colorIdx];
      for (const p of colorPoints) {
        const wx = centerX + p.real * scale;
        const wy = centerY - p.imag * scale;
        ctx.beginPath();
        ctx.arc(wx, wy, radius, 0, 2 * Math.PI);
        ctx.fill();
      }
    }

    const item = document.createElement('div');
    item.className = 'color-preview-item';
    item.dataset.colorIndex = colorIdx;

    previewCanvas.style.cursor = 'pointer';
    previewCanvas.style.width = previewSize + 'px';
    previewCanvas.style.height = previewSize + 'px';

    const label = document.createElement('div');
    label.className = 'color-preview-label';
    label.textContent = `Color ${colorIdx}`;

    item.appendChild(previewCanvas);
    item.appendChild(label);

    item.addEventListener('click', event => toggleColorGroup(colorIdx, event));
    colorPreviewsWrapper.appendChild(item);

    if (colorIdx < colorCount - 1) {
      const divider = document.createElement('div');
      divider.className = 'color-preview-divider';
      colorPreviewsWrapper.appendChild(divider);
    }
  }

  // Add end divider
  const endDivider = document.createElement('div');
  endDivider.className = 'color-preview-divider';
  colorPreviewsWrapper.appendChild(endDivider);

  if (selection.colors.size > 0) {
    updateColorPreviewUI();
  }
}

function toggleColorGroup(colorIdx, event = null) {
  const selected = selection.colors;
  const isMultiSelectIntent = Boolean(
    event && (event.metaKey || event.ctrlKey || event.shiftKey)
  );

  if (!isMultiSelectIntent) {
    const isOnlySelectedColor =
      selected.size === 1 && selected.has(colorIdx);

    selected.clear();
    if (!isOnlySelectedColor) {
      selected.add(colorIdx);
    }
    selectionChanged();
    return;
  }

  if (selected.has(colorIdx)) {
    selected.delete(colorIdx);
  } else {
    selected.add(colorIdx);
  }
  selectionChanged();
}

function navigateColorGroups(direction) {
  const selected = selection.colors;
  if (selected.size === 0) return;

  const currentColor = Array.from(selected)[0];
  const colorCount = plotState.colorCount;

  let nextColor;
  if (direction === 'left') {
    nextColor = (currentColor - 1 + colorCount) % colorCount;
  } else {
    nextColor = (currentColor + 1) % colorCount;
  }

  selected.clear();
  selected.add(nextColor);
  selectionChanged();

  const previewItem = colorPreviewsWrapper.querySelector(`[data-color-index="${nextColor}"]`);
  if (previewItem) {
    previewItem.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

// Write the view on screen to the URL as a new history entry (or rewrite the
// current one), so Back returns to the view before it.
function saveView({ replace = false } = {}) {
  if (!plotState.current) return;
  const { n, w, c } = plotState.current;
  writeUrl({ n, w, c, selectedColors: Array.from(selection.colors) }, { replace });
}

// The user changed the color selection: show it and make it a Back step.
function selectionChanged() {
  updateColorPreviewUI();
  saveView();
}

// Show the current selection on the strip and canvas. Does not touch the URL.
function updateColorPreviewUI() {
  const items = colorPreviewsWrapper.querySelectorAll('.color-preview-item');
  items.forEach((item, idx) => {
    if (selection.colors.has(idx)) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  requestDraw(drawWrapped);
}

function drawWrapped() {
  draw(state);
  if (boxZoom.rect) {
    drawBoxZoomRect(boxZoom.rect);
  }
}

// Firefox and Safari may still be reading the blob when click() returns, so the
// object URL is revoked only after a delay.
const DOWNLOAD_REVOKE_DELAY_MS = 10_000;

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_REVOKE_DELAY_MS);
}

function downloadFilename(savedState, extension) {
  return savedState
    ? `gaussian-period-n${savedState.n}-w${savedState.w}-c${savedState.c}.${extension}`
    : `gaussian-period.${extension}`;
}

function downloadImage() {
  const savedState = plotState.current;
  canvas.toBlob(blob => {
    if (!blob) {
      statusText.textContent = 'Could not create the PNG image.';
      return;
    }
    downloadBlob(blob, downloadFilename(savedState, 'png'));
  }, 'image/png');
}

function downloadCSV() {
  const savedState = plotState.current;
  if (!savedState || !plotState.points.length) {
    statusText.textContent = 'No data to download. Plot first.';
    return;
  }

  const rows = [['k', 'Real Part', 'Imaginary Part', 'Color']];
  const showAll = selection.colors.size === 0;
  const pointsToExport = plotState.orderedPoints.length ? plotState.orderedPoints : plotState.points;

  for (const p of pointsToExport) {
    const color = getColorClass(p, plotState.colorCount);

    // Only include points if showing all colors or if this color is selected
    if (!showAll && !selection.colors.has(color)) continue;

    rows.push([
      p.k,
      p.real.toFixed(10),
      p.imag.toFixed(10),
      color
    ]);
  }

  const csv = rows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv' }), downloadFilename(savedState, 'csv'));
}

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

    kInput.value = '';
    kSlider.max = n - 1;
    kSlider.value = 0;
    kSlider.disabled = false;
    kSliderValue.textContent = '0';
    playButton.style.display = 'block';
    pauseButton.style.display = 'none';
    animationCounter.style.display = 'none';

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

// Animation loop for plotting points sequentially
function animationFrame(timestamp) {
  animation.frameId = null;
  if (!animation.isPlaying) return;

  if (animation.startTime === null) {
    animation.startTime = timestamp - (animation.elapsedTime || 0);
  }

  const elapsed = timestamp - animation.startTime;
  const pointDuration = 1000 / (animation.pointsPerSecond * animation.speed);
  const newK = Math.floor(elapsed / pointDuration) + 1;

  if (newK >= plotState.points.length) {
    resetAnimationState(state);
    animation.k = plotState.points.length; // finished: the next Play starts over
    playButton.style.display = 'block';
    pauseButton.style.display = 'none';
    animationCounter.style.display = 'none';
    requestDraw(drawWrapped);
    return;
  }

  animation.k = newK;
  animation.lastFrameTime = timestamp;
  animationCounter.textContent = `${newK}/${plotState.points.length}`;
  requestDraw(drawWrapped);
  animation.frameId = requestAnimationFrame(animationFrame);
}

// Start/resume animation
function startAnimation() {
  if (plotState.points.length === 0) {
    statusText.textContent = 'Plot points first.';
    return;
  }

  // If animation finished, reset to beginning
  if (animation.k >= plotState.points.length) {
    resetAnimationState(state);
  } else {
    // Resume from pause - just reset start time, keep the elapsed time
    cancelAnimationLoop(state);
    animation.startTime = null;
  }

  animation.isPlaying = true;
  playButton.style.display = 'none';
  pauseButton.style.display = 'block';
  animationCounter.style.display = 'block';
  animation.frameId = requestAnimationFrame(animationFrame);
}

// Pause animation
function pauseAnimation() {
  cancelAnimationLoop(state);
  animation.isPlaying = false;
  playButton.style.display = 'block';
  pauseButton.style.display = 'none';
  animationCounter.style.display = 'none';

  // Store the elapsed time (calculated from the last animation frame's timestamp)
  if (animation.lastFrameTime !== null && animation.startTime !== null) {
    animation.elapsedTime = animation.lastFrameTime - animation.startTime;
  }

  // Redraw to show only points up to current animation index
  requestDraw(drawWrapped);
}

// Reset animation
function resetAnimation() {
  resetAnimationState(state);
  playButton.style.display = 'block';
  pauseButton.style.display = 'none';
  animationCounter.style.display = 'none';
  requestDraw(drawWrapped);
}

// Track a specific k point on the plot and display its coordinates
function trackKPoint() {
  if (plotState.points.length === 0) {
    statusText.textContent = 'No points to track. Plot first.';
    return;
  }

  const raw = kInput.value.trim();
  if (!raw) {
    plotState.trackedK = null;
    requestDraw(drawWrapped);
    return;
  }

  let k;
  try {
    k = evaluateExpression(raw);
  } catch (err) {
    statusText.textContent = `Error in k: ${err.message}`;
    plotState.trackedK = null;
    requestDraw(drawWrapped);
    return;
  }

  if (!Number.isInteger(k) || k < 0 || k >= plotState.points.length) {
    statusText.textContent = `k must be an integer from 0 to ${plotState.points.length - 1}`;
    plotState.trackedK = null;
    requestDraw(drawWrapped);
    return;
  }

  plotState.trackedK = k;
  const point = plotState.points[k];
  statusText.textContent = `k=${k}: Re ≈ ${point.real.toFixed(6)}, Im ≈ ${point.imag.toFixed(6)}`;
  requestDraw(drawWrapped);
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

function resetAxis() {
  resetViewport(viewport);
  requestDraw(drawWrapped);
}

// Zoom by a factor, keeping the canvas center fixed (zoomAt applies the limits)
function zoomAtCenter(factor) {
  zoomAt(viewport, viewport.canvasW / 2, viewport.canvasH / 2, viewport.zoomFactor * factor);
  requestDraw(drawWrapped);
}

function zoomIn() {
  zoomAtCenter(1.5);
}

function zoomOut() {
  zoomAtCenter(1 / 1.5);
}

function toggleBoxZoomMode() {
  boxZoom.active = !boxZoom.active;
  boxZoomBtn.classList.toggle('active', boxZoom.active);
  canvas.style.cursor = boxZoom.active ? 'crosshair' : 'default';
}

function toggleFullscreen() {
  const isFullscreen = appElement.classList.toggle('fullscreen');
  document.body.classList.toggle('visualizer-fullscreen', isFullscreen);
  fullscreenBtn.classList.toggle('active', isFullscreen);

  // Trigger resize event to update canvas
  window.dispatchEvent(new Event('resize'));
}

function isEditableTarget(el) {
  return el instanceof Element
    && (el.matches('input, textarea, select') || el.isContentEditable);
}

function setupEventListeners() {
  plotButton.addEventListener('click', () => plot());
  presetGalleryToggle.addEventListener('click', () => {
    setPresetGalleryOpen(presetGalleryPanel.hidden);
  });
  presetGalleryClose.addEventListener('click', () => {
    setPresetGalleryOpen(false);
    presetGalleryToggle.focus();
  });
  presetGalleryGrid.addEventListener('click', (event) => {
    const card = event.target.closest('.preset-card');
    if (!card) return;

    nInput.value = card.dataset.n;
    wInput.value = card.dataset.w;
    cInput.value = card.dataset.c;
    selection.colors.clear();
    resetViewport(viewport);
    setPresetGalleryOpen(false);
    presetGalleryToggle.focus();
    plot();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!presetGalleryPanel.hidden
      && !presetGallery.contains(event.target)
      && !presetGalleryToggle.contains(event.target)) {
      setPresetGalleryOpen(false);
    }
  });
  plotModeToggle.addEventListener('click', () => {
    const nextMode = plotState.mode === 'number' ? 'colorClass' : 'number';
    setPlotMode(nextMode);
  });
  plotModeLabelNumber.addEventListener('click', () => setPlotMode('number'));
  plotModeLabelColor.addEventListener('click', () => setPlotMode('colorClass'));

  downloadPngBtn.addEventListener('click', downloadImage);
  downloadCsvBtn.addEventListener('click', downloadCSV);
  resetAxisBtn.addEventListener('click', resetAxis);
  zoomInBtn.addEventListener('click', zoomIn);
  zoomOutBtn.addEventListener('click', zoomOut);
  boxZoomBtn.addEventListener('click', toggleBoxZoomMode);

  document.getElementById('gridlineBtn').addEventListener('click', () => {
    viewport.showGridlines = !viewport.showGridlines;
    const btn = document.getElementById('gridlineBtn');
    btn.classList.toggle('active', viewport.showGridlines);
    requestDraw(drawWrapped);
  });

  fullscreenBtn.addEventListener('click', toggleFullscreen);

  playButton.addEventListener('dblclick', resetAnimation);

  // Box zoom event listeners
  canvas.addEventListener('mousedown', (e) => {
    if (!boxZoom.active) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    boxZoom.start = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, true);

  canvas.addEventListener('mousemove', (e) => {
    if (!boxZoom.active || !boxZoom.start) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    const current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    boxZoom.rect = {
      x: Math.min(boxZoom.start.x, current.x),
      y: Math.min(boxZoom.start.y, current.y),
      width: Math.abs(current.x - boxZoom.start.x),
      height: Math.abs(current.y - boxZoom.start.y)
    };
    requestDraw(drawWrapped);
  }, true);

  // On window, so a release outside the canvas also ends the selection. Every
  // release clears the start point, including a click with no drag: otherwise
  // the box would keep following the cursor with no button held.
  window.addEventListener('mouseup', (e) => {
    if (!boxZoom.active || !boxZoom.start) return;
    e.preventDefault();

    const box = boxZoom.rect;
    boxZoom.start = null;
    boxZoom.rect = null;

    if (box && box.width > 5 && box.height > 5) {
      // Zoom to fit the box, keeping its center fixed, then move that center
      // to the canvas center. zoomAt applies the zoom limits.
      const fit = Math.min(viewport.canvasW / box.width, viewport.canvasH / box.height) * 0.9;
      const boxCenterX = box.x + box.width / 2;
      const boxCenterY = box.y + box.height / 2;
      zoomAt(viewport, boxCenterX, boxCenterY, viewport.zoomFactor * fit);
      viewport.panX += viewport.canvasW / 2 - boxCenterX;
      viewport.panY += viewport.canvasH / 2 - boxCenterY;
    }

    requestDraw(drawWrapped);
  });

  viewAllButton.addEventListener('click', () => {
    selection.colors.clear();
    selectionChanged();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!presetGalleryPanel.hidden) {
        e.preventDefault();
        setPresetGalleryOpen(false);
        presetGalleryToggle.focus();
      } else if (appElement.classList.contains('fullscreen')) {
        e.preventDefault();
        toggleFullscreen();
      } else if (selection.colors.size > 0) {
        e.preventDefault();
        selection.colors.clear();
        selectionChanged();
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


  // Debounce k input to avoid tracking on every keystroke
  kInput.addEventListener('input', () => {
    const raw = kInput.value.trim();
    if (raw && !isNaN(raw)) {
      const k = parseInt(raw);
      if (k >= 0 && k <= parseInt(kSlider.max)) {
        kSlider.value = k;
        kSliderValue.textContent = k;
      }
    } else if (!raw) {
      kSlider.value = 0;
      kSliderValue.textContent = '(empty)';
    }
    clearTimeout(interaction.kTrackTimer);
    interaction.kTrackTimer = setTimeout(trackKPoint, 200);
  });

  kSlider.addEventListener('input', () => {
    const k = parseInt(kSlider.value);
    kInput.value = k;
    kSliderValue.textContent = k;
    if (plotState.points.length === 0) return;
    if (k >= 0 && k < plotState.points.length) {
      plotState.trackedK = k;
      const point = plotState.points[k];
      statusText.textContent = `k=${k}: Re ≈ ${point.real.toFixed(6)}, Im ≈ ${point.imag.toFixed(6)}`;
      requestDraw(drawWrapped);
    }
  });

  playButton.addEventListener('click', startAnimation);
  pauseButton.addEventListener('click', pauseAnimation);

  speedSlider.addEventListener('input', () => {
    const speed = parseFloat(speedSlider.value);
    animation.speed = speed;
    speedValue.textContent = speed.toFixed(1) + 'x';

    // Adjust animation timing to continue smoothly from current position
    if (animation.isPlaying && animation.startTime !== null) {
      const now = animation.lastFrameTime || performance.now();
      const pointDuration = 1000 / (animation.pointsPerSecond * speed);
      animation.startTime = now - (animation.k - 1) * pointDuration;
    }
  });

  // Show hover tooltip with point info using spatial hash grid query
  canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const nearest = getHoverPoint(mx, my, state);

    if (!nearest) {
      tooltip.style.display = 'none';
      return;
    }

    tooltip.style.display = 'block';
    tooltip.style.left = `${mx + 12}px`;
    tooltip.style.top = `${my + 12}px`;
    tooltip.textContent =
      `k = ${nearest.k}\ncolor = ${nearest.color}\n` +
      `Re ≈ ${nearest.real.toFixed(5)}\nIm ≈ ${nearest.imag.toFixed(5)}`;
  });

  canvas.addEventListener('mouseleave', () => {
    tooltip.style.display = 'none';
  });

  // Back/Forward: show the entry's view without adding history. Same n and w:
  // recolor in place (c and selection); otherwise recompute. A computation
  // still running belongs to another entry: stop it before comparing.
  window.addEventListener('popstate', () => {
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
  setPlotMode(plotState.mode, false);
  initPresetGallery();
  setupEventListeners();
  plot({ url: 'replace', selectedColors: urlSelectedColors });
}

initialize();

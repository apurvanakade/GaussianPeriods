// Main orchestration: imports modules and wires event flow
// Delegates computation to worker, rendering to canvas, and state to central store

import { evaluateExpression } from './modules/expression.js';
import { state, resetAnimationState, cancelAnimationLoop } from './modules/state.js';
import { gcd, modInverse, countDistinctPoints } from './modules/math-utils.js';
import { buildPalette, buildContrastingClassOrder, getColorClass } from './modules/color-utils.js';
import { zoomAt, resetViewport } from './modules/viewport.js';
import { draw, syncCanvasSize, getCanvasElement } from './modules/canvas-renderer.js';
import { getHoverPoint } from './modules/canvas-renderer.js';
import { computeAsync } from './modules/worker-manager.js';
import {
  getParamsFromUrl,
  updateUrl,
  loadParamsFromUrl,
  buildStatusText,
  updateColorFilterOptions,
  getSelectedColors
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
import { RECOLOR_HISTORY_MERGE_MS } from './modules/config.js';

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

let boxZoomMode = false;
let boxZoomStart = null;
let boxZoomRect = null;

let colorPalette = [];
let selectedColorGroups = new Set(); // Contains indices of selected color groups
let presetCards = [];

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

function buildOrderedPoints(points, colorCount, plotMode) {
  if (plotMode !== 'colorClass' || points.length === 0) {
    return points;
  }

  const buckets = Array.from({ length: colorCount }, () => []);
  for (const point of points) {
    buckets[getColorClass(point, colorCount)].push(point);
  }

  const orderedPoints = new Array(points.length);
  let orderedIndex = 0;

  for (const classIndex of buildContrastingClassOrder(colorCount)) {
    const bucket = buckets[classIndex];
    for (const point of bucket) {
      orderedPoints[orderedIndex++] = point;
    }
  }

  return orderedPoints;
}

function syncPlotModeUI() {
  const isColorClassMode = state.plotMode === 'colorClass';

  plotModeToggle.dataset.mode = state.plotMode;
  plotModeToggle.setAttribute('aria-checked', isColorClassMode ? 'true' : 'false');
  plotModeLabelNumber.classList.toggle('active', !isColorClassMode);
  plotModeLabelColor.classList.toggle('active', isColorClassMode);
}

function setPlotMode(plotMode, redraw = true) {
  state.plotMode = plotMode;
  state.orderedPoints = buildOrderedPoints(state.points, state.colorCount, plotMode);
  syncPlotModeUI();

  if (state.current) {
    state.current.plotMode = plotMode;
  }

  if (redraw && state.points.length > 0) {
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

// Build the color strip and select the given color indices (indices outside
// 0..colorCount-1 are dropped). Does not touch the URL: the caller writes it.
function generateColorPreviews(colorCount, points, colorPalette, selectedColors = []) {
  colorPreviewsWrapper.innerHTML = '';
  selectedColorGroups = new Set(
    selectedColors.filter(i => Number.isInteger(i) && i >= 0 && i < colorCount)
  );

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

      ctx.fillStyle = colorPalette[colorIdx];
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

  if (selectedColorGroups.size > 0) {
    updateColorPreviewUI({ syncUrl: false });
  }
}

function toggleColorGroup(colorIdx, event = null) {
  const isMultiSelectIntent = Boolean(
    event && (event.metaKey || event.ctrlKey || event.shiftKey)
  );

  if (!isMultiSelectIntent) {
    const isOnlySelectedColor =
      selectedColorGroups.size === 1 && selectedColorGroups.has(colorIdx);

    selectedColorGroups.clear();
    if (!isOnlySelectedColor) {
      selectedColorGroups.add(colorIdx);
    }
    updateColorPreviewUI();
    return;
  }

  if (selectedColorGroups.has(colorIdx)) {
    selectedColorGroups.delete(colorIdx);
  } else {
    selectedColorGroups.add(colorIdx);
  }
  updateColorPreviewUI();
}

function navigateColorGroups(direction) {
  if (selectedColorGroups.size === 0) return;

  const currentColor = Array.from(selectedColorGroups)[0];
  const colorCount = state.colorCount;

  let nextColor;
  if (direction === 'left') {
    nextColor = (currentColor - 1 + colorCount) % colorCount;
  } else {
    nextColor = (currentColor + 1) % colorCount;
  }

  selectedColorGroups.clear();
  selectedColorGroups.add(nextColor);
  updateColorPreviewUI();

  const previewItem = colorPreviewsWrapper.querySelector(`[data-color-index="${nextColor}"]`);
  if (previewItem) {
    previewItem.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

// syncUrl: rewrite the current history entry's selected=. Off while plot() or a
// recolor builds the strip, since they write the URL themselves afterwards.
function updateColorPreviewUI({ syncUrl = true } = {}) {
  const items = colorPreviewsWrapper.querySelectorAll('.color-preview-item');
  items.forEach((item, idx) => {
    if (selectedColorGroups.has(idx)) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  const filteredSet = new Set(selectedColorGroups);
  requestDraw(() => {
    const filteredSelected = filteredSet.size === 0 ? new Set() : filteredSet;
    draw(state, colorPalette, filteredSelected);
  });

  // Update URL with selected colors
  if (syncUrl && state.current) {
    const { n, w, c } = state.current;
    updateUrl(n, w, c, Array.from(selectedColorGroups), 'replace');
  }
}

function drawWrapped() {
  draw(state, colorPalette, selectedColorGroups);
  if (boxZoomRect) {
    drawBoxZoomRect(boxZoomRect);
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
  const savedState = state.current;
  canvas.toBlob(blob => {
    if (!blob) {
      statusText.textContent = 'Could not create the PNG image.';
      return;
    }
    downloadBlob(blob, downloadFilename(savedState, 'png'));
  }, 'image/png');
}

function downloadCSV() {
  const savedState = state.current;
  if (!savedState || !state.points.length) {
    statusText.textContent = 'No data to download. Plot first.';
    return;
  }

  const rows = [['k', 'Real Part', 'Imaginary Part', 'Color']];
  const showAll = selectedColorGroups.size === 0;
  const pointsToExport = state.orderedPoints.length ? state.orderedPoints : state.points;

  for (const p of pointsToExport) {
    const color = getColorClass(p, state.colorCount);

    // Only include points if showing all colors or if this color is selected
    if (!showAll && !selectedColorGroups.has(color)) continue;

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
// history: 'push' adds a browser history entry, 'replace' rewrites the current
// one (first load), 'none' leaves history alone (Back/Forward).
// selectedColors: color indices to select once the plot is drawn.
function plot({ history = 'push', selectedColors = [] } = {}) {
  // A recolor still waiting on its debounce would overwrite this plot's status message.
  clearTimeout(state.recolorTimer);
  // A later recolor starts its own history entry instead of rewriting this plot's.
  lastRecolorAt = null;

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

    state.colorCount = c;
    state.points = pts;
    state.trackedK = null;
    resetAnimationState(state);
    colorPalette = buildPalette(c);
    setPlotMode(state.plotMode, false);

    kInput.value = '';
    kSlider.max = n - 1;
    kSlider.value = 0;
    kSlider.disabled = false;
    kSliderValue.textContent = '0';
    playButton.style.display = 'block';
    pauseButton.style.display = 'none';
    animationCounter.style.display = 'none';

    // Build the strip first: it settles the selection that goes into the URL.
    generateColorPreviews(c, pts, colorPalette, selectedColors);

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
      computeTime,
      selectedColors: Array.from(selectedColorGroups),
      plotMode: state.plotMode
    };

    state.current = newState;
    if (history !== 'none') {
      updateUrl(n, w, c, newState.selectedColors, history);
    }
    statusText.textContent = buildStatusText(newState);
    requestDraw(drawWrapped);
  });
}

// Animation loop for plotting points sequentially
function animationFrame(timestamp) {
  state.animationFrameId = null;
  if (!state.isAnimating) return;

  if (state.animationStartTime === null) {
    state.animationStartTime = timestamp - (state.animationElapsedTime || 0);
  }

  const elapsed = timestamp - state.animationStartTime;
  const pointDuration = 1000 / (state.pointsPerSecond * state.animationSpeed);
  const newK = Math.floor(elapsed / pointDuration) + 1;

  if (newK >= state.points.length) {
    resetAnimationState(state);
    state.animationK = state.points.length; // finished: the next Play starts over
    playButton.style.display = 'block';
    pauseButton.style.display = 'none';
    animationCounter.style.display = 'none';
    requestDraw(drawWrapped);
    return;
  }

  state.animationK = newK;
  state.lastAnimationFrameTime = timestamp;
  animationCounter.textContent = `${newK}/${state.points.length}`;
  requestDraw(drawWrapped);
  state.animationFrameId = requestAnimationFrame(animationFrame);
}

// Start/resume animation
function startAnimation() {
  if (state.points.length === 0) {
    statusText.textContent = 'Plot points first.';
    return;
  }

  // If animation finished, reset to beginning
  if (state.animationK >= state.points.length) {
    resetAnimationState(state);
  } else {
    // Resume from pause - just reset start time, keep the elapsed time
    cancelAnimationLoop(state);
    state.animationStartTime = null;
  }

  state.isAnimating = true;
  playButton.style.display = 'none';
  pauseButton.style.display = 'block';
  animationCounter.style.display = 'block';
  state.animationFrameId = requestAnimationFrame(animationFrame);
}

// Pause animation
function pauseAnimation() {
  cancelAnimationLoop(state);
  state.isAnimating = false;
  playButton.style.display = 'block';
  pauseButton.style.display = 'none';
  animationCounter.style.display = 'none';

  // Store the elapsed time (calculated from the last animation frame's timestamp)
  if (state.lastAnimationFrameTime !== null && state.animationStartTime !== null) {
    state.animationElapsedTime = state.lastAnimationFrameTime - state.animationStartTime;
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
  if (state.points.length === 0) {
    statusText.textContent = 'No points to track. Plot first.';
    return;
  }

  const raw = kInput.value.trim();
  if (!raw) {
    state.trackedK = null;
    requestDraw(drawWrapped);
    return;
  }

  let k;
  try {
    k = evaluateExpression(raw);
  } catch (err) {
    statusText.textContent = `Error in k: ${err.message}`;
    state.trackedK = null;
    requestDraw(drawWrapped);
    return;
  }

  if (!Number.isInteger(k) || k < 0 || k >= state.points.length) {
    statusText.textContent = `k must be an integer from 0 to ${state.points.length - 1}`;
    state.trackedK = null;
    requestDraw(drawWrapped);
    return;
  }

  state.trackedK = k;
  const point = state.points[k];
  statusText.textContent = `k=${k}: Re ≈ ${point.real.toFixed(6)}, Im ≈ ${point.imag.toFixed(6)}`;
  requestDraw(drawWrapped);
}

// When the last recolor that wrote a history entry ran (performance.now()), or
// null once a plot or Back/Forward has ended the merge window.
let lastRecolorAt = null;

// Change color count without recomputing points (called on color input change).
// A new color count is a new plot, like a new n or w, so it gets its own history
// entry and Back returns to the previous count. Recolors within
// RECOLOR_HISTORY_MERGE_MS of the previous one rewrite that entry instead.
function recolorCurrentPlot() {
  if (state.points.length === 0 || !state.current) return;

  const raw = cInput.value.trim();
  if (!raw) return;

  const newC = safeEvaluate(raw, 'colors');
  if (newC === null) return;

  const savedState = state.current;

  if (!validateRecolorInput(newC, savedState.n, statusText)) return;

  state.colorCount = newC;
  colorPalette = buildPalette(newC);
  setPlotMode(state.plotMode, false);

  savedState.c = newC;
  savedState.gcdColorsN = gcd(newC, savedState.n);
  savedState.gcdColorsOrder = gcd(newC, savedState.order);

  generateColorPreviews(newC, state.points, colorPalette);
  savedState.selectedColors = Array.from(selectedColorGroups);
  savedState.plotMode = state.plotMode;
  const now = performance.now();
  const merging = lastRecolorAt !== null && now - lastRecolorAt < RECOLOR_HISTORY_MERGE_MS;
  const done = updateUrl(savedState.n, savedState.w, newC, savedState.selectedColors, merging ? 'replace' : 'push');
  // Open (or extend) the window only once this run of recolors has its own
  // entry: a recolor that left the URL as it was must not let the next one
  // overwrite the entry it started from.
  if (merging || done === 'push') lastRecolorAt = now;
  statusText.textContent = buildStatusText(savedState);
  requestDraw(drawWrapped);
}

function resetAxis() {
  state.panX = 0;
  state.panY = 0;
  state.zoomFactor = 1;
  requestDraw(drawWrapped);
}

function autoscale() {
  if (state.points.length === 0) return;

  let minReal = Infinity, maxReal = -Infinity;
  let minImag = Infinity, maxImag = -Infinity;

  for (const p of state.points) {
    minReal = Math.min(minReal, p.real);
    maxReal = Math.max(maxReal, p.real);
    minImag = Math.min(minImag, p.imag);
    maxImag = Math.max(maxImag, p.imag);
  }

  const rangeReal = maxReal - minReal || 1;
  const rangeImag = maxImag - minImag || 1;
  const maxRange = Math.max(rangeReal, rangeImag);

  const canvasWidth = state.canvasW;
  const canvasHeight = state.canvasH;
  const zoomFactor = Math.min(canvasWidth, canvasHeight) / (maxRange * 2.5);

  state.zoomFactor = Math.max(0.1, Math.min(10, zoomFactor));
  state.panX = canvasWidth / 2 - ((minReal + maxReal) / 2) * state.zoomFactor;
  state.panY = canvasHeight / 2 + ((minImag + maxImag) / 2) * state.zoomFactor;

  requestDraw(drawWrapped);
}

// Zoom by a factor, keeping the canvas center fixed (zoomAt applies the limits)
function zoomAtCenter(factor) {
  zoomAt(state, state.canvasW / 2, state.canvasH / 2, state.zoomFactor * factor);
  requestDraw(drawWrapped);
}

function zoomIn() {
  zoomAtCenter(1.5);
}

function zoomOut() {
  zoomAtCenter(1 / 1.5);
}

function toggleBoxZoomMode() {
  boxZoomMode = !boxZoomMode;
  boxZoomBtn.classList.toggle('active', boxZoomMode);
  canvas.style.cursor = boxZoomMode ? 'crosshair' : 'default';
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
    selectedColorGroups.clear();
    resetViewport(state);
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
    const nextMode = state.plotMode === 'number' ? 'colorClass' : 'number';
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
    state.showGridlines = !state.showGridlines;
    const btn = document.getElementById('gridlineBtn');
    btn.classList.toggle('active', state.showGridlines);
    requestDraw(drawWrapped);
  });

  fullscreenBtn.addEventListener('click', toggleFullscreen);

  playButton.addEventListener('dblclick', resetAnimation);

  // Box zoom event listeners
  canvas.addEventListener('mousedown', (e) => {
    if (!boxZoomMode) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    boxZoomStart = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }, true);

  canvas.addEventListener('mousemove', (e) => {
    if (!boxZoomMode || !boxZoomStart) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    const current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    boxZoomRect = {
      x: Math.min(boxZoomStart.x, current.x),
      y: Math.min(boxZoomStart.y, current.y),
      width: Math.abs(current.x - boxZoomStart.x),
      height: Math.abs(current.y - boxZoomStart.y)
    };
    requestDraw(drawWrapped);
  }, true);

  // On window, so a release outside the canvas also ends the selection. Every
  // release clears the start point, including a click with no drag: otherwise
  // the box would keep following the cursor with no button held.
  window.addEventListener('mouseup', (e) => {
    if (!boxZoomMode || !boxZoomStart) return;
    e.preventDefault();

    const box = boxZoomRect;
    boxZoomStart = null;
    boxZoomRect = null;

    if (box && box.width > 5 && box.height > 5) {
      // Zoom to fit the box, keeping its center fixed, then move that center
      // to the canvas center. zoomAt applies the zoom limits.
      const fit = Math.min(state.canvasW / box.width, state.canvasH / box.height) * 0.9;
      const boxCenterX = box.x + box.width / 2;
      const boxCenterY = box.y + box.height / 2;
      zoomAt(state, boxCenterX, boxCenterY, state.zoomFactor * fit);
      state.panX += state.canvasW / 2 - boxCenterX;
      state.panY += state.canvasH / 2 - boxCenterY;
    }

    requestDraw(drawWrapped);
  });

  viewAllButton.addEventListener('click', () => {
    selectedColorGroups.clear();
    updateColorPreviewUI();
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
      } else if (selectedColorGroups.size > 0) {
        e.preventDefault();
        selectedColorGroups.clear();
        updateColorPreviewUI();
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      // Leave arrows to text fields, sliders and selects, and leave Alt+Arrow
      // (browser Back/Forward) and other modified arrows to the browser.
      if (selectedColorGroups.size === 0 || e.altKey || e.ctrlKey || e.metaKey) return;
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
    clearTimeout(state.recolorTimer);
    state.recolorTimer = setTimeout(recolorCurrentPlot, 300);
  });


  // Debounce k input to avoid tracking on every keystroke
  let kTrackTimer = null;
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
    clearTimeout(kTrackTimer);
    kTrackTimer = setTimeout(trackKPoint, 200);
  });

  kSlider.addEventListener('input', () => {
    const k = parseInt(kSlider.value);
    kInput.value = k;
    kSliderValue.textContent = k;
    if (state.points.length === 0) return;
    if (k >= 0 && k < state.points.length) {
      state.trackedK = k;
      const point = state.points[k];
      statusText.textContent = `k=${k}: Re ≈ ${point.real.toFixed(6)}, Im ≈ ${point.imag.toFixed(6)}`;
      requestDraw(drawWrapped);
    }
  });

  playButton.addEventListener('click', startAnimation);
  pauseButton.addEventListener('click', pauseAnimation);

  speedSlider.addEventListener('input', () => {
    const speed = parseFloat(speedSlider.value);
    state.animationSpeed = speed;
    speedValue.textContent = speed.toFixed(1) + 'x';

    // Adjust animation timing to continue smoothly from current position
    if (state.isAnimating && state.animationStartTime !== null) {
      const now = state.lastAnimationFrameTime || performance.now();
      const pointDuration = 1000 / (state.pointsPerSecond * speed);
      state.animationStartTime = now - (state.animationK - 1) * pointDuration;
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

  // Back/Forward: re-plot the entry's parameters and colors without touching history
  window.addEventListener('popstate', () => {
    loadParamsFromUrl(nInput, wInput, cInput);
    const { selectedColors } = getParamsFromUrl();
    plot({ history: 'none', selectedColors });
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
  syncCanvasSize(state);
  setPlotMode(state.plotMode, false);
  initPresetGallery();
  setupEventListeners();
  plot({ history: 'replace', selectedColors: urlSelectedColors });
}

initialize();

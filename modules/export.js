// Owns the downloads: the canvas as a PNG, the plot as a PNG on a white
// background (for printing), and the plot's points as a CSV (only the selected
// color classes, when some are selected).

import { state, pointCount } from './state.js';
import { getColorClass, buildPalette, LIGHT_EXPORT_PALETTE_VALUE } from './color-utils.js';
import { drawPlot } from './canvas-renderer.js';
import { createPointsLayer } from './points-layer.js';
import { BIG_PLOT_POINTS } from './config.js';
import { lightExportTheme } from './canvas-theme.js';

// Firefox and Safari may still be reading the blob when click() returns, so the
// object URL is revoked only after a delay.
const DOWNLOAD_REVOKE_DELAY_MS = 10_000;

let canvas;
let statusText;

// Attach the Download PNG, Download light PNG and Download CSV buttons; canvas
// is the plot's canvas.
export function initExport({ canvas: plotCanvas }) {
  canvas = plotCanvas;
  statusText = document.getElementById('status');
  document.getElementById('downloadPngBtn').addEventListener('click', () => downloadImage(false));
  document
    .getElementById('downloadLightPngBtn')
    .addEventListener('click', () => downloadImage(true));
  document.getElementById('downloadCsvBtn').addEventListener('click', downloadCSV);
}

// File name for a download of the plot with metadata plotInfo (state.plot.current),
// or a generic name when there is no plot; suffix goes before the extension.
export function downloadFilename(plotInfo, extension, suffix = '') {
  return plotInfo
    ? `gaussian-period-n${plotInfo.n}-w${plotInfo.w}-c${plotInfo.c}${suffix}.${extension}`
    : `gaussian-period${suffix}.${extension}`;
}

// The canvas a PNG download is made from. The dark one is the page's canvas
// itself (what is on screen). The light one is a new canvas from
// createCanvas(), the page's canvas's size and resolution, with the same view
// drawn on it (drawPlot) in theme's colors and the palette's hues at HSV
// value LIGHT_EXPORT_PALETTE_VALUE. A big plot's points are painted on one
// more canvas from createCanvas() (a points layer) on the way.
export function pngCanvas(light, { canvas: pageCanvas, createCanvas, state: appState, theme }) {
  if (!light) return pageCanvas;

  const out = createCanvas();
  out.width = pageCanvas.width;
  out.height = pageCanvas.height;
  const ctx = out.getContext('2d');
  const { dpr } = appState.viewport;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const palette = buildPalette(appState.plot.colorCount, LIGHT_EXPORT_PALETTE_VALUE);
  const layer =
    pointCount(appState.plot) > BIG_PLOT_POINTS ? createPointsLayer(createCanvas()) : null;
  drawPlot(ctx, appState, { theme, palette, layer });
  return out;
}

// CSV text of a plot's points (state.plot's orbitOf, reals, imags and colorCount): a
// header row, then one row per point in order of k (k, real part, imaginary
// part, color class), every cell quoted. An empty selectedColors keeps every
// point; otherwise only those classes.
export function buildCsv({ orbitOf, reals, imags, colorCount }, selectedColors) {
  const rows = [['k', 'Real Part', 'Imaginary Part', 'Color']];
  const showAll = selectedColors.size === 0;

  for (let k = 0; k < orbitOf.length; k++) {
    const color = getColorClass(k, colorCount);

    // Only include points if showing all colors or if this color is selected
    if (!showAll && !selectedColors.has(color)) continue;

    const orbit = orbitOf[k];
    rows.push([k, reals[orbit].toFixed(10), imags[orbit].toFixed(10), color]);
  }

  return rows.map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');
}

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

// light: on a white background (pngCanvas).
function downloadImage(light) {
  const plotInfo = state.plot.current;
  const source = pngCanvas(light, {
    canvas,
    createCanvas: () => document.createElement('canvas'),
    state,
    theme: light ? lightExportTheme() : null
  });
  source.toBlob((blob) => {
    if (!blob) {
      statusText.textContent = 'Could not create the PNG image.';
      return;
    }
    downloadBlob(blob, downloadFilename(plotInfo, 'png', light ? '-light' : ''));
  }, 'image/png');
}

// The points go out in order of k.
function downloadCSV() {
  const { plot, selection } = state;
  const plotInfo = plot.current;
  if (!plotInfo || !pointCount(plot)) {
    statusText.textContent = 'No data to download. Plot first.';
    return;
  }

  const csv = buildCsv(plot, selection.colors);
  downloadBlob(new Blob([csv], { type: 'text/csv' }), downloadFilename(plotInfo, 'csv'));
}

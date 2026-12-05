// Owns the downloads: the canvas as a PNG, and the plot's points as a CSV
// (only the selected color classes, when some are selected).

import { state } from './state.js';
import { getColorClass } from './color-utils.js';

// Firefox and Safari may still be reading the blob when click() returns, so the
// object URL is revoked only after a delay.
const DOWNLOAD_REVOKE_DELAY_MS = 10_000;

let canvas;
let statusText;

// Attach the Download PNG and Download CSV buttons; canvas is the plot's canvas.
export function initExport({ canvas: plotCanvas }) {
  canvas = plotCanvas;
  statusText = document.getElementById('status');
  document.getElementById('downloadPngBtn').addEventListener('click', downloadImage);
  document.getElementById('downloadCsvBtn').addEventListener('click', downloadCSV);
}

// File name for a download of the plot with metadata plotInfo (state.plot.current),
// or a generic name when there is no plot.
export function downloadFilename(plotInfo, extension) {
  return plotInfo
    ? `gaussian-period-n${plotInfo.n}-w${plotInfo.w}-c${plotInfo.c}.${extension}`
    : `gaussian-period.${extension}`;
}

// CSV text of the points with colorCount color classes: a header row, then one
// row per point (k, real part, imaginary part, color class), every cell quoted.
// An empty selectedColors keeps every point; otherwise only those classes.
export function buildCsv(points, colorCount, selectedColors) {
  const rows = [['k', 'Real Part', 'Imaginary Part', 'Color']];
  const showAll = selectedColors.size === 0;

  for (const p of points) {
    const color = getColorClass(p, colorCount);

    // Only include points if showing all colors or if this color is selected
    if (!showAll && !selectedColors.has(color)) continue;

    rows.push([
      p.k,
      p.real.toFixed(10),
      p.imag.toFixed(10),
      color
    ]);
  }

  return rows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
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

function downloadImage() {
  const plotInfo = state.plot.current;
  canvas.toBlob(blob => {
    if (!blob) {
      statusText.textContent = 'Could not create the PNG image.';
      return;
    }
    downloadBlob(blob, downloadFilename(plotInfo, 'png'));
  }, 'image/png');
}

// The points go out in drawing order (by k, or grouped by color class).
function downloadCSV() {
  const { plot, selection } = state;
  const plotInfo = plot.current;
  if (!plotInfo || !plot.points.length) {
    statusText.textContent = 'No data to download. Plot first.';
    return;
  }

  const points = plot.orderedPoints.length ? plot.orderedPoints : plot.points;
  const csv = buildCsv(points, plot.colorCount, selection.colors);
  downloadBlob(new Blob([csv], { type: 'text/csv' }), downloadFilename(plotInfo, 'csv'));
}

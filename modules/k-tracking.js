// Owns "Track k": the k input and slider, which ring one point of the plot
// (state.plot.trackedK) and show its coordinates in the status text.

import { state } from './state.js';
import { evaluateExpression } from './expression.js';

const K_INPUT_DEBOUNCE_MS = 200;

let ui;      // the k input, slider and status text, found by initKTracking
let redraw;  // schedules a redraw of the canvas

// Status line for point number k.
export function describePoint(k, point) {
  return `k=${k}: Re ≈ ${point.real.toFixed(6)}, Im ≈ ${point.imag.toFixed(6)}`;
}

// Attach the k input and slider; redraw schedules a redraw of the canvas.
export function initKTracking({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  ui = {
    kInput: document.getElementById('kInput'),
    kSlider: document.getElementById('kSlider'),
    kSliderValue: document.getElementById('kSliderValue'),
    statusText: document.getElementById('status')
  };
  const { kInput, kSlider, kSliderValue } = ui;
  const { interaction, plot } = state;

  // Move the slider with the typed k, and track it once typing pauses.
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
    interaction.kTrackTimer = setTimeout(trackKPoint, K_INPUT_DEBOUNCE_MS);
  });

  kSlider.addEventListener('input', () => {
    const k = parseInt(kSlider.value);
    kInput.value = k;
    kSliderValue.textContent = k;
    if (plot.points.length === 0) return;
    if (k >= 0 && k < plot.points.length) {
      plot.trackedK = k;
      ui.statusText.textContent = describePoint(k, plot.points[k]);
      redraw();
    }
  });
}

// Clear the k input and fit the slider to a new plot of n points.
export function resetKTracking(n) {
  const { kInput, kSlider, kSliderValue } = ui;
  kInput.value = '';
  kSlider.max = n - 1;
  kSlider.value = 0;
  kSlider.disabled = false;
  kSliderValue.textContent = '0';
}

// Track a specific k point on the plot and display its coordinates
function trackKPoint() {
  const { plot } = state;
  const { statusText } = ui;
  if (plot.points.length === 0) {
    statusText.textContent = 'No points to track. Plot first.';
    return;
  }

  const raw = ui.kInput.value.trim();
  if (!raw) {
    plot.trackedK = null;
    redraw();
    return;
  }

  let k;
  try {
    k = evaluateExpression(raw);
  } catch (err) {
    statusText.textContent = `Error in k: ${err.message}`;
    plot.trackedK = null;
    redraw();
    return;
  }

  if (!Number.isInteger(k) || k < 0 || k >= plot.points.length) {
    statusText.textContent = `k must be an integer from 0 to ${plot.points.length - 1}`;
    plot.trackedK = null;
    redraw();
    return;
  }

  plot.trackedK = k;
  statusText.textContent = describePoint(k, plot.points[k]);
  redraw();
}

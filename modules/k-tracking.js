// Owns "Track k": a switch and a k input. While the switch is on, point k of
// the plot is ringed (state.plot.trackedK) and its coordinates are shown under
// the input; a k that can't be tracked is explained there instead.

import { state, pointCount } from './state.js';
import { evaluateExpression } from './expression.js';

const K_INPUT_DEBOUNCE_MS = 200;

let ui; // the switch, the k input and the readout, found by initKTracking
let redraw; // schedules a redraw of the canvas

// Readout for the point real + i imag.
export function describePoint(real, imag) {
  return `Re ≈ ${real.toFixed(6)}, Im ≈ ${imag.toFixed(6)}`;
}

// The k typed as raw (a number or an expression) for a plot of n points:
// { k }, or { error } saying why it can't be tracked.
export function parseTrackedK(raw, n) {
  if (n === 0) return { error: 'Plot first.' };

  const text = raw.trim();
  if (!text) return { error: `Enter a k from 0 to ${n - 1}.` };

  let k;
  try {
    k = evaluateExpression(text);
  } catch (err) {
    return { error: `Error in k: ${err.message}` };
  }

  if (!Number.isInteger(k) || k < 0 || k >= n) {
    return { error: `k must be an integer from 0 to ${n - 1}.` };
  }
  return { k };
}

// Attach the switch and the k input; redraw schedules a redraw of the canvas.
export function initKTracking({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  ui = {
    toggle: document.getElementById('trackToggle'),
    kInput: document.getElementById('kInput'),
    readout: document.getElementById('trackedPoint')
  };
  const { interaction } = state;

  ui.toggle.addEventListener('change', () => {
    clearTimeout(interaction.kTrackTimer);
    ui.kInput.disabled = !ui.toggle.checked;
    if (ui.toggle.checked) ui.kInput.select();
    updateTracking();
  });

  // Track the typed k once typing pauses.
  ui.kInput.addEventListener('input', () => {
    clearTimeout(interaction.kTrackTimer);
    interaction.kTrackTimer = setTimeout(updateTracking, K_INPUT_DEBOUNCE_MS);
  });
}

// A new plot starts with tracking off (state.js's resetPlotState has already
// forgotten the tracked k); the typed k stays for the next time it is on.
export function resetKTracking() {
  clearTimeout(state.interaction.kTrackTimer);
  ui.toggle.checked = false;
  ui.kInput.disabled = true;
  ui.readout.hidden = true;
}

// Track k, as a link's state has it: on at that k, or off when k is null. A
// k the plot doesn't have is explained under the input, as a typed one is.
export function restoreKTracking(k) {
  resetKTracking();
  if (k !== null) {
    ui.toggle.checked = true;
    ui.kInput.disabled = false;
    ui.kInput.value = k;
  }
  updateTracking();
}

// Ring the typed k and show its coordinates, or nothing when the switch is off.
function updateTracking() {
  const { plot } = state;
  const { readout } = ui;

  if (!ui.toggle.checked) {
    plot.trackedK = null;
    readout.hidden = true;
    redraw();
    return;
  }

  const { k, error } = parseTrackedK(ui.kInput.value, pointCount(plot));
  plot.trackedK = error ? null : k;
  const orbit = plot.orbitOf[k];
  readout.textContent = error || describePoint(plot.reals[orbit], plot.imags[orbit]);
  readout.classList.toggle('is-error', Boolean(error));
  readout.hidden = false;
  redraw();
}

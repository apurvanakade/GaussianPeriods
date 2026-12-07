// Owns the color filter: the strip of previews under the canvas, one per
// color class, and the selection of classes to show (click one, or
// Ctrl/Cmd/Shift-click several; step it left/right; View All clears it).
// The selection is state.selection; each change of it is a history entry.

import { state, setSelectedColors } from './state.js';
import { saveView } from './history.js';
import { canvasTheme } from './canvas-theme.js';

let strip; // #colorPreviewsWrapper, found by initColorFilter
let redraw; // schedules a redraw of the canvas

// The selection after a click on color class colorIdx. A plain click selects
// only that class, or clears the selection if it was the only one selected;
// a multi-select click (Ctrl/Cmd/Shift) adds or removes it. Returns a new Set.
export function toggledSelection(selected, colorIdx, isMultiSelect) {
  const next = new Set(selected);

  if (!isMultiSelect) {
    const isOnlySelectedColor = selected.size === 1 && selected.has(colorIdx);
    next.clear();
    if (!isOnlySelectedColor) {
      next.add(colorIdx);
    }
    return next;
  }

  if (next.has(colorIdx)) {
    next.delete(colorIdx);
  } else {
    next.add(colorIdx);
  }
  return next;
}

// The color class one step 'left' or 'right' of current, wrapping around.
export function steppedColor(current, colorCount, direction) {
  return direction === 'left'
    ? (current - 1 + colorCount) % colorCount
    : (current + 1) % colorCount;
}

// Attach View All; redraw schedules a redraw of the canvas.
export function initColorFilter({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  strip = document.getElementById('colorPreviewsWrapper');
  document.getElementById('viewAllButton').addEventListener('click', clearColorSelection);
}

// Build the color strip for the plot on screen and select the given color
// indices (indices outside 0..colorCount-1 are dropped). Does not touch the
// URL: the caller writes it.
export function generateColorPreviews(selectedColors = []) {
  const { colorCount, orbitOf, reals, imags, palette } = state.plot;
  const n = orbitOf.length;
  strip.innerHTML = '';
  setSelectedColors(state, selectedColors);

  const previewSize = 80;
  const canvasScale = 2;

  // Every k of one orbit is the same point: a preview draws it once.
  // drawnIn[orbit] is the last color class whose preview drew the orbit.
  const drawnIn = new Int32Array(reals.length).fill(-1);

  // Add start divider
  const startDivider = document.createElement('div');
  startDivider.className = 'color-preview-divider';
  strip.appendChild(startDivider);

  for (let colorIdx = 0; colorIdx < colorCount; colorIdx++) {
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = previewSize * canvasScale;
    previewCanvas.height = previewSize * canvasScale;
    previewCanvas.className = 'color-preview-canvas';

    const ctx = previewCanvas.getContext('2d');
    ctx.fillStyle = canvasTheme().background;
    ctx.fillRect(0, 0, previewSize * canvasScale, previewSize * canvasScale);

    // The points of color class colorIdx are k = colorIdx, colorIdx + colorCount, ...
    let maxAbs = 0;

    if (colorIdx < n) {
      for (let k = colorIdx; k < n; k += colorCount) {
        const a = Math.hypot(reals[orbitOf[k]], imags[orbitOf[k]]);
        if (a > maxAbs) maxAbs = a;
      }
      if (maxAbs === 0) maxAbs = 1;

      const scale = (0.35 * previewSize) / maxAbs;
      const centerX = (previewSize / 2) * canvasScale;
      const centerY = (previewSize / 2) * canvasScale;
      const radius = Math.max(1.5, Math.min(4, scale / 25));

      ctx.fillStyle = palette[colorIdx];
      for (let k = colorIdx; k < n; k += colorCount) {
        const orbit = orbitOf[k];
        if (drawnIn[orbit] === colorIdx) continue;
        drawnIn[orbit] = colorIdx;
        const wx = centerX + reals[orbit] * scale;
        const wy = centerY - imags[orbit] * scale;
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

    item.addEventListener('click', (event) => toggleColorGroup(colorIdx, event));
    strip.appendChild(item);

    if (colorIdx < colorCount - 1) {
      const divider = document.createElement('div');
      divider.className = 'color-preview-divider';
      strip.appendChild(divider);
    }
  }

  // Add end divider
  const endDivider = document.createElement('div');
  endDivider.className = 'color-preview-divider';
  strip.appendChild(endDivider);

  if (state.selection.colors.size > 0) {
    updateColorPreviewUI();
  }
}

// Move a selection one color class left or right (to the class after the
// first selected one), and scroll its preview into view. No-op with nothing selected.
export function navigateColorGroups(direction) {
  const { selection } = state;
  if (selection.colors.size === 0) return;

  const currentColor = Array.from(selection.colors)[0];
  const nextColor = steppedColor(currentColor, state.plot.colorCount, direction);

  selection.colors = new Set([nextColor]);
  selectionChanged();

  const previewItem = strip.querySelector(`[data-color-index="${nextColor}"]`);
  if (previewItem) {
    previewItem.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
}

// Show every color class again.
export function clearColorSelection() {
  state.selection.colors.clear();
  selectionChanged();
}

function toggleColorGroup(colorIdx, event = null) {
  const isMultiSelect = Boolean(event && (event.metaKey || event.ctrlKey || event.shiftKey));
  state.selection.colors = toggledSelection(state.selection.colors, colorIdx, isMultiSelect);
  selectionChanged();
}

// The user changed the color selection: show it and make it a Back step.
function selectionChanged() {
  updateColorPreviewUI();
  saveView();
}

// Show the current selection on the strip and canvas. Does not touch the URL.
function updateColorPreviewUI() {
  const items = strip.querySelectorAll('.color-preview-item');
  items.forEach((item, idx) => {
    if (state.selection.colors.has(idx)) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });

  redraw();
}

// Owns the color filter: the strip of previews under the canvas, one per
// color class (its points alone, the class as k ≡ j (mod c) and how many
// distinct points it has), and the selection of classes to show (click one, or
// Ctrl/Cmd/Shift-click several; step it left/right; View All clears it).
// The selection is state.selection; each change of it is a history entry.

import { state, setSelectedColors } from './state.js';
import { saveView } from './history.js';
import { plotMaxAbs } from './plot-layout.js';
import { packPalette, paintPoints } from './pixel-painter.js';
import { tileLayout } from './home/tile-plot.js';

// The side of a preview, in CSS pixels (styles.css's .color-preview-canvas).
const PREVIEW_SIZE = 80;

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

// Lists the distinct points of a color class. Class j holds the points
// k = j, j + colorCount, ...; many of them are the same point: point k is
// orbit orbitOf[k]'s, and pointOf[o] numbers orbit o's point among the plot's
// distinct ones (compute/distinct-points.js).
//
// Returns a function of the class: the smallest k of each of its distinct
// points, in increasing order (an Int32Array, good until the next call). Its
// length is the number of distinct points of the class, and painting these k
// paints what painting the whole class would. A call costs one step per k of
// the class, so listing every class is one pass over the k.
export function classPointLister(orbitOf, pointOf, colorCount) {
  const n = orbitOf.length;
  let pointCount = 0;
  for (let o = 0; o < pointOf.length; o++) {
    if (pointOf[o] >= pointCount) pointCount = pointOf[o] + 1;
  }

  const listedIn = new Int32Array(pointCount); // the last call that listed each point
  const ks = new Int32Array(Math.ceil(n / colorCount));
  let call = 0;

  return (colorIdx) => {
    call++;
    let count = 0;
    for (let k = colorIdx; k < n; k += colorCount) {
      const point = pointOf[orbitOf[k]];
      if (listedIn[point] === call) continue;
      listedIn[point] = call;
      ks[count++] = k;
    }
    return ks.subarray(0, count);
  };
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
//
// Each preview is its class's points alone, painted as the big plots are
// (pixel-painter.js). Every preview has the whole plot's scale, so a class
// sits where it does in the plot and the previews compare; the points of a
// class with few of them are larger (tile-plot.js's pointSize).
export function generateColorPreviews(selectedColors = []) {
  const { colorCount, orbitOf, reals, imags, pointOf, palette } = state.plot;
  strip.innerHTML = '';
  setSelectedColors(state, selectedColors);

  const ratio = devicePixelRatio > 1 ? 2 : 1;
  const side = PREVIEW_SIZE * ratio;
  const points = { orbitOf, reals, imags };
  const maxAbs = plotMaxAbs(reals, imags);
  const classPoints = classPointLister(orbitOf, pointOf, colorCount);
  const colors = packPalette(palette);

  strip.appendChild(divider());

  for (let colorIdx = 0; colorIdx < colorCount; colorIdx++) {
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = side;
    previewCanvas.height = side;
    previewCanvas.className = 'color-preview-canvas';

    // Pixels no point covers stay transparent: styles.css gives the canvas
    // the plot's background.
    const ctx = previewCanvas.getContext('2d');
    const image = ctx.createImageData(side, side);
    const ks = classPoints(colorIdx); // one k per distinct point of the class
    const distinct = ks.length;
    paintPoints(
      new Uint32Array(image.data.buffer),
      side,
      side,
      points,
      tileLayout(side, side, ratio, maxAbs, distinct),
      colors,
      colorCount,
      0,
      distinct,
      { order: ks }
    );
    ctx.putImageData(image, 0, 0);

    const item = document.createElement('div');
    item.className = 'color-preview-item';
    item.dataset.colorIndex = colorIdx;

    const label = document.createElement('div');
    label.className = 'color-preview-label';
    const k = document.createElement('i');
    k.textContent = 'k';
    label.append(k, ` ≡ ${colorIdx} (mod ${colorCount})`);

    const countLabel = document.createElement('div');
    countLabel.className = 'color-preview-count';
    countLabel.textContent = `${distinct.toLocaleString('en-US')} ${distinct === 1 ? 'point' : 'points'}`;

    item.append(previewCanvas, label, countLabel);
    item.addEventListener('click', (event) => toggleColorGroup(colorIdx, event));
    strip.append(item, divider());
  }

  if (state.selection.colors.size > 0) {
    updateColorPreviewUI();
  }
}

// A line between two previews.
function divider() {
  const line = document.createElement('div');
  line.className = 'color-preview-divider';
  return line;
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

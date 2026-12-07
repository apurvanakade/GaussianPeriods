// The home page's live tile: draws one preset after another on a canvas, point
// by point in order of k, as the visualizer's animation does, with the
// worker's points and the visualizer's colors. Each plot is drawn over
// DRAW_MS, held for HOLD_MS, then faded out for the next.
//
// It runs only while the canvas is on screen and the tab is visible, and not
// at all with reduced motion (animation-loop.js): the page then keeps showing
// the image under the canvas. The same holds if the worker fails.

import { createAnimationLoop } from '../animation-loop.js';
import { fitCanvas, onPixelRatioChange, MAX_PIXEL_RATIO } from '../canvas-resolution.js';
import { buildPalette, getColorClass } from '../color-utils.js';
import { plotMaxAbs } from '../plot-layout.js';
import { computeAsync, terminateWorker } from '../worker-manager.js';
import { PLOT_RADIUS_FRACTION, pointSize } from './tile-plot.js';

const DRAW_MS = 8000;
const HOLD_MS = 5000;
// The canvas's opacity transition in home.css takes as long.
export const FADE_MS = 700;

// How many of n points are drawn elapsed ms into the drawing.
export function pointsDrawnAt(elapsed, n, drawMs = DRAW_MS) {
  if (elapsed >= drawMs) return n;
  return Math.max(0, Math.floor((n * elapsed) / drawMs));
}

// canvas: the tile's canvas, over the image it replaces.
// presets: the presets to draw, in turn and then over again, as { n, w, c }.
// onShow(preset): called when a preset starts being drawn.
// onLive(isLive): called when the canvas takes over from the image (true) or
//   hands back to it (false: reduced motion turned on).
export function startLivePlot({ canvas, presets, onShow, onLive }) {
  const ctx = canvas.getContext('2d');
  let width = 0; // the canvas's CSS box
  let height = 0;

  // idle: nothing asked for yet. loading: waiting for the first plot's points.
  // drawing, holding, fading: the plot on the canvas, by stage.
  let phase = 'idle';
  let phaseStart = 0; // loop time the phase began
  let index = 0; // of the preset on the canvas (or being loaded first)
  let current = null; // the plot on the canvas
  let next = null; // the plot computed for after it
  let drawn = 0; // points of current on the canvas
  let failed = false; // the worker failed: nothing more is drawn

  // Compute presets[i], then hand its plot to done.
  function load(i, done) {
    const preset = presets[i];
    computeAsync(preset.n, preset.w, (result, error) => {
      if (error) {
        failed = true;
        return;
      }
      const { orbitOf, reals, imags, distinctCount } = result;
      done({ preset, orbitOf, reals, imags, distinctCount, palette: buildPalette(preset.c) });
    });
  }

  // Draw points from..to of the current plot, each a square in its color.
  function drawPoints(from, to) {
    const { orbitOf, reals, imags, palette, distinctCount, preset } = current;
    const side = Math.min(width, height);
    const scale = (PLOT_RADIUS_FRACTION * side) / plotMaxAbs(reals, imags);
    const size = pointSize(distinctCount, side);
    const left = width / 2 - size / 2;
    const top = height / 2 - size / 2;
    for (let k = from; k < to; k++) {
      ctx.fillStyle = palette[getColorClass(k, preset.c)];
      const orbit = orbitOf[k];
      ctx.fillRect(left + reals[orbit] * scale, top - imags[orbit] * scale, size, size);
    }
  }

  function begin(plot, time) {
    current = plot;
    next = null;
    drawn = 0;
    ctx.clearRect(0, 0, width, height);
    canvas.style.opacity = '1';
    phase = 'drawing';
    phaseStart = time;
    onShow(plot.preset);
    onLive(true);
  }

  function frame(time) {
    if (failed) return;
    if (phase === 'idle') {
      phase = 'loading';
      load(index, (plot) => {
        next = plot;
      });
    } else if (phase === 'loading') {
      if (next) begin(next, time);
    } else if (phase === 'drawing') {
      const target = pointsDrawnAt(time - phaseStart, current.orbitOf.length);
      drawPoints(drawn, target);
      drawn = target;
      if (drawn === current.orbitOf.length) {
        phase = 'holding';
        phaseStart = time;
        load((index + 1) % presets.length, (plot) => {
          next = plot;
        });
      }
    } else if (phase === 'holding') {
      if (next && time - phaseStart >= HOLD_MS) {
        canvas.style.opacity = '0';
        phase = 'fading';
        phaseStart = time;
      }
    } else if (phase === 'fading') {
      if (time - phaseStart >= FADE_MS) {
        index = (index + 1) % presets.length;
        begin(next, time);
      }
    }
  }

  // Reduced motion: back to the image, of the preset last shown. The next
  // frame, if motion comes back, starts that preset over.
  function still() {
    terminateWorker();
    canvas.style.opacity = '0';
    phase = 'idle';
    current = null;
    next = null;
    onLive(false);
  }

  // Fit the canvas to its box. Resizing clears it, so redraw what was drawn.
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const { changed } = fitCanvas(canvas, ctx, width, height, MAX_PIXEL_RATIO);
    if (changed && current) drawPoints(0, drawn);
  }

  resize();
  new ResizeObserver(resize).observe(canvas);
  onPixelRatioChange(resize);
  createAnimationLoop({ target: canvas, frame, still, immediate: false });
}

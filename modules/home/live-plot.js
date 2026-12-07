// The home page's live tile: draws one preset after another on a canvas, point
// by point in order of k, as the visualizer's animation does, with the
// worker's points and the visualizer's colors, painted as the visualizer
// paints a big plot (points-layer.js): only the points each frame adds, so a
// plot of millions of points costs no more than a small one. Each plot is
// drawn over
// ANIMATION_DURATION_MS (the visualizer's time at speed 1, with its timing:
// animation-timing.js), held for HOLD_MS, then faded out for the next.
//
// It runs only while the canvas is on screen and the tab is visible, and not
// at all with reduced motion (animation-loop.js): the page then keeps showing
// the image under the canvas. The same holds if the worker fails.

import { createAnimationLoop } from '../animation-loop.js';
import { animationKAt } from '../animation-timing.js';
import { fitCanvas, onPixelRatioChange, MAX_PIXEL_RATIO } from '../canvas-resolution.js';
import { buildPalette } from '../color-utils.js';
import { ANIMATION_DURATION_MS } from '../config.js';
import { packPalette } from '../pixel-painter.js';
import { plotMaxAbs } from '../plot-layout.js';
import { createPointsLayer } from '../points-layer.js';
import { computeAsync, terminateWorker } from '../worker-manager.js';
import { tileLayout } from './tile-plot.js';

const HOLD_MS = 5000;
// The canvas's opacity transition in home.css takes as long.
export const FADE_MS = 700;

// canvas: the tile's canvas, over the image it replaces.
// presets: the presets to draw, in turn and then over again, as { n, w, c }.
// onShow(preset): called when a preset starts being drawn.
// onLive(isLive): called when the canvas takes over from the image (true) or
//   hands back to it (false: reduced motion turned on).
export function startLivePlot({ canvas, presets, onShow, onLive }) {
  const ctx = canvas.getContext('2d');
  const layer = createPointsLayer(canvas);
  let ratio = 1; // the canvas's pixels per CSS pixel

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
      done({
        preset,
        points: { orbitOf, reals, imags },
        maxAbs: plotMaxAbs(reals, imags),
        distinctCount,
        colors: packPalette(buildPalette(preset.c))
      });
    });
  }

  // Show the first `drawn` points of the current plot, each a square in its
  // color. The layer paints only the ones it isn't showing yet.
  function showPoints() {
    const { points, maxAbs, distinctCount, colors, preset } = current;
    layer.show({
      points,
      layout: tileLayout(canvas.width, canvas.height, ratio, maxAbs, distinctCount),
      colors,
      colorCount: preset.c,
      count: drawn
    });
  }

  function begin(plot, time) {
    current = plot;
    next = null;
    drawn = 0;
    layer.clear();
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
      const n = current.points.orbitOf.length;
      drawn = animationKAt(time - phaseStart, n, ANIMATION_DURATION_MS);
      showPoints();
      if (drawn === n) {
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

  // Fit the canvas to its box. Resizing clears it, so show what was drawn
  // again (the layer paints it all, at the new size).
  function resize() {
    const fit = fitCanvas(canvas, ctx, canvas.clientWidth, canvas.clientHeight, MAX_PIXEL_RATIO);
    ratio = fit.ratio;
    if (fit.changed && current) showPoints();
  }

  resize();
  new ResizeObserver(resize).observe(canvas);
  onPixelRatioChange(resize);
  createAnimationLoop({ target: canvas, frame, still, immediate: false });
}

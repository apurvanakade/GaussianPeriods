// An embedded plot: the visualizer cut down to its plot. It computes a plot's
// points in a worker of its own and draws them on a canvas with the
// visualizer's renderer (canvas-renderer.js), from a state of its own
// (state.js's createState), so a page can hold any number of them. No zoom,
// pan, tooltip or inputs; only the visualizer's animation, with Play / Pause
// and Stop buttons (player.js).
//
// The plot is laid out as the gallery's tiles are (home/tile-plot.js): it
// fills the box, and a plot of few distinct points gets larger ones.
//
// embed.css styles it. A page's embedded plots are found and made by
// embed.js, at the site's root; the home page's live tile is one, driven by
// home/live-plot.js.

import { reducedMotionQuery } from '../animation-loop.js';
import { drawPlot, syncCanvasSize } from '../canvas-renderer.js';
import { onPixelRatioChange } from '../canvas-resolution.js';
import { readCanvasTheme } from '../canvas-theme.js';
import { presetLabel } from '../home/mosaic.js';
import { PLOT_RADIUS_FRACTION, pointSize } from '../home/tile-plot.js';
import { createPointsLayer } from '../points-layer.js';
import { createState, resetPlotState } from '../state.js';
import { inputError } from '../validation.js';
import { createWorkerManager } from '../worker-manager.js';
import { plotDescription, visualizerHref } from './options.js';
import { createPlayer } from './player.js';

// The colors of the canvas and the custom properties embed.css sets them in
// (on .gp-embed; the visualizer's are the same, in styles.css).
const THEME_PROPERTIES = {
  background: '--canvas-bg',
  axes: '--canvas-axes',
  grid: '--canvas-grid'
};

const VISUALIZER_URL = new URL('../../visualizer.html', import.meta.url);

const PLAY_ICONS = `
  <svg class="icon-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
  <svg class="icon-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>`;
const STOP_ICON = `
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 5h14v14H5z" /></svg>`;

function button(className, label, icons) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  el.setAttribute('aria-label', label);
  el.innerHTML = icons;
  return el;
}

// root: the element the plot goes in (class gp-embed); what it holds is
//   replaced. Its box is the plot's: size it with CSS.
// animate: draw each plot point by point when it is shown (not with reduced
//   motion). Without it a plot is shown whole, until Play is pressed.
// controls: Play / Pause and Stop buttons, over the plot.
// caption: the plot's N, ω and colors, linked to the visualizer.
// axes, grid: draw the axes and the grid lines.
// onEnd(): a run of the animation reached the last point.
export function createEmbed(
  root,
  {
    animate = false,
    controls = true,
    caption = true,
    axes = false,
    grid = false,
    onEnd = () => {}
  } = {}
) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  const ctx = canvas.getContext('2d');
  const status = document.createElement('p');
  status.className = 'gp-embed-status';
  status.setAttribute('role', 'status');
  status.hidden = true;
  root.replaceChildren(canvas, status);

  let playButton = null;
  let stopButton = null;
  if (controls) {
    playButton = button('gp-embed-button gp-embed-play', 'Play', PLAY_ICONS);
    stopButton = button('gp-embed-button gp-embed-stop', 'Stop', STOP_ICON);
    const bar = document.createElement('div');
    bar.className = 'gp-embed-controls';
    bar.append(playButton, stopButton);
    root.append(bar);
  }

  let captionLink = null;
  if (caption) {
    captionLink = document.createElement('a');
    captionLink.className = 'gp-embed-caption';
    captionLink.hidden = true;
    root.append(captionLink);
  }

  const state = createState();
  Object.assign(state.viewport, {
    showAxes: axes,
    showGridlines: grid,
    plotRadius: PLOT_RADIUS_FRACTION
  });
  // A big plot's points, painted off screen and drawn onto the canvas.
  const layer = createPointsLayer(document.createElement('canvas'));
  const worker = createWorkerManager();
  const style = getComputedStyle(root);
  const theme = readCanvasTheme((name) => style.getPropertyValue(name), THEME_PROPERTIES);
  let distinctCount = 0; // of the plot on the canvas

  function draw() {
    const { viewport } = state;
    syncCanvasSize(ctx, viewport);
    // Nothing to draw on, and no size to lay the plot out in.
    if (canvas.width === 0 || canvas.height === 0) return;
    viewport.bigPointSize = pointSize(distinctCount, Math.min(viewport.canvasW, viewport.canvasH));
    drawPlot(ctx, state, { theme, palette: state.plot.palette, layer });
  }

  function syncControls() {
    if (!controls) return;
    playButton.classList.toggle('is-playing', player.playing);
    playButton.setAttribute('aria-label', player.playing ? 'Pause' : 'Play');
    playButton.disabled = state.plot.orbitOf.length === 0;
    stopButton.disabled = player.k === 0;
  }

  const player = createPlayer({
    target: canvas,
    count: () => state.plot.orbitOf.length,
    onFrame(k) {
      state.animation.k = k;
      draw();
    },
    onChange: syncControls,
    onEnd: () => onEnd()
  });

  if (controls) {
    playButton.addEventListener('click', () => {
      if (player.playing) player.pause();
      else player.play();
    });
    stopButton.addEventListener('click', () => player.stop());
  }
  syncControls();

  // The canvas follows its box. Resizing clears it, so it is drawn again.
  const resizeObserver = new ResizeObserver(draw);
  resizeObserver.observe(canvas);
  const stopPixelRatio = onPixelRatioChange(draw);

  function showError(view, error) {
    status.textContent = `${presetLabel(view)}: ${error.message}`;
    status.hidden = false;
  }

  // Compute a plot, to show later: { view, points, distinctCount }. The
  // promise is rejected if the view can't be plotted or the computation
  // fails, and never settles if another compute (or reset) comes first.
  function compute(view) {
    const { n, w, c } = view;
    return new Promise((resolve, reject) => {
      const error = inputError(n, w, c);
      if (error) {
        reject(new Error(error));
        return;
      }
      worker.computeAsync(n, w, (result, failure) => {
        if (failure) {
          reject(failure);
          return;
        }
        const { orbitOf, reals, imags, pointOf } = result;
        resolve({
          view: { n, w, c },
          points: { orbitOf, reals, imags, pointOf },
          distinctCount: result.distinctCount
        });
      });
    });
  }

  // Put a computed plot on the canvas: whole, or with animate drawn point by
  // point from the first.
  function show(plot) {
    player.stop();
    resetPlotState(state, plot.points, plot.view.c);
    distinctCount = plot.distinctCount;
    status.hidden = true;
    canvas.setAttribute('aria-label', plotDescription(plot.view));
    if (captionLink) {
      captionLink.textContent = presetLabel(plot.view);
      captionLink.href = visualizerHref(plot.view, VISUALIZER_URL);
      captionLink.hidden = false;
    }
    if (animate && !reducedMotionQuery().matches) {
      player.play({ honorReducedMotion: true });
    } else {
      draw();
      syncControls();
    }
  }

  return {
    compute,
    show,

    // Compute a view's plot and show it; a view that can't be plotted is
    // explained in the plot's place. Resolves to whether the plot is shown.
    load(view) {
      return compute(view).then(
        (plot) => {
          show(plot);
          return true;
        },
        (error) => {
          showError(view, error);
          return false;
        }
      );
    },

    play: () => player.play(),
    pause: () => player.pause(),
    stop: () => player.stop(),
    get playing() {
      return player.playing;
    },

    // Back to an empty canvas: no plot, no animation, no computation running.
    reset() {
      worker.terminateWorker();
      resetPlotState(
        state,
        {
          orbitOf: new Int32Array(0),
          reals: new Float64Array(0),
          imags: new Float64Array(0),
          pointOf: new Int32Array(0)
        },
        1
      );
      distinctCount = 0;
      player.stop();
    },

    destroy() {
      worker.terminateWorker();
      player.pause();
      resizeObserver.disconnect();
      stopPixelRatio();
    }
  };
}

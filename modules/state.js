// All mutable state of the visualizer, in one object grouped by concern.
// The groups (state.plot, state.viewport, ...) are never replaced, only their
// fields, so a module may keep a reference to a group.
//
// Not kept here:
// - DOM elements (canvas, inputs, buttons, preset cards): references, not state.
// - Constants (config.js).
// - Private working data of a module that nothing else reads: hover-index.js's
//   hover grid (rebuilt when the view changes) and worker-manager.js's running job
//   (the worker and its timeout).

import { buildPalette, buildOrderedPoints } from './color-utils.js';

export function createState() {
  return {
    // The plot on screen.
    plot: {
      points: [],          // [{ k, real, imag }], one per k in 0..n-1
      orderedPoints: [],   // points in drawing order: points itself in 'number' mode, grouped by color class in 'colorClass' mode
      current: null,       // metadata of the plot on screen: n, w, c, order, gcds, omegaInverse, computeTime (no points); null before the first plot
      colorCount: 3,       // number of color classes (c)
      palette: [],         // CSS color of each color class; buildPalette(colorCount)
      mode: 'number',      // drawing order: 'number' (by k) or 'colorClass'
      trackedK: null       // k highlighted with a ring, or null
    },

    // Color classes the user selected; only these are drawn and exported.
    selection: {
      colors: new Set()    // color class indices in 0..colorCount-1; empty means all
    },

    // Complex plane to canvas transformation, and the canvas size.
    viewport: {
      zoomFactor: 1,       // within config.js's MIN_ZOOM..MAX_ZOOM
      panX: 0,             // CSS pixels
      panY: 0,
      showGridlines: true,
      canvasW: 0,          // canvas size in CSS pixels
      canvasH: 0,
      dpr: 1               // device pixel ratio the canvas was sized for
    },

    // Gestures in progress and work queued by input handlers.
    interaction: {
      drawPending: false,  // a draw is queued for the next animation frame
      drag: {              // left-button pan
        active: false,
        startX: 0,         // pointer position at mousedown (client pixels)
        startY: 0,
        startPanX: 0,      // viewport pan at mousedown
        startPanY: 0
      },
      pinch: {             // two-finger zoom
        dist: null,        // distance between the touches at the last event; null when no pinch
        centerX: 0,        // midpoint of the touches (canvas pixels)
        centerY: 0
      },
      wheel: {             // wheel deltas summed until the next animation frame
        mouseX: 0,         // pointer position of the last wheel event (canvas pixels)
        mouseY: 0,
        delta: 0,          // summed deltaY, in pixels
        framePending: false
      },
      boxZoom: {
        active: false,     // box-zoom mode is on (toolbar button)
        start: null,       // { x, y } where the drag started (canvas pixels), or null when not dragging
        rect: null         // { x, y, width, height } of the box being dragged, or null
      },
      recolorTimer: null,  // debounce of the colors input
      kTrackTimer: null    // debounce of the k input
    },

    // Animation that draws the points one k at a time.
    animation: {
      isPlaying: false,
      k: 0,                // number of points shown; 0 shows them all (stopped)
      speed: 1,            // multiplier of config.js's ANIMATION_POINTS_PER_SECOND, from the speed slider
      startTime: null,     // rAF timestamp the current run counts from; null until its first frame
      elapsedTime: 0,      // ms played before the last pause
      lastFrameTime: null, // rAF timestamp of the last frame drawn
      frameId: null        // pending requestAnimationFrame of the loop, or null
    }
  };
}

export const state = createState();

// Cancel the animation loop's pending frame, so no two loops can run at once.
export function cancelAnimationLoop(state) {
  const { animation } = state;
  if (animation.frameId !== null) {
    cancelAnimationFrame(animation.frameId);
    animation.frameId = null;
  }
}

// Stop the animation and rewind it to the start, forgetting any paused position.
export function resetAnimationState(state) {
  cancelAnimationLoop(state);
  const { animation } = state;
  animation.isPlaying = false;
  animation.k = 0;
  animation.startTime = null;
  animation.elapsedTime = 0;
  animation.lastFrameTime = null;
}

// Rebuild the drawing order from the points, color count and mode.
function refreshOrderedPoints(plot) {
  plot.orderedPoints = buildOrderedPoints(plot.points, plot.colorCount, plot.mode);
}

// Show new points with c colors: forget the tracked k and rewind the animation.
// The selection and plot.current are the caller's to set.
export function resetPlotState(state, points, colorCount) {
  state.plot.points = points;
  state.plot.trackedK = null;
  resetAnimationState(state);
  setColorCount(state, colorCount);
}

// Recolor the points with c colors (palette and drawing order follow).
export function setColorCount(state, colorCount) {
  const { plot } = state;
  plot.colorCount = colorCount;
  plot.palette = buildPalette(colorCount);
  refreshOrderedPoints(plot);
}

// Switch the drawing order: 'number' or 'colorClass'.
export function setPlotMode(state, mode) {
  state.plot.mode = mode;
  refreshOrderedPoints(state.plot);
}

// Select these color classes, dropping any that is not a whole number in
// 0..colorCount-1 (an empty list selects all).
export function setSelectedColors(state, colors) {
  const { colorCount } = state.plot;
  state.selection.colors = new Set(
    colors.filter(i => Number.isInteger(i) && i >= 0 && i < colorCount)
  );
}

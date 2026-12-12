// Owns the visualizer's URL and browser history. The URL always holds the
// whole state on screen (url-state.js is its format), so it can be copied as
// a link to that state. Of that state:
//
// - the plot (n, ω, colors) and the selected colors make a history entry:
//   each change of them is a new entry (saveView), so Back returns to the
//   one before it;
// - everything else (the points shown, the animation playing and its speed,
//   the tracked k, the axes and grid lines, zoom and pan) only rewrites the
//   current entry (syncUrl, scheduleUrlSync) and never adds one: playing or
//   dragging the animation leaves Back where it was.
//
// While the animation plays the URL says `play` and no number of points, so
// it is not rewritten at each frame.
//
// After Back or Forward the URL is the state to show, not yet the one on
// screen: nothing is written until plotting.js has shown it (releaseUrl), so
// the state left behind can't overwrite the entry arrived at.

import { state, pointCount } from './state.js';
import { plotTransform } from './plot-layout.js';
import { viewOf } from './viewport.js';
import { writeUrl } from './url-state.js';

// How long the state has to stay unchanged before scheduleUrlSync writes it.
const URL_SYNC_DELAY_MS = 250;

let syncTimer = null; // pending scheduleUrlSync
let held = false; // Back/Forward arrived at an entry that is not shown yet

// The state on screen, in url-state.js's fields.
function stateForUrl() {
  const { plot, selection, animation, viewport } = state;
  const { n, w, c } = plot.current;

  const moved = viewport.zoomFactor !== 1 || viewport.panX !== 0 || viewport.panY !== 0;
  const sized = viewport.canvasW > 0 && viewport.canvasH > 0;
  const { scale } = plotTransform(plot.reals, plot.imags, viewport);

  return {
    n,
    w,
    c,
    selectedColors: Array.from(selection.colors),
    // Part way, and not playing: k = n shows every point, as 0 does.
    shown:
      !animation.isPlaying && animation.k > 0 && animation.k < pointCount(plot)
        ? animation.k
        : null,
    play: animation.isPlaying,
    speed: animation.speed,
    track: plot.trackedK,
    axes: viewport.showAxes,
    grid: viewport.showGridlines,
    view: moved && sized ? viewOf(viewport, scale) : null
  };
}

// Write the state on screen to the URL as a new history entry (or rewrite the
// current one), so Back returns to the state before it. Nothing before the
// first plot.
export function saveView({ replace = false } = {}) {
  clearTimeout(syncTimer);
  if (!state.plot.current) return;
  held = false;
  writeUrl(stateForUrl(), { replace });
}

// Rewrite the current history entry with the state on screen.
export function syncUrl() {
  clearTimeout(syncTimer);
  if (held) return;
  saveView({ replace: true });
}

// syncUrl once the state stops changing, for what changes many times a second
// (a drag, the wheel): browsers limit how often the URL may be rewritten.
export function scheduleUrlSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncUrl, URL_SYNC_DELAY_MS);
}

// The state of the entry Back or Forward arrived at is on screen: the URL may
// be written again.
export function releaseUrl() {
  held = false;
}

// Call showView() when Back or Forward moves to another entry; it should show
// the state in the URL without adding history, then call releaseUrl.
export function onHistoryNavigate(showView) {
  window.addEventListener('popstate', () => {
    clearTimeout(syncTimer);
    held = true;
    showView();
  });
}

// The URL format of the visualizer's state, as query parameters:
//
//   n, w, c    N, ω and colors
//   selected   the selected color classes, comma-separated (-1: all of them)
//   shown      the number of points shown, when the animation is paused part
//              way (left out: all of them)
//   play       1: the animation is playing. A page opened with it starts the
//              animation (from `shown`, if that is there too)
//   speed      the animation's speed, when it is not 1 (0.125 .. 16)
//   track      the k tracked, when Track k is on
//   axes, grid 0: the axes / the grid lines are off
//   zoom, x, y the zoom factor and the point x + iy at the middle of the
//              canvas, when the view is not the one a plot starts with
//
// A parameter at its default is left out (selected is always written).
// history.js decides when the state is written, and whether as a new history
// entry; plotting.js shows a URL's state. Pure functions, but for writeUrl.

import { DEFAULT_VIEW } from './config.js';

// Every parameter above, in the order they are written.
const PARAMETERS = [
  'n',
  'w',
  'c',
  'selected',
  'shown',
  'play',
  'speed',
  'track',
  'axes',
  'grid',
  'zoom',
  'x',
  'y'
];

// A whole number written in digits, or null.
function wholeNumber(value) {
  if (value === null || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

// A finite number, or null.
function finiteNumber(value) {
  if (value === null || value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

// The state in a query string such as window.location.search.
// - n, w, c: the raw strings (config.js's DEFAULT_VIEW when missing).
// - selectedColors: whole, non-negative, distinct indices (the caller drops
//   any >= the color count).
// - shown, track: whole numbers, or null (the caller checks them against n).
// - play: whether play=1. speed: a positive number, or null.
// - axes, grid: false only for 0.
// - view: { zoom, x, y }, or null when none of the three is there (or zoom is
//   not a positive number); a missing one is 1 for zoom and 0 for x and y.
export function parseUrlParams(search) {
  const p = new URLSearchParams(search);
  const selectedColorsStr = p.get('selected');
  let selectedColors = [];

  if (selectedColorsStr && selectedColorsStr !== '-1') {
    const indices = selectedColorsStr.split(',').map((s) => (s.trim() === '' ? NaN : Number(s)));
    selectedColors = [...new Set(indices.filter((i) => Number.isInteger(i) && i >= 0))];
  }

  const speed = finiteNumber(p.get('speed'));

  let view = null;
  if (p.has('zoom') || p.has('x') || p.has('y')) {
    const zoom = p.has('zoom') ? finiteNumber(p.get('zoom')) : 1;
    const x = p.has('x') ? finiteNumber(p.get('x')) : 0;
    const y = p.has('y') ? finiteNumber(p.get('y')) : 0;
    if (zoom !== null && zoom > 0 && x !== null && y !== null) view = { zoom, x, y };
  }

  return {
    n: p.get('n') ?? DEFAULT_VIEW.n,
    w: p.get('w') ?? DEFAULT_VIEW.w,
    c: p.get('c') ?? DEFAULT_VIEW.c,
    selectedColors,
    shown: wholeNumber(p.get('shown')),
    play: p.get('play') === '1',
    speed: speed !== null && speed > 0 ? speed : null,
    track: wholeNumber(p.get('track')),
    axes: p.get('axes') !== '0',
    grid: p.get('grid') !== '0',
    view
  };
}

// The state in the page's URL.
export function getParamsFromUrl() {
  return parseUrlParams(window.location.search);
}

// A number as the URL holds it: digits significant digits, no trailing zeros.
function rounded(number, digits) {
  return String(Number(number.toPrecision(digits)));
}

// The address href with its state replaced by this one (fields as
// parseUrlParams returns them; n, w and c may be numbers). Any other
// parameter of href is kept, ahead of the state's.
export function urlWithState(
  href,
  {
    n,
    w,
    c,
    selectedColors,
    shown = null,
    play = false,
    speed = null,
    track = null,
    axes = true,
    grid = true,
    view = null
  }
) {
  const url = new URL(href);
  const params = url.searchParams;
  for (const name of PARAMETERS) params.delete(name);

  params.set('n', n);
  params.set('w', w);
  params.set('c', c);
  // -1 means all colors
  params.set('selected', selectedColors.length === 0 ? '-1' : selectedColors.join(','));
  if (shown !== null) params.set('shown', shown);
  if (play) params.set('play', '1');
  if (speed !== null && speed !== 1) params.set('speed', speed);
  if (track !== null) params.set('track', track);
  if (!axes) params.set('axes', '0');
  if (!grid) params.set('grid', '0');
  if (view) {
    params.set('zoom', rounded(view.zoom, 5));
    params.set('x', rounded(view.x, 6));
    params.set('y', rounded(view.y, 6));
  }
  return url;
}

// Put the state in the page's URL: as a new history entry, so Back returns to
// the state before it, or with replace by rewriting the current entry. Nothing
// is written if the URL would not change.
export function writeUrl(state, { replace = false } = {}) {
  const url = urlWithState(window.location.href, state);
  if (url.href === window.location.href) return;
  if (replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
}

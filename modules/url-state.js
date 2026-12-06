// The URL format of a view: n, w, c and the selected colors as query
// parameters (selected=-1 means all colors). history.js decides when a view
// becomes a history entry; plotting.js shows the view in the inputs.

import { DEFAULT_VIEW } from './config.js';

// The view in a query string such as window.location.search. n, w and c are
// the raw strings (config.js's DEFAULT_VIEW when missing); selectedColors holds whole,
// non-negative, distinct indices (the caller drops any >= the color count).
export function parseUrlParams(search) {
  const p = new URLSearchParams(search);
  const selectedColorsStr = p.get('selected');
  let selectedColors = [];

  if (selectedColorsStr && selectedColorsStr !== '-1') {
    const indices = selectedColorsStr.split(',').map((s) => (s.trim() === '' ? NaN : Number(s)));
    selectedColors = [...new Set(indices.filter((i) => Number.isInteger(i) && i >= 0))];
  }

  return {
    n: p.get('n') ?? DEFAULT_VIEW.n,
    w: p.get('w') ?? DEFAULT_VIEW.w,
    c: p.get('c') ?? DEFAULT_VIEW.c,
    selectedColors
  };
}

// The view in the page's URL.
export function getParamsFromUrl() {
  return parseUrlParams(window.location.search);
}

// The URL holds the view: n, w, c and the selected colors. Each change of view
// adds a history entry, so Back steps through them. replace rewrites the
// current entry instead (first load). No new entry if the URL would not change.
export function writeUrl({ n, w, c, selectedColors }, { replace = false } = {}) {
  const url = new URL(window.location.href);
  url.searchParams.set('n', n);
  url.searchParams.set('w', w);
  url.searchParams.set('c', c);
  // -1 means all colors
  url.searchParams.set('selected', selectedColors.length === 0 ? '-1' : selectedColors.join(','));

  if (replace) window.history.replaceState(null, '', url);
  else if (url.href !== window.location.href) window.history.pushState(null, '', url);
}

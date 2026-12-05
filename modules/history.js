// Owns the visualizer's browser history: each view (n, omega, colors and the
// selected colors) is one history entry, so Back returns to the view before
// it. The URL format itself is url-state.js's.

import { state } from './state.js';
import { writeUrl } from './url-state.js';

// Write the view on screen to the URL as a new history entry (or rewrite the
// current one), so Back returns to the view before it.
export function saveView({ replace = false } = {}) {
  const { plot, selection } = state;
  if (!plot.current) return;
  const { n, w, c } = plot.current;
  writeUrl({ n, w, c, selectedColors: Array.from(selection.colors) }, { replace });
}

// Call showView() when Back or Forward moves to another entry; it should show
// the view in the URL without adding history.
export function onHistoryNavigate(showView) {
  window.addEventListener('popstate', () => showView());
}

// Which points canvas-renderer.js draws when it draws a whole picture, and in
// what order. (A big plot's animation adds to the picture already painted
// instead: points-layer.js.)
//
// Every k of one orbit is the same point (state.js), and a plot has many
// fewer orbits than points: n / ord(ω) or so. Drawing the shown points one by
// one in order of k paints each orbit's place once for every k in it, and
// only the last one stays visible. So only that last k of each orbit is
// drawn. Drawing those in increasing order of k keeps every color where
// drawing every k would put it: a pixel covered by the shapes of several
// orbits shows the largest k that covers it either way, and that k is the
// last of its orbit. (A shape's antialiased edge is painted once, so it is a
// little lighter than if every k were drawn over it.)

import { drawnCount } from './plot-layout.js';

// The k to draw, in increasing order: of each orbit, the largest k below
// count whose color class (k mod colorCount) is shown. An empty selectedColors
// shows every class. orbitOf[k] is the number of k's orbit, below orbitCount.
export function buildDrawOrder(orbitOf, orbitCount, count, colorCount, selectedColors) {
  const allShown = selectedColors.size === 0;
  const shown = new Uint8Array(allShown ? 0 : colorCount);
  for (const color of selectedColors) shown[color] = 1;

  // Found from the largest k down, so filled from the end.
  const order = new Uint32Array(Math.min(count, orbitCount));
  const taken = new Uint8Array(orbitCount);
  let at = order.length;
  for (let k = count - 1; k >= 0; k--) {
    if (!allShown && !shown[k % colorCount]) continue;
    const orbit = orbitOf[k];
    if (taken[orbit]) continue;
    taken[orbit] = 1;
    order[--at] = k;
  }
  return order.subarray(at);
}

// The last order built and what it was built from; private to this module.
let cache = { orbitOf: null, count: -1, colorCount: -1, selection: '', order: null };

// The k to draw for the state's plot, animation and selection (buildDrawOrder),
// rebuilt only when one of them changed since the last call.
export function drawOrder(state) {
  const { plot, selection } = state;
  const { orbitOf, colorCount } = plot;
  const count = drawnCount(state);
  // The selection is a Set changed in place: compare its contents.
  const selected = [...selection.colors].join(',');
  if (
    cache.orbitOf !== orbitOf ||
    cache.count !== count ||
    cache.colorCount !== colorCount ||
    cache.selection !== selected
  ) {
    const order = buildDrawOrder(orbitOf, plot.reals.length, count, colorCount, selection.colors);
    cache = { orbitOf, count, colorCount, selection: selected, order };
  }
  return cache.order;
}

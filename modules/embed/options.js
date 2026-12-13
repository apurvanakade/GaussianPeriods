// An embedded plot's options as written on its element, and the text that
// goes with a plot. Pure functions.
//
// The element (written by hand, or by the Quarto shortcode _pages/periods.lua):
//
//   <div class="gp-embed" data-n="157339" data-w="21823" data-c="1"></div>
//
// data-n, data-w, data-c: N, ω and colors, whole numbers. colors is 1 if
//   data-c is left out.
// data-animate: draw the plot point by point, in order of k, when it comes on
//   screen. Without it the plot is shown whole, until Play is pressed.
// data-controls: Play / Pause and Stop buttons. On unless set to "false".
// data-caption: the plot's N, ω and colors, linked to the visualizer. On
//   unless set to "false".
// data-axes, data-grid: the axes and the grid lines, as in the visualizer.
//
// A flag is on when its attribute is there with any value but "false"
// (data-animate, data-animate="true").

function flag(value, fallback) {
  if (value === undefined) return fallback;
  return value !== 'false';
}

// A whole number written in digits, or NaN.
function integer(value) {
  return typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : NaN;
}

// The options in an element's dataset: { view: { n, w, c }, animate, controls,
// caption, axes, grid }. c is 1 if data-c is left out. A number that is
// otherwise missing or not written in digits is NaN, which validation.js's
// inputError then rejects.
export function embedOptions(dataset) {
  const c = dataset.c === undefined ? 1 : integer(dataset.c);
  return {
    view: { n: integer(dataset.n), w: integer(dataset.w), c },
    animate: flag(dataset.animate, false),
    controls: flag(dataset.controls, true),
    caption: flag(dataset.caption, true),
    axes: flag(dataset.axes, false),
    grid: flag(dataset.grid, false)
  };
}

// The options in a URL's query (location.search), for embed.html: the same
// names as the element's attributes, without "data-" (?n=15&w=4&c=3&animate=1).
// A flag is on when it is in the query with any value but "false".
export function searchOptions(search) {
  return embedOptions(Object.fromEntries(new URLSearchParams(search)));
}

// What a plot shows, for readers who can't see it.
export function plotDescription({ n, w, c }) {
  const colors = c === 1 ? 'in one color' : `colored by k mod ${c}`;
  return `Plot of the Gaussian periods for N = ${n} and ω = ${w}, ${colors}`;
}

// The visualizer showing a plot. visualizer: the visualizer's address.
export function visualizerHref({ n, w, c }, visualizer) {
  const url = new URL(visualizer);
  url.search = new URLSearchParams({ n, w, c }).toString();
  return url.href;
}

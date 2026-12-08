// The visualizer's defaults and tuning constants, for the modules. A constant
// only one module uses, and that a reader would look for there (a debounce, a
// button's zoom step), stays in that module. The largest n, MAX_N, is the
// computation's: compute/gaussian-periods.js.

// A computation still running after this long is stopped.
export const COMPUTE_TIMEOUT_MS = 30_000;

// The view shown when the URL leaves out n, ω or colors (strings, as read
// from the URL).
export const DEFAULT_VIEW = { n: '91205', w: '39626', c: '145' };

// Zoom limits shared by the wheel, pinch, buttons and box zoom.
export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 200;

// A plot with more points than this is big: each point is drawn as a
// one-pixel square instead of a circle, and the tooltip's hover radius shrinks
// so neighbors don't crowd each other out.
export const BIG_PLOT_POINTS = 8000;

// The tooltip shows the nearest point within the hover radius, in canvas pixels.
export const HOVER_RADIUS = 10;
export const BIG_PLOT_HOVER_RADIUS = 5;

// How long an animation takes to draw a whole plot, whatever its n: the
// visualizer's at speed 1, and the home page's live tile.
export const ANIMATION_DURATION_MS = 8000;

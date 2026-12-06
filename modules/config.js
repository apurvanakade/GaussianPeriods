// The visualizer's limits, defaults and tuning constants, for the modules and
// the worker. A constant only one module uses, and that a reader would look
// for there (a debounce, a button's zoom step), stays in that module.

// Largest n the visualizer computes. The worker keeps about 36 bytes per point,
// then, while it counts the distinct points, 32 to 64 bytes per distinct point
// (up to half as much again while its table grows), and k * r (both below n) must stay below Number.MAX_SAFE_INTEGER (n < 9.4e7).
export const MAX_N = 20_000_000;

// A computation still running after this long is stopped.
export const COMPUTE_TIMEOUT_MS = 30_000;

// The view shown when the URL leaves out n, omega or colors (strings, as read
// from the URL).
export const DEFAULT_VIEW = { n: '91205', w: '39626', c: '5' };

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

// Points the animation adds per second at speed 1.
export const ANIMATION_POINTS_PER_SECOND = 100;

// The gallery presets: the visualizer's preset gallery shows this list in
// order, and the home page's mosaic (modules/home/mosaic.js) shows a tile for
// each. Each preset needs its image in the visualizer's gallery,
// images/gaussian-period-n<n>-w<w>-c<c>.png, and its tile image, which
// `node scripts/render-thumbnails.mjs` draws.
export const GALLERY_PRESETS = [
  { n: 16383, w: 2, c: 3 },
  { n: 19565, w: 171, c: 5 },
  { n: 29070, w: 1189, c: 3 },
  { n: 30030, w: 1693, c: 5 },
  { n: 37367, w: 608, c: 11 },
  { n: 44161, w: 608, c: 13 },
  { n: 51319, w: 27, c: 73 },
  { n: 51319, w: 138, c: 19 },
  { n: 51319, w: 430, c: 37 },
  { n: 52059, w: 766, c: 7 },
  { n: 62160, w: 319, c: 3 },
  { n: 66005, w: 613, c: 43 },
  { n: 68913, w: 88, c: 3 },
  { n: 70091, w: 3447, c: 17 },
  { n: 70091, w: 21792, c: 7 },
  { n: 82677, w: 8147, c: 21 },
  { n: 91205, w: 1322, c: 37 },
  { n: 91205, w: 2337, c: 17 },
  { n: 91205, w: 39626, c: 5 },
  { n: 95095, w: 626, c: 5 },
  { n: 100000, w: 45807, c: 8 },
  { n: 185925, w: 766, c: 25 },
  { n: 245820, w: 4609, c: 12 },
  { n: 255255, w: 254, c: 7 },
  { n: 273615, w: 184747, c: 51 },
  { n: 328549, w: 6077, c: 13 },
  { n: 328549, w: 9247, c: 127 },
  { n: 352655, w: 54184, c: 5 },
  { n: 357193, w: 8862, c: 113 },
  { n: 405557, w: 5507, c: 113 },
  { n: 455175, w: 3599, c: 289 },
  { n: 477493, w: 2547, c: 31 },
  { n: 478125, w: 3124, c: 9 },
  { n: 988113, w: 710216, c: 211 },
  { n: 1000000, w: 45807, c: 8 },
  { n: 1432479, w: 1463, c: 73 },
  { n: 1481151, w: 54184, c: 21 },
  { n: 6467729, w: 6085605, c: 401 },
  { n: 10000000, w: 45807, c: 32 }
];

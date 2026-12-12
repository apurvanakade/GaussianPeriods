// The home page's mosaic: one tile per example (examples.js, which the
// visualizer's preset gallery shows too), a few of them picked at random on
// each visit to be large, two cells by two, after the live tile. Pure
// functions that return the tiles and their HTML; home.js puts them on the
// page, and scripts/render-thumbnails.mjs draws each tile's image.

export function presetKey({ n, w, c }) {
  return `${n}-${w}-${c}`;
}

// The order the live tile draws the presets in: all of them, shuffled
// (Fisher-Yates). random returns a number in [0, 1), as Math.random.
export function liveTileOrder(presets, random = Math.random) {
  const rest = [...presets];
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return rest;
}

// The preset in the visualizer's field names. Non-breaking spaces (\u00a0)
// around each `=` keep a wrapped label from breaking inside a field.
export function presetLabel({ n, w, c }) {
  return `N\u00a0=\u00a0${n}, ω\u00a0=\u00a0${w}, colors\u00a0=\u00a0${c}`;
}

// The visualizer showing this preset, drawing it point by point as it opens
// (play: url-state.js).
export function visualizerUrl({ n, w, c }) {
  return `visualizer.html?n=${n}&w=${w}&c=${c}&play=1`;
}

// The preset's tile image, drawn by scripts/render-thumbnails.mjs.
export function thumbnailPath({ n, w, c }) {
  return `images/thumbs/gaussian-period-n${n}-w${w}-c${c}.png`;
}

// One tile in LARGE_EVERY is large.
const LARGE_EVERY = 6;

// The share of the small tiles the large ones are spread over. The small tiles
// after that end the wall, filling the cells the large ones left empty, so its
// last row comes out full or nearly so.
const LARGE_SPREAD = 0.75;

// The presets shown large: one in LARGE_EVERY of them, picked at random, so
// each visit has its own. Every preset's image is drawn at the large tile's
// size, so any of them can be. random returns a number in [0, 1), as
// Math.random.
export function pickLarge(presets, random = Math.random) {
  const count = Math.round(presets.length / LARGE_EVERY);
  return new Set(liveTileOrder(presets, random).slice(0, count));
}

// The tiles in display order, as { preset, large }: the presets in `large` (a
// Set of them, as pickLarge returns) are the large ones. The small tiles keep
// the presets' order; the large ones (also in the presets' order) are spread
// evenly among the first LARGE_SPREAD of them, so the wall never bunches them
// together.
export function mosaicTiles(presets, large = pickLarge(presets)) {
  const larges = presets.filter((preset) => large.has(preset));
  const small = presets.filter((preset) => !large.has(preset));

  const tiles = [];
  let nextLarge = 0;
  small.forEach((preset, i) => {
    // The j-th large tile goes before the small tile at j / larges.length of
    // the way through the share they are spread over.
    while (
      nextLarge < larges.length &&
      nextLarge * small.length * LARGE_SPREAD <= i * larges.length
    ) {
      tiles.push({ preset: larges[nextLarge++], large: true });
    }
    tiles.push({ preset, large: false });
  });
  while (nextLarge < larges.length) tiles.push({ preset: larges[nextLarge++], large: true });
  return tiles;
}

function tileHtml({ preset, large }) {
  const label = presetLabel(preset);
  return `
        <a class="tile${large ? ' tile-large' : ''}" href="${visualizerUrl(preset)}" aria-label="Open ${label} in the visualizer">
          <img src="${thumbnailPath(preset)}" alt="" width="640" height="640" loading="lazy" decoding="async">
          <span class="tile-label">${label}</span>
        </a>`;
}

// The mosaic's preset tiles, to follow the live tile inside the grid; `large`
// as in mosaicTiles.
export function mosaicHtml(presets, large = pickLarge(presets)) {
  return mosaicTiles(presets, large).map(tileHtml).join('');
}

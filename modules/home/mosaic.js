// The home page's mosaic: one tile per gallery preset (config.js's list, which
// the visualizer's preset gallery shows too), a few of them large, after the
// live tile. Pure functions that return the tiles and their HTML; home.js puts
// them on the page, and scripts/render-thumbnails.mjs draws each tile's image.

// The presets shown as large tiles (two cells by two), as 'n-w-c'.
export const LARGE_TILES = [
  '185925-766-25',
  '273615-184747-51',
  '352655-54184-5',
  '477493-2547-31',
  '478125-3124-9',
  '1481151-54184-21',
  '6467729-6085605-401'
];

// The preset the live tile draws first, as 'n-w-c': the one index.html shows
// until the page's script runs.
export const LIVE_TILE_FIRST = '1000000-45807-8';

export function presetKey({ n, w, c }) {
  return `${n}-${w}-${c}`;
}

// The live tile draws only presets with n up to this: the worker computes
// them in under a second on a desktop and keeps under 100 MB for them. The
// gallery's largest (n = 6467729) takes several seconds and about 250 MB.
export const LIVE_TILE_MAX_N = 2_000_000;

// The order the live tile draws the presets in: the first one, then the rest
// it draws (n up to LIVE_TILE_MAX_N), shuffled (Fisher-Yates). random returns
// a number in [0, 1), as Math.random.
export function liveTileOrder(presets, firstKey = LIVE_TILE_FIRST, random = Math.random) {
  const first = presets.filter((preset) => presetKey(preset) === firstKey);
  const rest = presets.filter(
    (preset) => presetKey(preset) !== firstKey && preset.n <= LIVE_TILE_MAX_N
  );
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [...first, ...rest];
}

export function presetLabel({ n, w, c }) {
  return `n = ${n}, ω = ${w}, c = ${c}`;
}

// The visualizer showing this preset.
export function visualizerUrl({ n, w, c }) {
  return `visualizer.html?n=${n}&w=${w}&c=${c}`;
}

// The preset's tile image, drawn by scripts/render-thumbnails.mjs.
export function thumbnailPath({ n, w, c }) {
  return `images/thumbs/gaussian-period-n${n}-w${w}-c${c}.png`;
}

// The share of the small tiles the large ones are spread over. The small tiles
// after that end the wall, filling the cells the large ones left empty, so its
// last row comes out full or nearly so.
const LARGE_SPREAD = 0.75;

// The tiles in display order, as { preset, large }. The small tiles keep the
// presets' order; the large ones (also in the presets' order) are spread
// evenly among the first LARGE_SPREAD of them, so the wall never bunches them
// together.
export function mosaicTiles(presets, largeKeys = LARGE_TILES) {
  const isLarge = (preset) => largeKeys.includes(presetKey(preset));
  const large = presets.filter(isLarge);
  const small = presets.filter((preset) => !isLarge(preset));

  const tiles = [];
  let nextLarge = 0;
  small.forEach((preset, i) => {
    // The j-th large tile goes before the small tile at j / large.length of
    // the way through the share they are spread over.
    while (
      nextLarge < large.length &&
      nextLarge * small.length * LARGE_SPREAD <= i * large.length
    ) {
      tiles.push({ preset: large[nextLarge++], large: true });
    }
    tiles.push({ preset, large: false });
  });
  while (nextLarge < large.length) tiles.push({ preset: large[nextLarge++], large: true });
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

// The mosaic's preset tiles, to follow the live tile inside the grid.
export function mosaicHtml(presets, largeKeys = LARGE_TILES) {
  return mosaicTiles(presets, largeKeys).map(tileHtml).join('');
}

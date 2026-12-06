import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GALLERY_PRESETS } from '../modules/config.js';
import {
  LARGE_TILES,
  LIVE_TILE_FIRST,
  LIVE_TILE_MAX_N,
  liveTileOrder,
  mosaicHtml,
  mosaicTiles,
  presetKey,
  presetLabel,
  thumbnailPath,
  visualizerUrl
} from '../modules/home/mosaic.js';

const root = new URL('../', import.meta.url);
const keys = GALLERY_PRESETS.map(presetKey);

test("every preset has its image in the visualizer's gallery", () => {
  for (const { n, w, c } of GALLERY_PRESETS) {
    const image = `images/gaussian-period-n${n}-w${w}-c${c}.png`;
    assert.ok(existsSync(new URL(image, root)), `${image} exists`);
  }
});

test('every preset has its tile image (scripts/render-thumbnails.mjs)', () => {
  for (const preset of GALLERY_PRESETS) {
    const image = thumbnailPath(preset);
    assert.ok(existsSync(new URL(image, root)), `${image} exists`);
  }
});

test('the large tiles and the live tile’s first preset are gallery presets, each once', () => {
  assert.equal(new Set(LARGE_TILES).size, LARGE_TILES.length);
  for (const key of [...LARGE_TILES, LIVE_TILE_FIRST]) {
    assert.ok(keys.includes(key), `${key} is a preset`);
  }
});

test('the live tile draws its first preset, then every other one it can, once', () => {
  const order = liveTileOrder(GALLERY_PRESETS);
  assert.equal(presetKey(order[0]), LIVE_TILE_FIRST);
  const drawable = GALLERY_PRESETS.filter(({ n }) => n <= LIVE_TILE_MAX_N).map(presetKey);
  assert.ok(drawable.includes(LIVE_TILE_FIRST));
  assert.deepEqual(order.map(presetKey).sort(), drawable.sort());
});

test('the live tile leaves out presets too large to compute quickly', () => {
  const presets = [
    { n: LIVE_TILE_MAX_N, w: 1, c: 1 },
    { n: LIVE_TILE_MAX_N + 1, w: 1, c: 1 },
    { n: 5, w: 1, c: 1 }
  ];
  assert.deepEqual(
    liveTileOrder(presets, '5-1-1').map(({ n }) => n),
    [5, LIVE_TILE_MAX_N]
  );
});

test('the live tile’s order after the first preset follows the random numbers', () => {
  const presets = [1, 2, 3, 4].map((n) => ({ n, w: 1, c: 1 }));
  const ns = (random) => liveTileOrder(presets, '2-1-1', random).map(({ n }) => n);
  // Fisher-Yates on [1, 3, 4]: random 0 swaps each place with the first.
  assert.deepEqual(
    ns(() => 0),
    [2, 3, 4, 1]
  );
  // Random just under 1 swaps each place with itself.
  assert.deepEqual(
    ns(() => 0.999),
    [2, 1, 3, 4]
  );
});

test('the mosaic shows every preset once, the listed ones large', () => {
  const tiles = mosaicTiles(GALLERY_PRESETS);
  assert.deepEqual(tiles.map(({ preset }) => presetKey(preset)).sort(), [...keys].sort());
  assert.deepEqual(
    tiles
      .filter(({ large }) => large)
      .map(({ preset }) => presetKey(preset))
      .sort(),
    [...LARGE_TILES].sort()
  );
});

test('small tiles and large tiles each keep the presets’ order', () => {
  const tiles = mosaicTiles(GALLERY_PRESETS);
  for (const size of [true, false]) {
    const shown = tiles.filter(({ large }) => large === size).map(({ preset }) => preset);
    assert.deepEqual(
      shown,
      GALLERY_PRESETS.filter((preset) => shown.includes(preset))
    );
  }
});

test('large tiles are spread out, and small tiles end the wall', () => {
  const presets = Array.from({ length: 12 }, (_, i) => ({ n: i, w: 1, c: 1 }));
  const tiles = mosaicTiles(presets, ['3-1-1', '7-1-1']);
  assert.deepEqual(
    tiles.map(({ preset, large }) => (large ? `L${preset.n}` : preset.n)),
    ['L3', 0, 1, 2, 4, 'L7', 5, 6, 8, 9, 10, 11]
  );
});

test('no presets, no tiles', () => {
  assert.deepEqual(mosaicTiles([]), []);
  assert.equal(mosaicHtml([]), '');
});

test('a tile links to its preset in the visualizer and shows its image and label', () => {
  const html = mosaicHtml([{ n: 91205, w: 39626, c: 5 }], ['91205-39626-5']);
  assert.match(html, /<a class="tile tile-large" href="visualizer\.html\?n=91205&w=39626&c=5"/);
  assert.match(html, /<img src="images\/thumbs\/gaussian-period-n91205-w39626-c5\.png" alt=""/);
  assert.match(html, /<span class="tile-label">n = 91205, ω = 39626, c = 5<\/span>/);
});

test('index.html shows the live tile’s first preset and loads home.js as a module', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  const [first] = liveTileOrder(GALLERY_PRESETS);
  const url = visualizerUrl(first).replaceAll('&', '&amp;');
  assert.equal(html.split(`href="${url}"`).length - 1, 2, 'the button and the caption link to it');
  assert.ok(html.includes(`src="${thumbnailPath(first)}"`));
  assert.ok(html.includes(`>${presetLabel(first)}</a`));
  assert.match(html, /<script type="module" src="home\.js"><\/script>/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GALLERY_PRESETS } from '../modules/config.js';
import {
  LARGE_TILES,
  LIVE_TILE_PRESETS,
  mosaicHtml,
  mosaicTiles,
  presetKey,
  presetLabel,
  presetsByKey,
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

test('the large tiles and the live tile’s presets are gallery presets, each once', () => {
  for (const list of [LARGE_TILES, LIVE_TILE_PRESETS]) {
    assert.equal(new Set(list).size, list.length);
    for (const key of list) assert.ok(keys.includes(key), `${key} is a preset`);
  }
});

test('presetsByKey returns the presets in the keys’ order', () => {
  assert.deepEqual(presetsByKey(GALLERY_PRESETS, ['19565-171-5', '16383-2-3']), [
    { n: 19565, w: 171, c: 5 },
    { n: 16383, w: 2, c: 3 }
  ]);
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
  const [first] = presetsByKey(GALLERY_PRESETS, LIVE_TILE_PRESETS);
  const url = visualizerUrl(first).replaceAll('&', '&amp;');
  assert.equal(html.split(`href="${url}"`).length - 1, 2, 'the button and the caption link to it');
  assert.ok(html.includes(`src="${thumbnailPath(first)}"`));
  assert.ok(html.includes(`>${presetLabel(first)}</a`));
  assert.match(html, /<script type="module" src="home\.js"><\/script>/);
});

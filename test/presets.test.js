import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { EXAMPLES } from '../examples.js';
import { validateInput } from '../modules/validation.js';
import {
  liveTileOrder,
  mosaicHtml,
  mosaicTiles,
  pickLarge,
  presetKey,
  thumbnailPath
} from '../modules/home/mosaic.js';

const root = new URL('../', import.meta.url);
const keys = EXAMPLES.map(presetKey);

test('every preset has its tile image (scripts/render-thumbnails.mjs)', () => {
  for (const preset of EXAMPLES) {
    const image = thumbnailPath(preset);
    assert.ok(existsSync(new URL(image, root)), `${image} exists`);
  }
});

test('every example is a valid input, listed once', () => {
  for (const { n, w, c } of EXAMPLES) {
    const status = { textContent: '' };
    assert.ok(validateInput(n, w, c, status), `${n}-${w}-${c}: ${status.textContent}`);
  }
  assert.equal(new Set(keys).size, keys.length);
});

test('the live tile draws every preset, once each', () => {
  assert.deepEqual(liveTileOrder(EXAMPLES).map(presetKey).sort(), [...keys].sort());
});

test('the live tile’s order follows the random numbers', () => {
  const presets = [1, 2, 3].map((n) => ({ n, w: 1, c: 1 }));
  const ns = (random) => liveTileOrder(presets, random).map(({ n }) => n);
  // Fisher-Yates: random 0 swaps each place with the first.
  assert.deepEqual(
    ns(() => 0),
    [2, 3, 1]
  );
  // Random just under 1 swaps each place with itself.
  assert.deepEqual(
    ns(() => 0.999),
    [1, 2, 3]
  );
  assert.deepEqual(
    presets.map(({ n }) => n),
    [1, 2, 3],
    'the presets keep their order'
  );
});

test('one preset in six is picked to be large, a different set for a different random', () => {
  const presets = Array.from({ length: 12 }, (_, i) => ({ n: i, w: 1, c: 1 }));
  const picked = (random) => presets.filter((preset) => pickLarge(presets, random).has(preset));
  // liveTileOrder's shuffle: random 0 rotates the presets left by one, random
  // just under 1 leaves them as they are.
  assert.deepEqual(
    picked(() => 0).map(({ n }) => n),
    [1, 2]
  );
  assert.deepEqual(
    picked(() => 0.999).map(({ n }) => n),
    [0, 1]
  );
  assert.equal(pickLarge(EXAMPLES).size, Math.round(EXAMPLES.length / 6));
  assert.equal(pickLarge([]).size, 0);
});

test('the mosaic shows every preset once, the picked ones large', () => {
  const large = pickLarge(EXAMPLES);
  const tiles = mosaicTiles(EXAMPLES, large);
  assert.deepEqual(tiles.map(({ preset }) => presetKey(preset)).sort(), [...keys].sort());
  for (const { preset, large: isLarge } of tiles) assert.equal(isLarge, large.has(preset));
});

test('small tiles and large tiles each keep the presets’ order', () => {
  const tiles = mosaicTiles(EXAMPLES);
  for (const size of [true, false]) {
    const shown = tiles.filter(({ large }) => large === size).map(({ preset }) => preset);
    assert.deepEqual(
      shown,
      EXAMPLES.filter((preset) => shown.includes(preset))
    );
  }
});

test('large tiles are spread out, and small tiles end the wall', () => {
  const presets = Array.from({ length: 12 }, (_, i) => ({ n: i, w: 1, c: 1 }));
  const tiles = mosaicTiles(presets, new Set([presets[3], presets[7]]));
  assert.deepEqual(
    tiles.map(({ preset, large }) => (large ? `L${preset.n}` : preset.n)),
    ['L3', 0, 1, 2, 4, 'L7', 5, 6, 8, 9, 10, 11]
  );
});

test('no presets, no tiles', () => {
  assert.deepEqual(mosaicTiles([]), []);
  assert.equal(mosaicHtml([]), '');
});

test('a tile links to its preset in the visualizer, playing, and shows its image and label', () => {
  const preset = { n: 91205, w: 39626, c: 5 };
  const html = mosaicHtml([preset], new Set([preset]));
  assert.match(
    html,
    /<a class="tile tile-large" href="visualizer\.html\?n=91205&w=39626&c=5&play=1"/
  );
  assert.match(html, /<img src="images\/thumbs\/gaussian-period-n91205-w39626-c5\.png" alt=""/);
  assert.match(
    html,
    /<span class="tile-label">N\u00a0=\u00a091205, ω\u00a0=\u00a039626, colors\u00a0=\u00a05<\/span>/u
  );
});

test('index.html leaves the live tile’s preset to home.js, loaded as a module', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  assert.match(html, /<a id="liveOpen" class="live-open" href="visualizer\.html">/);
  assert.match(
    html,
    /<a id="liveCaption" class="live-caption" href="visualizer\.html" hidden><\/a>/,
    'the caption stays hidden until home.js names it'
  );
  assert.doesNotMatch(html, /<img id="liveImage"/, 'home.js adds the image');
  assert.match(html, /<script type="module" src="home\.js"><\/script>/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { EXAMPLES } from '../examples.js';
import { validateInput } from '../modules/validation.js';
import {
  liveTileOrder,
  mosaicHtml,
  emptyCells,
  largeCount,
  MOSAIC_LAYOUTS,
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

test('about one preset in six is picked to be large, a different set for a different random', () => {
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
  assert.equal(pickLarge(EXAMPLES).size, largeCount(EXAMPLES.length));
  assert.equal(pickLarge([]).size, 0);
});

test('the number of large tiles is the one near one in six that leaves the fewest empty cells', () => {
  // 42 tiles: 6 large ones fill the last row in every layout, 7 don't.
  assert.equal(emptyCells(42, 6), 0);
  assert.equal(emptyCells(42, 7), 5 + 3 + 1 + 1);
  assert.equal(largeCount(42), 6);
  // 12 tiles: 1, 2 or 3 large ones, and 2 leave the fewest.
  assert.equal(largeCount(12), 2);
  // Never further than a quarter (at least one tile) from one in six.
  for (let total = 0; total <= 200; total++) {
    const target = Math.round(total / 6);
    const count = largeCount(total);
    assert.ok(Math.abs(count - target) <= Math.max(1, Math.round(target / 4)), `${total} tiles`);
    assert.ok(count >= 0 && count <= total, `${total} tiles`);
    assert.ok(emptyCells(total, count) <= emptyCells(total, target), `${total} tiles`);
  }
  assert.equal(largeCount(0), 0);
  assert.equal(largeCount(2), 0);
});

// home.css's rules, in order: each one's selector, declarations, and the
// media query it is in (null outside any).
function cssRules(css) {
  const rules = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const parse = (body, media) => {
    let at = 0;
    while (at < body.length) {
      const open = body.indexOf('{', at);
      if (open < 0) break;
      const prelude = body.slice(at, open).trim();
      let depth = 1;
      let close = open + 1;
      for (; depth > 0; close++) {
        if (body[close] === '{') depth++;
        else if (body[close] === '}') depth--;
      }
      const inner = body.slice(open + 1, close - 1);
      if (prelude.startsWith('@media')) parse(inner, prelude.slice('@media'.length).trim());
      else {
        const decls = {};
        for (const decl of inner.split(';')) {
          const colon = decl.indexOf(':');
          if (colon > 0) decls[decl.slice(0, colon).trim()] = decl.slice(colon + 1).trim();
        }
        rules.push({ selector: prelude, media, decls });
      }
      at = close;
    }
  };
  parse(text, null);
  return rules;
}

// Whether a media query holds at a page width; null where it depends on
// something other than the width.
function mediaMatches(media, width) {
  if (media === null) return true;
  let matches = true;
  for (const part of media.split(/\s+and\s+/)) {
    const bound = /^\((min|max)-width:\s*(\d+)px\)$/.exec(part.trim());
    if (!bound) return null;
    const value = Number(bound[2]);
    if (bound[1] === 'min' ? width < value : width > value) matches = false;
  }
  return matches;
}

test('the mosaic’s layouts are those of home.css', () => {
  const rules = cssRules(readFileSync(new URL('home.css', root), 'utf8'));
  const watched = {
    ':root': ['--mosaic-columns'],
    '.live-tile': ['grid-column', 'grid-row'],
    '.tile-large': ['grid-column', 'grid-row']
  };
  const sets = (rule) => (watched[rule.selector] ?? []).some((prop) => prop in rule.decls);
  // A query on something other than the width must not change the layout.
  for (const rule of rules) {
    if (mediaMatches(rule.media, 0) === null) assert.ok(!sets(rule), `@media ${rule.media}`);
  }
  const widths = [0];
  for (const { media } of rules.filter(sets)) {
    for (const match of (media ?? '').matchAll(/(\d+)px/g)) {
      const value = Number(match[1]);
      widths.push(value - 1, value, value + 1);
    }
  }
  const span = (value) => Number(/^span (\d+)$/.exec(value)[1]);
  const layouts = new Map();
  for (const width of widths) {
    const style = {};
    for (const rule of rules) {
      if (!(rule.selector in watched) || !mediaMatches(rule.media, width)) continue;
      style[rule.selector] = { ...style[rule.selector], ...rule.decls };
    }
    const live = style['.live-tile'];
    const large = style['.tile-large'];
    // emptyCells counts four cells for a large tile.
    assert.equal(span(large['grid-column']) * span(large['grid-row']), 4, `${width}px`);
    const layout = {
      columns: Number(style[':root']['--mosaic-columns']),
      liveCells: span(live['grid-column']) * span(live['grid-row'])
    };
    layouts.set(JSON.stringify(layout), layout);
  }
  assert.deepEqual(
    [...layouts.values()].sort((a, b) => b.columns - a.columns),
    MOSAIC_LAYOUTS
  );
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

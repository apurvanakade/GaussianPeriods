import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { GALLERY_PRESETS } from '../modules/config.js';

const root = new URL('../', import.meta.url);

// The presets the landing page's gallery links to, in page order.
function landingGalleryPresets() {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  const start = html.indexOf('class="examples-carousel"');
  const end = html.indexOf('examples-nav-next', start);
  assert.ok(start >= 0 && end > start, 'index.html has the gallery carousel');
  const links = html.slice(start, end).matchAll(/href="visualizer\.html\?n=(\d+)&w=(\d+)&c=(\d+)"/g);
  return Array.from(links, ([, n, w, c]) => ({ n: Number(n), w: Number(w), c: Number(c) }));
}

test('the landing page gallery lists the visualizer presets, in the same order', () => {
  assert.deepEqual(landingGalleryPresets(), GALLERY_PRESETS);
});

test('every preset has its gallery image', () => {
  for (const { n, w, c } of GALLERY_PRESETS) {
    const image = `images/gaussian-period-n${n}-w${w}-c${c}.png`;
    assert.ok(existsSync(new URL(image, root)), `${image} exists`);
  }
});

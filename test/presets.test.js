import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { GALLERY_PRESETS } from '../modules/config.js';
import { galleryCarouselHtml, PRESETS_PER_PAGE } from '../modules/landing/gallery.js';

const root = new URL('../', import.meta.url);

test('every preset has its gallery image', () => {
  for (const { n, w, c } of GALLERY_PRESETS) {
    const image = `images/gaussian-period-n${n}-w${w}-c${c}.png`;
    assert.ok(existsSync(new URL(image, root)), `${image} exists`);
  }
});

// The landing page's carousel, as [pages][cards] of { href, title, src, alt }.
function parseCarousel(html) {
  return html
    .split('<div class="examples-page">')
    .slice(1)
    .map((page) =>
      Array.from(
        page.matchAll(
          /<a href="([^"]*)"[^>]*>\s*<div class="example-card">\s*<h3>([^<]*)<\/h3>\s*<div class="example-image">\s*<img src="([^"]*)" alt="([^"]*)">/g
        ),
        ([, href, title, src, alt]) => ({ href, title, src, alt })
      )
    );
}

test('the landing gallery shows every preset in order, PRESETS_PER_PAGE to a page', () => {
  const pages = parseCarousel(galleryCarouselHtml(GALLERY_PRESETS));

  assert.equal(pages.length, Math.ceil(GALLERY_PRESETS.length / PRESETS_PER_PAGE));
  pages.slice(0, -1).forEach((page) => assert.equal(page.length, PRESETS_PER_PAGE));

  assert.deepEqual(
    pages.flat(),
    GALLERY_PRESETS.map(({ n, w, c }) => ({
      href: `visualizer.html?n=${n}&w=${w}&c=${c}`,
      title: `n=${n}, ω=${w}, c=${c}`,
      src: `images/gaussian-period-n${n}-w${w}-c${c}.png`,
      alt: `n=${n}, ω=${w}, c=${c}`
    }))
  );
});

test('index.html has the empty carousel that landing.js fills, and loads landing.js as a module', () => {
  const html = readFileSync(new URL('index.html', root), 'utf8');
  assert.match(html, /<div class="examples-carousel"[^>]*><\/div>/);
  assert.match(html, /<script type="module" src="landing\.js"><\/script>/);
});

test('a partial last page holds the remaining presets', () => {
  const presets = GALLERY_PRESETS.slice(0, PRESETS_PER_PAGE + 1);
  const pages = parseCarousel(galleryCarouselHtml(presets));
  assert.deepEqual(
    pages.map((page) => page.length),
    [PRESETS_PER_PAGE, 1]
  );
});

test('no presets, no pages', () => {
  assert.deepEqual(parseCarousel(galleryCarouselHtml([])), []);
});

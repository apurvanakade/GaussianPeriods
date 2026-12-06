import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Each page and the stylesheet of its own.
const PAGES = [
  { file: 'index.html', css: 'home.css' },
  { file: 'visualizer.html', css: 'styles.css' }
];

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// The page's <nav>, with the mark of the current page taken out.
function navbar(html) {
  const [nav] = html.match(/<nav class="navbar">[\s\S]*?<\/nav>/);
  return nav.replace(' aria-current="page"', '');
}

test('every page has the same navbar', () => {
  const [first, ...rest] = PAGES.map(({ file }) => navbar(read(file)));
  for (const nav of rest) assert.equal(nav, first);
});

test('each page marks its own link in the navbar as the current page', () => {
  for (const { file } of PAGES) {
    const current = read(file).match(/<a href="([^"]+)" class="nav-link" aria-current="page">/g);
    assert.deepEqual(current, [`<a href="${file}" class="nav-link" aria-current="page">`]);
  }
});

test('each page loads theme.js, then site.css, then its own stylesheet', () => {
  for (const { file, css } of PAGES) {
    const html = read(file);
    const order = [
      '<script src="theme.js"></script>',
      '<link rel="stylesheet" href="site.css" />',
      `<link rel="stylesheet" href="${css}" />`
    ].map((tag) => html.indexOf(tag));
    assert.ok(
      order.every((at) => at >= 0),
      `${file} has all three`
    );
    assert.deepEqual(
      order,
      [...order].sort((a, b) => a - b),
      `${file} loads them in order`
    );
  }
});

test('the navbar is styled in site.css only', () => {
  for (const { css } of PAGES) {
    assert.doesNotMatch(
      read(css),
      /\.(nav-link|nav-container|nav-actions|theme-toggle|logo)\b/,
      css
    );
  }
});

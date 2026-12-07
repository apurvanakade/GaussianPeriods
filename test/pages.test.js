import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// Each hand-written page and the stylesheet of its own.
const PAGES = [
  { file: 'index.html', css: 'home.css' },
  { file: 'visualizer.html', css: 'styles.css' }
];

// The pages Quarto renders (the `render` list in _quarto.yml). Their navbar
// comes from _pages/navbar.html and their <head> from _pages/head.html.
const QUARTO_PAGES = ['about.html'];
const ALL_PAGES = [...PAGES.map(({ file }) => file), ...QUARTO_PAGES];

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// The page's <nav>, with the mark of the current page taken out, and without
// what differs between a hand-written page and Quarto's output of the same
// markup: line breaks and indentation (Quarto writes a tag on one line), and
// `data-theme-toggle` written as `data-theme-toggle=""`.
function navbar(html) {
  const [nav] = html.match(/<nav class="navbar">[\s\S]*?<\/nav>/);
  return (
    nav
      .replace(' aria-current="page"', '')
      .replace('data-theme-toggle=""', 'data-theme-toggle')
      // Quarto writes attribute names in lower case; a browser reads an SVG's
      // `viewbox` in an HTML page as `viewBox`.
      .replaceAll('<svg viewbox=', '<svg viewBox=')
      .replace(/\s+/g, ' ')
      .replace(/ >/g, '>')
      .replace(/> </g, '><')
  );
}

test('every page has the same navbar', () => {
  const [first, ...rest] = ALL_PAGES.map((file) => navbar(read(file)));
  for (const nav of rest) assert.equal(nav, first);
});

test('each page marks its own link in the navbar as the current page', () => {
  for (const file of ALL_PAGES) {
    const current = read(file).match(/<a href="([^"]+)" class="nav-link" aria-current="page">/g);
    assert.deepEqual(current, [`<a href="${file}" class="nav-link" aria-current="page">`]);
  }
});

test('each hand-written page loads theme.js, then site.css, navbar.css and its own stylesheet', () => {
  for (const { file, css } of PAGES) {
    const html = read(file);
    const order = [
      '<script src="theme.js"></script>',
      '<link rel="stylesheet" href="site.css" />',
      '<link rel="stylesheet" href="navbar.css" />',
      `<link rel="stylesheet" href="${css}" />`
    ].map((tag) => html.indexOf(tag));
    assert.ok(
      order.every((at) => at >= 0),
      `${file} has all four`
    );
    assert.deepEqual(
      order,
      [...order].sort((a, b) => a - b),
      `${file} loads them in order`
    );
  }
});

// Quarto's stylesheets come first in a rendered page, so navbar.css, loaded
// from _pages/head.html, wins over Bootstrap's own .navbar and .nav-link.
test('each Quarto page loads theme.js, then navbar.css, and not site.css', () => {
  for (const file of QUARTO_PAGES) {
    const html = read(file);
    const theme = html.indexOf('<script src="theme.js"></script>');
    const navbarCss = html.indexOf('<link rel="stylesheet" href="navbar.css">');
    assert.ok(theme >= 0 && navbarCss > theme, `${file} loads theme.js, then navbar.css`);
    assert.ok(navbarCss > html.lastIndexOf('site_libs/bootstrap/'), `${file}: after Bootstrap`);
    assert.doesNotMatch(html, /href="site\.css"/, `${file} does not load site.css`);
  }
});

test('every site_libs file a Quarto page loads is in the repository', () => {
  for (const file of QUARTO_PAGES) {
    const loaded = [...read(file).matchAll(/(?:href|src)="(site_libs\/[^"]+)"/g)].map((m) => m[1]);
    assert.ok(loaded.length > 0, `${file} loads site_libs files`);
    for (const path of loaded) {
      assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), `${file}: ${path}`);
    }
  }
});

test('the navbar is styled in navbar.css only', () => {
  for (const css of ['site.css', ...PAGES.map((page) => page.css), '_pages/_page.scss']) {
    assert.doesNotMatch(
      read(css),
      /\.(nav-link|nav-split|nav-menu-toggle|nav-icon|nav-container|nav-actions|theme-toggle|logo)\b/,
      css
    );
  }
});

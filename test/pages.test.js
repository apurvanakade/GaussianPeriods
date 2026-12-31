import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { pageHasPlot, pageImages } from '../scripts/page-images.mjs';

// Each hand-written page and the stylesheet of its own.
const PAGES = [
  { file: 'index.html', css: 'home.css' },
  { file: 'visualizer.html', css: 'styles.css' }
];

// The pages Quarto renders (the `render` list in _quarto.yml). Their navbar
// comes from _pages/navbar.html and their <head> from _pages/head.html, both
// put in by _pages/chrome.lua.
const QUARTO_PAGES = [
  'about.html',
  'math/index.html',
  'math/gaussian-periods.html',
  'math/symmetry.html',
  'math/reduction.html',
  'math/chinese-remainder-theorem.html',
  'math/prime-powers.html',
  'math/hypocycloids.html',
  'math/rolling-hypocycloids.html',
  'math/sums-of-hypocycloids.html',
  'math/segments.html',
  'math/stretching.html',
  'math/ellipses.html',
  'math/rhombi.html',
  'math/sums-of-segments.html',
  'math/real-and-imaginary.html',
  'math/formulas.html',
  'math/open-questions.html'
];
const ALL_PAGES = [...PAGES.map(({ file }) => file), ...QUARTO_PAGES];

// The navbar link a page marks as the current one: its own, or for a page in
// math/ the Math link.
const navLink = (file) => (file.startsWith('math/') ? 'math/index.html' : file);

// The way from a page's folder to the root of the site: '' or '../'.
const toRoot = (file) => (dirname(file) === '.' ? '' : `${posix.relative(dirname(file), '.')}/`);

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// The page's <nav>, with the mark of the current page taken out, its links
// written as from the root of the site, and without what differs between a
// hand-written page and Quarto's output of the same markup: line breaks and
// indentation (Quarto writes a tag on one line), and `data-theme-toggle`
// written as `data-theme-toggle=""`.
function navbar(file) {
  const [nav] = read(file).match(/<nav class="navbar">[\s\S]*?<\/nav>/);
  return (
    nav
      .replace(' aria-current="page"', '')
      .replaceAll(`href="${toRoot(file)}`, 'href="')
      .replace('data-theme-toggle=""', 'data-theme-toggle')
      // Quarto writes attribute names in lower case; a browser reads an SVG's
      // `viewbox` in an HTML page as `viewBox`.
      .replaceAll('<svg viewbox=', '<svg viewBox=')
      .replace(/\s+/g, ' ')
      .replace(/ >/g, '>')
      .replace(/> </g, '><')
  );
}

// navbar() takes the way to the root off each link, so check here that every
// local link has it, once.
test('every local link in the navbar goes through the root of the site', () => {
  for (const file of ALL_PAGES) {
    const [nav] = read(file).match(/<nav class="navbar">[\s\S]*?<\/nav>/);
    for (const [, href] of nav.matchAll(/href="([^"]+)"/g)) {
      if (/^[a-z]+:/.test(href)) continue;
      const root = toRoot(file);
      assert.ok(
        href.startsWith(root) && !href.slice(root.length).startsWith('../'),
        `${file}: ${href}`
      );
    }
  }
});

test('every page has the same navbar', () => {
  const [first, ...rest] = ALL_PAGES.map(navbar);
  for (const nav of rest) assert.equal(nav, first);
});

test('each page marks its link in the navbar as the current page', () => {
  for (const file of ALL_PAGES) {
    const current = read(file).match(/<a href="([^"]+)" class="nav-link" aria-current="page">/g);
    const href = toRoot(file) + navLink(file);
    assert.deepEqual(current, [`<a href="${href}" class="nav-link" aria-current="page">`], file);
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
    const theme = html.indexOf(`<script src="${toRoot(file)}theme.js"></script>`);
    const navbarCss = html.indexOf(`<link rel="stylesheet" href="${toRoot(file)}navbar.css">`);
    assert.ok(theme >= 0 && navbarCss > theme, `${file} loads theme.js, then navbar.css`);
    assert.ok(navbarCss > html.lastIndexOf('site_libs/bootstrap/'), `${file}: after Bootstrap`);
    assert.doesNotMatch(html, /href="[./]*site\.css"/, `${file} does not load site.css`);
  }
});

test('every site_libs file a Quarto page loads is in the repository', () => {
  for (const file of QUARTO_PAGES) {
    const loaded = [...read(file).matchAll(/(?:href|src)="((?:\.\.\/)*site_libs\/[^"]+)"/g)].map(
      (m) => posix.join(dirname(file), m[1])
    );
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

// The `periods` shortcode (_pages/periods.lua) writes an element for embed.js
// to turn into a plot, and loads embed.js and embed.css in the page's <head>.
test('a Quarto page with an embedded plot loads embed.css and embed.js from the root of the site', () => {
  const withPlot = QUARTO_PAGES.filter((file) => read(file).includes('class="gp-embed"'));
  assert.ok(withPlot.length > 0, 'some page embeds a plot');
  for (const file of withPlot) {
    const html = read(file);
    const head = html.slice(0, html.indexOf('</head>'));
    const root = toRoot(file);
    assert.equal(head.split(`<link rel="stylesheet" href="${root}embed.css">`).length, 2, file);
    assert.equal(
      head.split(`<script type="module" src="${root}embed.js"></script>`).length,
      2,
      file
    );
    for (const [div] of html.matchAll(/<div class="gp-embed"[^>]*>/g)) {
      assert.match(div, / data-n="\d+" data-w="\d+" data-c="\d+"/, `${file}: ${div}`);
    }
  }
});

// The shortcode checks at render time what inputError checks in the browser,
// so its largest n is MAX_N.
test('the periods shortcode allows the same largest N as the visualizer', async () => {
  const { MAX_N } = await import('../compute/gaussian-periods.js');
  const lua = read('_pages/periods.lua');
  assert.equal(Number(lua.match(/^local MAX_N = (\d+)$/m)?.[1]), MAX_N);
  assert.equal(
    Number(lua.match(/^local MAX_SAFE_INTEGER = (\d+)$/m)?.[1]),
    Number.MAX_SAFE_INTEGER
  );
});

test('the home page loads embed.css before its own stylesheet', () => {
  const html = read('index.html');
  const embed = html.indexOf('<link rel="stylesheet" href="embed.css" />');
  assert.ok(embed >= 0 && embed < html.indexOf('<link rel="stylesheet" href="home.css" />'));
});

// The animation's buttons are styled by play-controls.css wherever they are.
test('the visualizer and embed.css load play-controls.css', () => {
  const html = read('visualizer.html');
  const controls = html.indexOf('<link rel="stylesheet" href="play-controls.css" />');
  assert.ok(
    controls >= 0 && controls < html.indexOf('<link rel="stylesheet" href="styles.css" />')
  );
  assert.ok(read('embed.css').includes("@import url('play-controls.css');"));
});

// _pages/page-nav.lua: a page that a listing names links the pages before and
// after it in the listing's order, and the listing.
test('each math page links the previous page, the listing and the next page', () => {
  const pages = [...read('math/index.qmd').matchAll(/^\s+-\s+(\S+)\.qmd$/gm)].map((m) => m[1]);
  assert.ok(pages.length > 1, 'math/index.qmd lists its pages');
  pages.forEach((page, i) => {
    const html = read(`math/${page}.html`);
    const [nav] = html.match(/<nav class="page-nav".*?<\/nav>/s) ?? [];
    assert.ok(nav, `math/${page}.html has the links`);
    const to = (rel) => nav.match(new RegExp(`href="([^"]+)" rel="${rel}"`))?.[1];
    assert.equal(to('prev'), i > 0 ? `${pages[i - 1]}.html` : undefined, `${page}: previous`);
    assert.equal(to('next'), pages[i + 1] ? `${pages[i + 1]}.html` : undefined, `${page}: next`);
    assert.match(nav, /<a class="page-nav-up" href="index\.html">/, `${page}: listing`);
  });
  assert.doesNotMatch(read('math/index.html'), /class="page-nav"/, 'the listing has none');
});

// _pages/listing.ejs draws each page's `image` on its card in the listing.
test("each math page's image is a plot from the page, and the listing shows it", () => {
  const listing = read('math/index.html');
  const pages = pageImages();
  assert.ok(pages.length > 1, 'math/ has pages');
  for (const { page, image, file, n, w, c } of pages) {
    assert.ok(image, `math/${page}.qmd has an image`);
    assert.ok(file, `${page}: ${image} is an image in images/thumbs/`);
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} exists`);
    assert.ok(pageHasPlot(page, { n, w, c }), `${page}: the page has that plot`);
    assert.ok(
      listing.includes(`<img class="page-card-image" src="${image}"`),
      `${page}: the listing shows it`
    );
  }
});

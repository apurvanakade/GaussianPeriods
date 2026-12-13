import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  embedOptions,
  plotDescription,
  searchOptions,
  visualizerHref
} from '../modules/embed/options.js';
import { inputError } from '../modules/validation.js';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('embedOptions: by default a whole plot with buttons and a caption', () => {
  assert.deepEqual(embedOptions({ n: '157339', w: '21823', c: '1' }), {
    view: { n: 157339, w: 21823, c: 1 },
    animate: false,
    controls: true,
    caption: true,
    axes: false,
    grid: false
  });
});

test('embedOptions: colors is 1 if data-c is left out', () => {
  const { view } = embedOptions({ n: '15', w: '4' });
  assert.deepEqual(view, { n: 15, w: 4, c: 1 });
  assert.equal(inputError(view.n, view.w, view.c), null);
});

test('embedOptions: animate and controls are flags of their own', () => {
  const view = { n: '15', w: '4', c: '3' };
  assert.equal(embedOptions({ ...view, animate: '' }).animate, true);
  assert.equal(embedOptions({ ...view, animate: 'true' }).controls, true);
  assert.equal(embedOptions({ ...view, animate: 'true', controls: 'false' }).controls, false);
  assert.equal(embedOptions({ ...view, animate: 'false' }).animate, false);
  assert.equal(embedOptions({ ...view, animate: 'false' }).controls, true);
  assert.equal(embedOptions({ ...view, controls: 'false' }).controls, false);
});

test('embedOptions: caption, axes and grid are flags', () => {
  const options = embedOptions({
    n: '15',
    w: '4',
    c: '3',
    caption: 'false',
    axes: '',
    grid: 'true'
  });
  assert.equal(options.caption, false);
  assert.equal(options.axes, true);
  assert.equal(options.grid, true);
});

test('embedOptions: a number that is missing or not in digits is rejected by inputError', () => {
  for (const dataset of [
    { w: '4', c: '3' },
    { n: '15', w: '', c: '3' },
    { n: '15', w: '4', c: '1.5' },
    { n: '2^4', w: '3', c: '1' },
    { n: '-15', w: '4', c: '3' }
  ]) {
    const { n, w, c } = embedOptions(dataset).view;
    assert.equal(typeof inputError(n, w, c), 'string', JSON.stringify(dataset));
  }
});

test('searchOptions reads the options from a query, named as the attributes', () => {
  assert.deepEqual(searchOptions('?n=157339&w=21823&c=7&animate=1&caption=false&grid'), {
    view: { n: 157339, w: 21823, c: 7 },
    animate: true,
    controls: true,
    caption: false,
    axes: false,
    grid: true
  });
  assert.deepEqual(searchOptions('?n=15&w=4'), embedOptions({ n: '15', w: '4' }));
});

test('searchOptions: a query with no plot is rejected by inputError', () => {
  for (const search of ['', '?w=4', '?n=abc&w=4', '?n=15&w=4&c=0.5']) {
    const { n, w, c } = searchOptions(search).view;
    assert.equal(typeof inputError(n, w, c), 'string', search);
  }
});

// embed.html is one plot for another site's <iframe>: site.css for the reset
// and the type, embed.css for the plot, and links that leave the frame.
test('embed.html is a plot alone, whose links open outside the frame', () => {
  const html = read('embed.html');
  const site = html.indexOf('<link rel="stylesheet" href="site.css" />');
  assert.ok(site >= 0 && site < html.indexOf('<link rel="stylesheet" href="embed.css" />'));
  assert.ok(html.includes('<base target="_blank" />'));
  assert.ok(html.includes('<meta name="robots" content="noindex" />'));
  assert.ok(html.includes('<body class="gp-embed-page">'));
  assert.ok(html.includes('<script type="module" src="embed-page.js"></script>'));
  assert.ok(!html.includes('navbar'));
  assert.ok(read('embed.css').includes('.gp-embed-page .gp-embed {'));
});

test('plotDescription names N, ω and the coloring', () => {
  assert.equal(
    plotDescription({ n: 15, w: 4, c: 3 }),
    'Plot of the Gaussian periods for N = 15 and ω = 4, colored by k mod 3'
  );
  assert.match(plotDescription({ n: 15, w: 4, c: 1 }), /in one color$/);
});

test('visualizerHref is the visualizer with the view as its query', () => {
  assert.equal(
    visualizerHref({ n: 15, w: 4, c: 3 }, new URL('https://example.com/site/visualizer.html')),
    'https://example.com/site/visualizer.html?n=15&w=4&c=3'
  );
});

// embed.css sets the canvas's colors for an embedded plot, styles.css for the
// visualizer: one look, written twice because no page loads both.
test('an embedded plot has the canvas colors of the visualizer', () => {
  const embedCss = read('embed.css');
  const visualizerCss = read('styles.css');
  for (const property of ['--canvas-bg', '--canvas-axes', '--canvas-grid']) {
    const value = (css) => css.match(new RegExp(`${property}:\\s*([^;]+);`))?.[1];
    assert.ok(value(embedCss), `embed.css sets ${property}`);
    assert.equal(value(embedCss), value(visualizerCss), property);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CANVAS_THEME_PROPERTIES, readCanvasTheme, themedPalette } from '../modules/canvas-theme.js';
import { buildPalette } from '../modules/color-utils.js';

const DARK = {
  '--canvas-bg': ' #000',
  '--canvas-axes': ' rgba(255, 255, 255, 0.25)',
  '--canvas-grid': ' rgba(255, 255, 255, 0.08)',
  '--canvas-tracked-ring': ' #ffff00',
  '--canvas-box-zoom-stroke': ' rgba(255, 255, 255, 0.5)',
  '--canvas-box-zoom-fill': ' rgba(255, 255, 255, 0.1)',
  '--canvas-point-min-contrast': ' 1'
};

test('readCanvasTheme reads each custom property, trimmed', () => {
  const theme = readCanvasTheme(name => DARK[name]);
  assert.deepEqual(theme, {
    background: '#000',
    axes: 'rgba(255, 255, 255, 0.25)',
    grid: 'rgba(255, 255, 255, 0.08)',
    trackedRing: '#ffff00',
    boxZoomStroke: 'rgba(255, 255, 255, 0.5)',
    boxZoomFill: 'rgba(255, 255, 255, 0.1)',
    pointMinContrast: 1
  });
});

test('themedPalette keeps the dark palette and darkens only what the light one needs', () => {
  const palette = buildPalette(12);
  assert.deepEqual(themedPalette(palette, { background: '#000', pointMinContrast: 1 }), palette);

  const light = themedPalette(palette, { background: '#faf8f2', pointMinContrast: 3 });
  assert.equal(light.length, palette.length);
  assert.equal(light[0], palette[0]);    // red already has 3:1
  assert.notEqual(light[2], palette[2]); // yellow does not
});

test('styles.css defines every canvas property for both themes', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  for (const selector of [':root', 'html[data-theme="light"]']) {
    const start = css.indexOf(`\n${selector} {`);
    assert.notEqual(start, -1, selector);
    const rules = css.slice(start, css.indexOf('}', start));
    for (const property of Object.values(CANVAS_THEME_PROPERTIES)) {
      assert.ok(rules.includes(`${property}:`), `${selector} ${property}`);
    }
  }
});

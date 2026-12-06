import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CANVAS_THEME_PROPERTIES,
  LIGHT_EXPORT_THEME_PROPERTIES,
  readCanvasTheme
} from '../modules/canvas-theme.js';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

test('readCanvasTheme reads each custom property, trimmed', () => {
  const values = {
    '--canvas-bg': ' #000',
    '--canvas-axes': ' rgba(255, 255, 255, 0.25)',
    '--canvas-grid': ' rgba(255, 255, 255, 0.08)',
    '--canvas-tracked-ring': ' #ffff00',
    '--canvas-box-zoom-stroke': ' rgba(255, 255, 255, 0.5)',
    '--canvas-box-zoom-fill': ' rgba(255, 255, 255, 0.1) '
  };
  assert.deepEqual(
    readCanvasTheme((name) => values[name]),
    {
      background: '#000',
      axes: 'rgba(255, 255, 255, 0.25)',
      grid: 'rgba(255, 255, 255, 0.08)',
      trackedRing: '#ffff00',
      boxZoomStroke: 'rgba(255, 255, 255, 0.5)',
      boxZoomFill: 'rgba(255, 255, 255, 0.1)'
    }
  );
});

test('styles.css defines every canvas property on :root', () => {
  const start = css.indexOf('\n:root {');
  assert.notEqual(start, -1);
  const rules = css.slice(start, css.indexOf('}', start));
  for (const property of Object.values(CANVAS_THEME_PROPERTIES)) {
    assert.ok(rules.includes(`${property}:`), property);
  }
});

test('styles.css sets the canvas properties only on :root, so both themes share them', () => {
  for (const property of Object.values(CANVAS_THEME_PROPERTIES)) {
    assert.equal(css.split(`${property}:`).length - 1, 1, property);
  }
});

// The value styles.css gives a custom property on :root.
function rootValue(name) {
  const start = css.indexOf('\n:root {');
  const rules = css.slice(start, css.indexOf('}', start));
  const match = rules.match(new RegExp(`${name}:([^;]*);`));
  assert.ok(match, name);
  return match[1];
}

test('the light export colors: white background, dark axes, grid and ring', () => {
  assert.deepEqual(readCanvasTheme(rootValue, LIGHT_EXPORT_THEME_PROPERTIES), {
    background: '#fff',
    axes: 'rgba(0, 0, 0, 0.35)',
    grid: 'rgba(0, 0, 0, 0.12)',
    trackedRing: '#000'
  });
});

test('styles.css sets the light export properties once, on :root', () => {
  for (const property of Object.values(LIGHT_EXPORT_THEME_PROPERTIES)) {
    assert.equal(css.split(`${property}:`).length - 1, 1, property);
  }
});

test('the light export colors are all different properties from the canvas colors', () => {
  const canvas = new Set(Object.values(CANVAS_THEME_PROPERTIES));
  for (const property of Object.values(LIGHT_EXPORT_THEME_PROPERTIES)) {
    assert.ok(!canvas.has(property), property);
  }
});

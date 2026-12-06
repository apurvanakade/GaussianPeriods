import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CANVAS_THEME_PROPERTIES, readCanvasTheme } from '../modules/canvas-theme.js';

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

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PANEL_WIDTH, clampPanelWidth } from '../modules/panel-resizer.js';

test('clampPanelWidth keeps the width between the limits', () => {
  assert.equal(clampPanelWidth(100, 2000), PANEL_WIDTH.min);
  assert.equal(clampPanelWidth(400, 2000), 400);
  assert.equal(clampPanelWidth(900, 2000), PANEL_WIDTH.max);
  assert.equal(clampPanelWidth(333.4, 2000), 333);
});

test('clampPanelWidth gives the panel at most its share of a narrow window', () => {
  assert.equal(clampPanelWidth(450, 800), 400);
  // The minimum wins when the share is below it.
  assert.equal(clampPanelWidth(450, 500), PANEL_WIDTH.min);
});

test('styles.css clamps the panel to the same limits', () => {
  const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
  const { min, max, initial, maxShare } = PANEL_WIDTH;
  assert.ok(
    css.includes(
      `width: clamp(${min}px, var(--controls-width, ${initial}px), min(${max}px, ${maxShare * 100}%));`
    )
  );
});

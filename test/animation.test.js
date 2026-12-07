import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { speedFromSlider, speedLabel } from '../modules/animation.js';

test('speedFromSlider doubles the speed at each step', () => {
  assert.deepEqual(
    [-3, -2, -1, 0, 1, 2, 3, 4].map(speedFromSlider),
    [0.125, 0.25, 0.5, 1, 2, 4, 8, 16]
  );
});

test('speedLabel names the speed and the time a run takes', () => {
  assert.equal(speedLabel(1, 8000), '1x · 8 s');
  assert.equal(speedLabel(0.125, 8000), '0.125x · 64 s');
  assert.equal(speedLabel(16, 8000), '16x · 0.5 s');
});

test("visualizer.html's speed slider starts with the label of its value", () => {
  const html = readFileSync(new URL('../visualizer.html', import.meta.url), 'utf8');
  const [slider] = html.match(/<input\s+id="speedSlider"[^>]*>/);
  const value = Number(slider.match(/\svalue="([^"]*)"/)[1]);
  const label = speedLabel(speedFromSlider(value));
  assert.ok(slider.includes(`aria-valuetext="${label}"`), slider);
  assert.ok(html.includes(`<span id="speedValue" class="value">${label}</span>`));
});

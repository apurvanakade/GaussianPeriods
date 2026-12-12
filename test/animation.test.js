import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPEED_STEPS, speedFromStep, speedLabel, stepFromSpeed } from '../modules/animation.js';
import { createState } from '../modules/state.js';

test('speedFromStep doubles the speed at each step', () => {
  assert.deepEqual(
    [-3, -2, -1, 0, 1, 2, 3, 4].map(speedFromStep),
    [0.125, 0.25, 0.5, 1, 2, 4, 8, 16]
  );
});

test('stepFromSpeed is the step of one of the speeds, or null', () => {
  for (let step = SPEED_STEPS.min; step <= SPEED_STEPS.max; step++) {
    assert.equal(stepFromSpeed(speedFromStep(step)), step);
  }
  assert.equal(stepFromSpeed(3), null);
  assert.equal(stepFromSpeed(speedFromStep(SPEED_STEPS.max + 1)), null);
  assert.equal(stepFromSpeed(speedFromStep(SPEED_STEPS.min - 1)), null);
});

test('speedLabel names the speed and the time a run takes', () => {
  assert.equal(speedLabel(1, 8000), '1x · 8 s');
  assert.equal(speedLabel(0.125, 8000), '0.125x · 64 s');
  assert.equal(speedLabel(16, 8000), '16x · 0.5 s');
});

test("visualizer.html's speed starts as the state's, with its label as the tooltip", () => {
  const html = readFileSync(new URL('../visualizer.html', import.meta.url), 'utf8');
  const { speed } = createState().animation;
  assert.ok(
    html.includes(
      `<output id="speedValue" class="speed-value" title="${speedLabel(speed)}">${speed}x</output>`
    )
  );
});

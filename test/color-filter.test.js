import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toggledSelection, steppedColor } from '../modules/color-filter.js';

const set = (...xs) => new Set(xs);

test('toggledSelection: a plain click selects only that class', () => {
  assert.deepEqual(toggledSelection(set(), 2, false), set(2));
  assert.deepEqual(toggledSelection(set(0, 1), 2, false), set(2));
  assert.deepEqual(toggledSelection(set(0, 2), 2, false), set(2));
});

test('toggledSelection: a plain click on the only selected class clears the selection', () => {
  assert.deepEqual(toggledSelection(set(2), 2, false), set());
});

test('toggledSelection: a multi-select click adds or removes the class', () => {
  assert.deepEqual(toggledSelection(set(0), 2, true), set(0, 2));
  assert.deepEqual(toggledSelection(set(0, 2), 2, true), set(0));
  assert.deepEqual(toggledSelection(set(2), 2, true), set());
  assert.deepEqual(toggledSelection(set(), 1, true), set(1));
});

test('toggledSelection keeps insertion order and does not change its argument', () => {
  const selected = set(3, 1);
  const next = toggledSelection(selected, 0, true);
  assert.deepEqual([...next], [3, 1, 0]);
  assert.deepEqual([...selected], [3, 1]);
});

test('steppedColor steps left and right, wrapping around', () => {
  assert.equal(steppedColor(2, 5, 'right'), 3);
  assert.equal(steppedColor(2, 5, 'left'), 1);
  assert.equal(steppedColor(4, 5, 'right'), 0);
  assert.equal(steppedColor(0, 5, 'left'), 4);
  assert.equal(steppedColor(0, 1, 'left'), 0);
  assert.equal(steppedColor(0, 1, 'right'), 0);
});

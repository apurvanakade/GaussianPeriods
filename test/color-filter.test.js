import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toggledSelection, steppedColor, classPointLister } from '../modules/color-filter.js';
import { computeGaussianPeriods } from '../compute/gaussian-periods.js';
import { labelDistinctPoints, roundedKey } from '../compute/distinct-points.js';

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

// The k classPointLister lists for each class, as arrays.
function listed(orbitOf, pointOf, colorCount) {
  const list = classPointLister(orbitOf, pointOf, colorCount);
  return Array.from({ length: colorCount }, (_, colorIdx) => [...list(colorIdx)]);
}

test('classPointLister lists the first k of each different point of a class, not every k or orbit', () => {
  // Six k in four orbits; orbits 0 and 3 are one point, orbits 1 and 2 another.
  const orbitOf = Int32Array.of(0, 1, 2, 1, 2, 3);
  const pointOf = Int32Array.of(0, 1, 1, 0);
  assert.deepEqual(listed(orbitOf, pointOf, 1), [[0, 1]]);
  assert.deepEqual(listed(orbitOf, pointOf, 2), [
    [0, 2],
    [1, 5]
  ]);
  assert.deepEqual(listed(orbitOf, pointOf, 3), [[0, 3], [1], [2, 5]]);
  assert.deepEqual(listed(orbitOf, pointOf, 6), [[0], [1], [2], [3], [4], [5]]);
});

test('classPointLister: classes may be listed again and in any order', () => {
  const list = classPointLister(Int32Array.of(0, 1, 2, 1, 2, 3), Int32Array.of(0, 1, 1, 0), 3);
  assert.deepEqual([...list(2)], [2, 5]);
  assert.deepEqual([...list(2)], [2, 5]);
  assert.deepEqual([...list(0)], [0, 3]);
  assert.deepEqual([...list(1)], [1]);
});

test('classPointLister: no points', () => {
  assert.deepEqual(listed(new Int32Array(0), new Int32Array(0), 3), [[], [], []]);
});

test('classPointLister lists one k for each rounded point of each class of a plot', () => {
  for (const [n, w, c] of [
    [13, 3, 13],
    [255, 2, 5],
    [30030, 1693, 5],
    [185925, 766, 25] // many orbits with the same period
  ]) {
    const { orbitOf, reals, imags } = computeGaussianPeriods(n, w);
    const { pointOf } = labelDistinctPoints(reals, imags);
    const key = (k) => `${roundedKey(reals[orbitOf[k]])},${roundedKey(imags[orbitOf[k]])}`;
    const list = classPointLister(orbitOf, pointOf, c);
    for (let j = 0; j < c; j++) {
      // The first k of each point of the class, in increasing order.
      const seen = new Set();
      const expected = [];
      for (let k = j; k < n; k += c) {
        if (seen.has(key(k))) continue;
        seen.add(key(k));
        expected.push(k);
      }
      assert.deepEqual([...list(j)], expected, `${n}, ${w}, ${c}: class ${j}`);
    }
  }
});

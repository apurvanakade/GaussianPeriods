import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describePoint, parseTrackedK } from '../modules/k-tracking.js';

test('describePoint shows the coordinates to 6 decimals', () => {
  assert.equal(describePoint(1, 0), 'Re ≈ 1.000000, Im ≈ 0.000000');
  assert.equal(describePoint(-0.5, 0.8660254037844386), 'Re ≈ -0.500000, Im ≈ 0.866025');
});

test('parseTrackedK reads a k in 0..n-1, as a number or an expression', () => {
  assert.deepEqual(parseTrackedK('0', 13), { k: 0 });
  assert.deepEqual(parseTrackedK(' 12 ', 13), { k: 12 });
  assert.deepEqual(parseTrackedK('2*3+1', 13), { k: 7 });
});

test('parseTrackedK says why a k cannot be tracked', () => {
  assert.deepEqual(parseTrackedK('3', 0), { error: 'Plot first.' });
  assert.deepEqual(parseTrackedK('  ', 13), { error: 'Enter a k from 0 to 12.' });
  for (const raw of ['13', '-1', '1.5']) {
    assert.deepEqual(parseTrackedK(raw, 13), { error: 'k must be an integer from 0 to 12.' }, raw);
  }
  assert.match(parseTrackedK('2+', 13).error, /^Error in k: /);
});

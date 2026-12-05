import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describePoint } from '../modules/k-tracking.js';

test('describePoint shows k and the coordinates to 6 decimals', () => {
  assert.equal(describePoint(0, { real: 1, imag: 0 }), 'k=0: Re ≈ 1.000000, Im ≈ 0.000000');
  assert.equal(
    describePoint(12, { real: -0.5, imag: 0.8660254037844386 }),
    'k=12: Re ≈ -0.500000, Im ≈ 0.866025'
  );
});

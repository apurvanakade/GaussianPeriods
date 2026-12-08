import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUrlParams } from '../modules/url-state.js';

test('parseUrlParams reads n, w and c as strings, with defaults when missing', () => {
  assert.deepEqual(parseUrlParams('?n=13&w=3&c=2&selected=-1'), {
    n: '13',
    w: '3',
    c: '2',
    selectedColors: []
  });
  assert.deepEqual(parseUrlParams(''), { n: '91205', w: '39626', c: '145', selectedColors: [] });
});

test('parseUrlParams: selected=-1, empty or missing means all colors', () => {
  assert.deepEqual(parseUrlParams('?selected=-1').selectedColors, []);
  assert.deepEqual(parseUrlParams('?n=13').selectedColors, []);
  assert.deepEqual(parseUrlParams('?selected=').selectedColors, []);
});

test('parseUrlParams keeps whole, non-negative, distinct selected indices', () => {
  assert.deepEqual(parseUrlParams('?selected=2,0,2').selectedColors, [2, 0]);
  assert.deepEqual(parseUrlParams('?selected=1,x,-3,1.5,,4').selectedColors, [1, 4]);
});

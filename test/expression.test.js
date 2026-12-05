import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateExpression } from '../modules/expression.js';

const VALID = [
  ['91205', 91205],
  ['2^31-1', 2147483647],
  ['-2^2', -4],
  ['2^3^2', 512],
  ['(1+2)*3', 9],
  ['1e6', 1e6],
  ['1.5E2', 150],
  [' 10 / 4 ', 2.5],
  ['-7 % 3', 2],
  ['7 % -3', -2],
  ['2*-3', -6],
  ['.5*4', 2],
  ['3*(4+5)^2', 243],
  ['2^-1', 0.5],
  ['+5', 5],
  ['--5', 5],
  ['10-2-3', 5],
  ['64/4/2', 8],
  ['1+2*3', 7],
  ['((13))', 13],
];

for (const [src, expected] of VALID) {
  test(`evaluateExpression(${JSON.stringify(src)}) = ${expected}`, () => {
    assert.equal(evaluateExpression(src), expected);
  });
}

test('evaluateExpression accepts a number argument', () => {
  assert.equal(evaluateExpression(13), 13);
});

const INVALID = [
  ['', /empty input/],
  ['   ', /empty input/],
  ['2+', /unexpected end of input/],
  ['(2', /missing "\)"/],
  ['2)', /unexpected "\)"/],
  ['abc', /unexpected "a"/],
  ['1/0', /division by zero/],
  ['5%0', /division by zero/],
  ['2 3', /unexpected "3"/],
  ['10^400', /not a finite number/],
  ['2**3', /unexpected "\*"/],
];

for (const [src, message] of INVALID) {
  test(`evaluateExpression(${JSON.stringify(src)}) throws`, () => {
    assert.throws(() => evaluateExpression(src), message);
  });
}

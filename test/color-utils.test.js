import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContrastingClassOrder,
  buildDrawOrder,
  buildPalette,
  getColorClass,
  LIGHT_EXPORT_PALETTE_VALUE
} from '../modules/color-utils.js';

// WCAG contrast ratio of the CSS color 'rgb(r,g,b)' against white.
function contrastWithWhite(color) {
  const [r, g, b] = color.match(/\d+/g).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luminance + 0.05);
}

test('buildPalette: evenly spaced hues at saturation 0.9, value 1 by default', () => {
  assert.deepEqual(buildPalette(3), ['rgb(255,25,25)', 'rgb(25,255,25)', 'rgb(25,25,255)']);
  assert.deepEqual(buildPalette(3, 1), buildPalette(3));
});

test('buildPalette at value v scales every channel by v', () => {
  assert.deepEqual(buildPalette(3, 0.6), ['rgb(153,15,15)', 'rgb(15,153,15)', 'rgb(15,15,153)']);
});

test('the light export palette stands out from white (at least 3:1) for any color count', () => {
  for (let c = 1; c <= 360; c++) {
    for (const color of buildPalette(c, LIGHT_EXPORT_PALETTE_VALUE)) {
      assert.ok(contrastWithWhite(color) >= 3, `${color} (c = ${c})`);
    }
  }
});

test('buildContrastingClassOrder interleaves the two halves of the palette', () => {
  assert.deepEqual(buildContrastingClassOrder(1), [0]);
  assert.deepEqual(buildContrastingClassOrder(2), [0, 1]);
  assert.deepEqual(buildContrastingClassOrder(4), [0, 2, 1, 3]);
  assert.deepEqual(buildContrastingClassOrder(5), [0, 3, 1, 4, 2]);
  assert.deepEqual(buildContrastingClassOrder(6), [0, 3, 1, 4, 2, 5]);
});

test('buildContrastingClassOrder is a permutation of 0..c-1', () => {
  for (let c = 1; c <= 50; c++) {
    const order = buildContrastingClassOrder(c);
    assert.equal(order.length, c);
    assert.deepEqual(
      [...order].sort((a, b) => a - b),
      Array.from({ length: c }, (_, i) => i)
    );
  }
});

test('buildContrastingClassOrder of zero colors is empty', () => {
  assert.deepEqual(buildContrastingClassOrder(0), []);
});

test('getColorClass is k mod the color modulus', () => {
  assert.equal(getColorClass(0, 4), 0);
  assert.equal(getColorClass(7, 4), 3);
  assert.equal(getColorClass(12, 4), 0);
  assert.equal(getColorClass(5, 1), 0);
});

test('getColorClass is non-negative for negative k', () => {
  assert.equal(getColorClass(-1, 4), 3);
  assert.equal(getColorClass(-8, 4), 0);
  assert.equal(getColorClass(-5, 3), 1);
});

test('buildDrawOrder is null (by k) in number mode', () => {
  assert.equal(buildDrawOrder(7, 3, 'number'), null);
});

test('buildDrawOrder groups the k by color class in contrasting order in colorClass mode', () => {
  // 4 colors: class order 0, 2, 1, 3
  const order = buildDrawOrder(10, 4, 'colorClass');
  assert.ok(order instanceof Uint32Array);
  assert.deepEqual([...order], [0, 4, 8, 2, 6, 1, 5, 9, 3, 7]);
});

test('buildDrawOrder is a permutation of 0..n-1, classes in contrasting order, each by increasing k', () => {
  for (const [n, c] of [
    [1, 1],
    [2, 5],
    [13, 1],
    [13, 3],
    [91, 7],
    [100, 13],
    [1000, 32]
  ]) {
    const order = [...buildDrawOrder(n, c, 'colorClass')];
    assert.deepEqual(
      [...order].sort((a, b) => a - b),
      Array.from({ length: n }, (_, k) => k),
      `n ${n}, c ${c}`
    );
    // The same order as a stable sort of 0..n-1 by the class's rank.
    const rank = new Map(buildContrastingClassOrder(c).map((cls, i) => [cls, i]));
    const expected = Array.from({ length: n }, (_, k) => k).sort(
      (a, b) => rank.get(getColorClass(a, c)) - rank.get(getColorClass(b, c))
    );
    assert.deepEqual(order, expected, `n ${n}, c ${c}`);
  }
});

test('buildDrawOrder of no points is null', () => {
  assert.equal(buildDrawOrder(0, 3, 'colorClass'), null);
});

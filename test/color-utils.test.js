import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContrastingClassOrder,
  buildOrderedPoints,
  buildPalette,
  contrastRatio,
  darkenToContrast,
  getColorClass,
  parseRgb,
  relativeLuminance
} from '../modules/color-utils.js';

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
    assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: c }, (_, i) => i));
  }
});

test('buildContrastingClassOrder of zero colors is empty', () => {
  assert.deepEqual(buildContrastingClassOrder(0), []);
});

test('getColorClass is k mod the color modulus', () => {
  assert.equal(getColorClass({ k: 0 }, 4), 0);
  assert.equal(getColorClass({ k: 7 }, 4), 3);
  assert.equal(getColorClass({ k: 12 }, 4), 0);
  assert.equal(getColorClass({ k: 5 }, 1), 0);
});

test('getColorClass is non-negative for negative k', () => {
  assert.equal(getColorClass({ k: -1 }, 4), 3);
  assert.equal(getColorClass({ k: -8 }, 4), 0);
  assert.equal(getColorClass({ k: -5 }, 3), 1);
});

const pts = (n) => Array.from({ length: n }, (_, k) => ({ k, real: k, imag: 0 }));

test('buildOrderedPoints keeps the points as given in number mode', () => {
  const points = pts(7);
  assert.equal(buildOrderedPoints(points, 3, 'number'), points);
});

test('buildOrderedPoints groups by color class in contrasting order in colorClass mode', () => {
  // 4 colors: class order 0, 2, 1, 3
  const ks = buildOrderedPoints(pts(10), 4, 'colorClass').map(p => p.k);
  assert.deepEqual(ks, [0, 4, 8, 2, 6, 1, 5, 9, 3, 7]);
});

test('buildOrderedPoints of no points is the empty input', () => {
  const points = [];
  assert.equal(buildOrderedPoints(points, 3, 'colorClass'), points);
});

test('parseRgb reads #rgb, #rrggbb and rgb(r, g, b)', () => {
  assert.deepEqual(parseRgb('#000'), [0, 0, 0]);
  assert.deepEqual(parseRgb('#FAF8F2'), [250, 248, 242]);
  assert.deepEqual(parseRgb(' rgb(255, 25,140) '), [255, 25, 140]);
  assert.equal(parseRgb('rgba(0, 0, 0, 0.5)'), null);
  assert.equal(parseRgb('black'), null);
});

test('relativeLuminance and contrastRatio follow WCAG', () => {
  assert.equal(relativeLuminance([0, 0, 0]), 0);
  assert.equal(relativeLuminance([255, 255, 255]), 1);
  assert.equal(contrastRatio([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(contrastRatio([255, 255, 255], [0, 0, 0]), 21);
  assert.equal(contrastRatio([120, 30, 200], [120, 30, 200]), 1);
  // #777 on white: the textbook 4.48:1
  assert.equal(contrastRatio([0x77, 0x77, 0x77], [255, 255, 255]).toFixed(2), '4.48');
});

test('darkenToContrast returns a color that already contrasts as given', () => {
  assert.equal(darkenToContrast('rgb(25,25,255)', '#faf8f2', 3), 'rgb(25,25,255)');
  for (const color of buildPalette(7)) {
    assert.equal(darkenToContrast(color, '#000', 1), color);
  }
});

test('darkenToContrast darkens a light color just enough, keeping its hue', () => {
  const background = parseRgb('#faf8f2');
  const darkened = parseRgb(darkenToContrast('rgb(255,255,25)', '#faf8f2', 3));

  assert.ok(contrastRatio(darkened, background) >= 3);
  // Just enough: a little lighter falls short
  assert.ok(contrastRatio(darkened.map(c => c + 2), background) < 3);
  // Same hue: red and green stay equal, blue stays a tenth of them
  assert.equal(darkened[0], darkened[1]);
  assert.ok(Math.abs(darkened[2] - darkened[0] / 10) <= 1);
});

test('darkenToContrast gives every palette color 3:1 on the light canvas', () => {
  const background = parseRgb('#faf8f2');
  for (const c of [3, 5, 12, 37]) {
    for (const color of buildPalette(c)) {
      const themed = parseRgb(darkenToContrast(color, '#faf8f2', 3));
      assert.ok(contrastRatio(themed, background) >= 3, color);
    }
  }
});

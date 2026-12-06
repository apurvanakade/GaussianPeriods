import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPalette, getColorClass, LIGHT_EXPORT_PALETTE_VALUE } from '../modules/color-utils.js';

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

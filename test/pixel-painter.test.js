import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packRgb, unpackRgb, packPalette, paintPoints } from '../modules/pixel-painter.js';
import { buildDrawOrder } from '../modules/draw-order.js';
import { buildPalette } from '../modules/color-utils.js';
import { computeGaussianPeriods } from '../compute/gaussian-periods.js';

const RED = packRgb(255, 0, 0);
const GREEN = packRgb(0, 255, 0);
const BLUE = packRgb(0, 0, 255);

// A blank image of width by height.
function blank(width, height) {
  return new Uint32Array(width * height);
}

// The image as rows of letters: '.' unpainted, else the color's letter.
function rows(pixels, width) {
  const letter = new Map([
    [0, '.'],
    [RED, 'r'],
    [GREEN, 'g'],
    [BLUE, 'b']
  ]);
  const out = [];
  for (let at = 0; at < pixels.length; at += width) {
    out.push([...pixels.subarray(at, at + width)].map((pixel) => letter.get(pixel)).join(''));
  }
  return out;
}

// Points at the given [re, im], one orbit each.
function pointsAt(...places) {
  return {
    orbitOf: Int32Array.from(places, (_, k) => k),
    reals: Float64Array.from(places, ([re]) => re),
    imags: Float64Array.from(places, ([, im]) => im)
  };
}

test('packRgb and unpackRgb are inverse, and a packed color is opaque in RGBA bytes', () => {
  for (const rgb of [
    [0, 0, 0],
    [255, 0, 0],
    [1, 2, 3],
    [255, 255, 255]
  ]) {
    assert.deepEqual(unpackRgb(packRgb(...rgb)), rgb);
    const bytes = new Uint8Array(Uint32Array.of(packRgb(...rgb)).buffer);
    assert.deepEqual([...bytes], [...rgb, 255]);
  }
  assert.deepEqual(unpackRgb(0), [0, 0, 0]);
});

test('packPalette packs each rgb() string, and returns the same array for the same palette', () => {
  const palette = ['rgb(255,0,0)', 'rgb(0, 255, 0)', 'rgb(12,34,56)'];
  const packed = packPalette(palette);
  assert.ok(packed instanceof Uint32Array);
  assert.deepEqual([...packed], [RED, GREEN, packRgb(12, 34, 56)]);
  assert.equal(packPalette(palette), packed);
  assert.notEqual(packPalette([...palette]), packed);
  assert.equal(packPalette(buildPalette(7)).length, 7);
});

test('a one-pixel point lands on the pixel its position rounds to, y pointing up', () => {
  const pixels = blank(5, 4);
  const layout = { originX: 2.5, originY: 2.5, scale: 1, size: 1 };
  // (0, 0) -> pixel (2, 2); (1, 1) -> (3, 1); (-2, -1) -> (0, 3).
  const points = pointsAt([0, 0], [1, 1], [-2, -1]);
  paintPoints(pixels, 5, 4, points, layout, [RED, GREEN, BLUE], 3, 0, 3);
  assert.deepEqual(rows(pixels, 5), ['.....', '...g.', '..r..', 'b....']);
});

test('a larger point is a square centered on its position', () => {
  const pixels = blank(6, 5);
  const layout = { originX: 3, originY: 2.5, scale: 1, size: 3 };
  paintPoints(pixels, 6, 5, pointsAt([0, 0]), layout, [RED], 1, 0, 1);
  assert.deepEqual(rows(pixels, 6), ['......', '..rrr.', '..rrr.', '..rrr.', '......']);
});

test('the parts of a point outside the image are left out, on every side', () => {
  const layout = { originX: 2, originY: 2, scale: 1, size: 3 };
  const corners = pointsAt([-2, 2], [2, 2], [-2, -2], [2, -2]);
  const pixels = blank(4, 4);
  paintPoints(pixels, 4, 4, corners, layout, [RED], 1, 0, 4);
  assert.deepEqual(rows(pixels, 4), ['rr.r', 'rr.r', '....', 'rr.r']);

  const far = blank(4, 4);
  paintPoints(far, 4, 4, pointsAt([50, 0], [0, -50], [-50, 50]), layout, [RED], 1, 0, 3);
  assert.deepEqual(rows(far, 4), ['....', '....', '....', '....']);

  const single = blank(2, 2);
  const one = { originX: 0.5, originY: 0.5, scale: 1, size: 1 };
  paintPoints(
    single,
    2,
    2,
    pointsAt([-1, 0], [2, 0], [0, 1], [0, -2], [0, 0]),
    one,
    [RED],
    1,
    0,
    5
  );
  assert.deepEqual(rows(single, 2), ['r.', '..']);
});

test('point k has color class k mod colorCount, and a later point covers an earlier one', () => {
  // Four k on one orbit: the pixel ends in the last one's color.
  const points = {
    orbitOf: Int32Array.of(0, 0, 0, 0),
    reals: Float64Array.of(0),
    imags: Float64Array.of(0)
  };
  const layout = { originX: 0.5, originY: 0.5, scale: 1, size: 1 };
  for (const [to, color] of [
    [1, RED],
    [2, GREEN],
    [3, BLUE],
    [4, RED]
  ]) {
    const pixels = blank(1, 1);
    paintPoints(pixels, 1, 1, points, layout, [RED, GREEN, BLUE], 3, 0, to);
    assert.equal(pixels[0], color, `k below ${to}`);
  }
});

test('from and to bound the k painted; with order, the places in it', () => {
  const points = pointsAt([0, 0], [1, 0], [2, 0], [3, 0]);
  const layout = { originX: 0.5, originY: 0.5, scale: 1, size: 1 };
  const range = blank(4, 1);
  paintPoints(range, 4, 1, points, layout, [RED, GREEN], 2, 1, 3);
  assert.deepEqual(rows(range, 4), ['.gr.']);

  const ordered = blank(4, 1);
  const order = Uint32Array.of(3, 0, 2);
  paintPoints(ordered, 4, 1, points, layout, [RED, GREEN], 2, 0, 2, { order });
  assert.deepEqual(rows(ordered, 4), ['r..g']);
});

test('shown leaves out the color classes it marks 0', () => {
  const points = pointsAt([0, 0], [1, 0], [2, 0], [3, 0]);
  const layout = { originX: 0.5, originY: 0.5, scale: 1, size: 1 };
  const pixels = blank(4, 1);
  paintPoints(pixels, 4, 1, points, layout, [RED, GREEN], 2, 0, 4, {
    shown: Uint8Array.of(0, 1)
  });
  assert.deepEqual(rows(pixels, 4), ['.g.g']);
});

// A small generator of repeatable random numbers in [0, 1).
function randomNumbers(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

test('painting every k, painting it in pieces and painting one k per orbit give the same pixels', () => {
  const random = randomNumbers(7);
  const cases = [
    [91, 9, 7],
    [255, 2, 5],
    [1001, 10, 13],
    [4095, 2, 3],
    [6000, 7, 8]
  ];
  for (const [n, w, colorCount] of cases) {
    const points = computeGaussianPeriods(n, w);
    const orbitCount = points.reals.length;
    const colors = packPalette(buildPalette(colorCount));
    for (const size of [1, 2, 3]) {
      // A small image and a large scale, so that points overlap and some
      // fall outside.
      const width = 61;
      const height = 47;
      const layout = { originX: 30.5, originY: 23.5, scale: 28 / points.order, size };
      for (const selected of [new Set(), new Set([0, colorCount - 1])]) {
        const shown = selected.size === 0 ? null : new Uint8Array(colorCount);
        for (const color of selected) shown[color] = 1;
        const count = 1 + Math.floor(random() * n);
        const label = `n ${n}, size ${size}, count ${count}, ${selected.size} selected`;

        const whole = blank(width, height);
        paintPoints(whole, width, height, points, layout, colors, colorCount, 0, count, { shown });
        assert.ok(
          whole.some((pixel) => pixel !== 0),
          `${label}: something is painted`
        );

        const pieces = blank(width, height);
        let from = 0;
        while (from < count) {
          const to = Math.min(count, from + 1 + Math.floor(random() * 200));
          paintPoints(pieces, width, height, points, layout, colors, colorCount, from, to, {
            shown
          });
          from = to;
        }
        assert.deepEqual(pieces, whole, `${label}: in pieces`);

        const order = buildDrawOrder(points.orbitOf, orbitCount, count, colorCount, selected);
        const perOrbit = blank(width, height);
        paintPoints(perOrbit, width, height, points, layout, colors, colorCount, 0, order.length, {
          order,
          shown
        });
        assert.deepEqual(perOrbit, whole, `${label}: one k per orbit`);
      }
    }
  }
});

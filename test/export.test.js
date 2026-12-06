import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCsv, downloadFilename } from '../modules/export.js';

// A plot of 4 points with colorCount colors, drawn by k unless drawOrder is given.
function plot(colorCount, drawOrder = null) {
  return {
    reals: Float64Array.of(1, -0.5, -0.5, 0.25),
    imags: Float64Array.of(0, 0.8660254037844386, -0.8660254037844386, 1 / 3),
    drawOrder,
    colorCount
  };
}

test('downloadFilename names the file after n, w and c', () => {
  assert.equal(downloadFilename({ n: 13, w: 3, c: 4 }, 'png'), 'gaussian-period-n13-w3-c4.png');
  assert.equal(
    downloadFilename({ n: 1001, w: 10, c: 7 }, 'csv'),
    'gaussian-period-n1001-w10-c7.csv'
  );
});

test('downloadFilename falls back to a generic name with no plot', () => {
  assert.equal(downloadFilename(null, 'png'), 'gaussian-period.png');
});

test('buildCsv: header, then one quoted row per point with 10 decimals', () => {
  const lines = buildCsv(plot(2), new Set()).split('\n');
  assert.deepEqual(lines, [
    '"k","Real Part","Imaginary Part","Color"',
    '"0","1.0000000000","0.0000000000","0"',
    '"1","-0.5000000000","0.8660254038","1"',
    '"2","-0.5000000000","-0.8660254038","0"',
    '"3","0.2500000000","0.3333333333","1"'
  ]);
});

test('buildCsv keeps only the selected color classes', () => {
  const lines = buildCsv(plot(2), new Set([1])).split('\n');
  assert.deepEqual(
    lines.slice(1).map((l) => l.split(',')[0]),
    ['"1"', '"3"']
  );
  assert.equal(buildCsv(plot(4), new Set([0, 2])).split('\n').length, 3);
});

test('buildCsv follows the drawing order', () => {
  const lines = buildCsv(plot(2, Uint32Array.of(2, 0, 3, 1)), new Set())
    .split('\n')
    .slice(1);
  assert.deepEqual(
    lines.map((l) => l.split(',')[0]),
    ['"2"', '"0"', '"3"', '"1"']
  );
  assert.equal(lines[0], '"2","-0.5000000000","-0.8660254038","0"');
});

test('buildCsv with no points is the header alone', () => {
  const empty = {
    reals: new Float64Array(0),
    imags: new Float64Array(0),
    drawOrder: null,
    colorCount: 3
  };
  assert.equal(buildCsv(empty, new Set()), '"k","Real Part","Imaginary Part","Color"');
});

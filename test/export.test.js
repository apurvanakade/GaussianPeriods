import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCsv, downloadFilename } from '../modules/export.js';

const pts = [
  { k: 0, real: 1, imag: 0 },
  { k: 1, real: -0.5, imag: 0.8660254037844386 },
  { k: 2, real: -0.5, imag: -0.8660254037844386 },
  { k: 3, real: 0.25, imag: 1 / 3 }
];

test('downloadFilename names the file after n, w and c', () => {
  assert.equal(downloadFilename({ n: 13, w: 3, c: 4 }, 'png'), 'gaussian-period-n13-w3-c4.png');
  assert.equal(downloadFilename({ n: 1001, w: 10, c: 7 }, 'csv'), 'gaussian-period-n1001-w10-c7.csv');
});

test('downloadFilename falls back to a generic name with no plot', () => {
  assert.equal(downloadFilename(null, 'png'), 'gaussian-period.png');
});

test('buildCsv: header, then one quoted row per point with 10 decimals', () => {
  const lines = buildCsv(pts, 2, new Set()).split('\n');
  assert.deepEqual(lines, [
    '"k","Real Part","Imaginary Part","Color"',
    '"0","1.0000000000","0.0000000000","0"',
    '"1","-0.5000000000","0.8660254038","1"',
    '"2","-0.5000000000","-0.8660254038","0"',
    '"3","0.2500000000","0.3333333333","1"'
  ]);
});

test('buildCsv keeps only the selected color classes', () => {
  const lines = buildCsv(pts, 2, new Set([1])).split('\n');
  assert.deepEqual(lines.slice(1).map(l => l.split(',')[0]), ['"1"', '"3"']);
  assert.equal(buildCsv(pts, 4, new Set([0, 2])).split('\n').length, 3);
});

test('buildCsv keeps the order of the points it is given', () => {
  const reordered = [pts[2], pts[0], pts[3], pts[1]];
  const ks = buildCsv(reordered, 2, new Set()).split('\n').slice(1).map(l => l.split(',')[0]);
  assert.deepEqual(ks, ['"2"', '"0"', '"3"', '"1"']);
});

test('buildCsv with no points is the header alone', () => {
  assert.equal(buildCsv([], 3, new Set()), '"k","Real Part","Imaginary Part","Color"');
});

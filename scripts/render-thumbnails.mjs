// Renders the home page's tile image for every example, and the image each
// math page shows in the listing:
//   npm run thumbnails [-- --force]
// writes images/thumbs/gaussian-period-n<n>-w<w>-c<c>.png for each example in
// examples.js and each math page's `image` (scripts/page-images.mjs) that has
// none yet (--force: for all of them). Run it after adding one. It needs only
// Node: the points come from the worker's own computation and the PNG is
// written here.
//
// An image shows the plot alone, filling a black square: no axes or grid.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { EXAMPLES } from '../examples.js';
import { computeGaussianPeriods } from '../compute/gaussian-periods.js';
import { countDistinctPoints } from '../compute/distinct-points.js';
import { plotMaxAbs } from '../modules/plot-layout.js';
import { buildPalette } from '../modules/color-utils.js';
import { paintPoints, packPalette, unpackRgb } from '../modules/pixel-painter.js';
import { thumbnailPath } from '../modules/home/mosaic.js';
import { tileLayout } from '../modules/home/tile-plot.js';
import { pageImages } from './page-images.mjs';

// The image's side in pixels. The largest tile is about this wide on a
// laptop screen; the others scale it down.
const SIZE = 640;
// Each image pixel is the average of SUPERSAMPLE x SUPERSAMPLE drawn pixels,
// which smooths the points' edges.
const SUPERSAMPLE = 2;

// The plot as SIZE x SIZE RGB bytes, row by row: each point a square in its
// color class's color, painted in order of k as a big plot is on a page.
function rasterize(points, colorCount) {
  const { orbitOf, reals, imags } = points;
  const side = SIZE * SUPERSAMPLE;
  const drawn = new Uint32Array(side * side);
  const layout = tileLayout(
    side,
    side,
    SUPERSAMPLE,
    plotMaxAbs(reals, imags),
    countDistinctPoints(reals, imags)
  );
  const colors = packPalette(buildPalette(colorCount));
  paintPoints(drawn, side, side, points, layout, colors, colorCount, 0, orbitOf.length);

  const pixels = new Uint8Array(SIZE * SIZE * 3);
  const samples = SUPERSAMPLE * SUPERSAMPLE;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const sum = [0, 0, 0];
      for (let dy = 0; dy < SUPERSAMPLE; dy++) {
        for (let dx = 0; dx < SUPERSAMPLE; dx++) {
          // An unpainted pixel is 0: black.
          const rgb = unpackRgb(drawn[(y * SUPERSAMPLE + dy) * side + x * SUPERSAMPLE + dx]);
          for (let channel = 0; channel < 3; channel++) sum[channel] += rgb[channel];
        }
      }
      for (let channel = 0; channel < 3; channel++) {
        pixels[(y * SIZE + x) * 3 + channel] = Math.round(sum[channel] / samples);
      }
    }
  }
  return pixels;
}

function pngChunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

// A PNG of size x size RGB bytes (8 bits a channel, no alpha).
function encodePng(pixels, size) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bits per channel
  header[9] = 2; // color type: RGB
  // Each row is its filter type (0: none) followed by its bytes.
  const rowBytes = size * 3;
  const rows = Buffer.alloc((rowBytes + 1) * size);
  for (let y = 0; y < size; y++) {
    rows.set(pixels.subarray(y * rowBytes, (y + 1) * rowBytes), y * (rowBytes + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(rows, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

const root = new URL('../', import.meta.url);
const force = process.argv.includes('--force');
mkdirSync(new URL('images/thumbs/', root), { recursive: true });

// The examples, then the math pages' plots that are not among them.
const plots = new Map();
for (const plot of [...EXAMPLES, ...pageImages().filter((page) => page.file)]) {
  plots.set(thumbnailPath(plot), plot);
}

for (const [path, { n, w, c }] of plots) {
  const file = new URL(path, root);
  if (!force && existsSync(file)) continue;
  const png = encodePng(rasterize(computeGaussianPeriods(n, w), c), SIZE);
  writeFileSync(file, png);
  console.log(`${path} (${Math.round(png.length / 1024)} KB)`);
}

// Renders the home page's tile image for every gallery preset:
//   node scripts/render-thumbnails.mjs [--force]
// writes images/thumbs/gaussian-period-n<n>-w<w>-c<c>.png for each preset in
// modules/config.js that has none yet (--force: for every preset). Run it
// after adding a preset. It needs only Node: the points come from the
// worker's own computation and the PNG is written here.
//
// A tile shows the plot alone, filling a black square: no axes or grid.

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { GALLERY_PRESETS } from '../modules/config.js';
import { computeGaussianPeriods } from '../compute/gaussian-periods.js';
import { countDistinctPoints } from '../compute/distinct-points.js';
import { plotMaxAbs } from '../modules/plot-layout.js';
import { buildPalette, getColorClass } from '../modules/color-utils.js';
import { thumbnailPath } from '../modules/home/mosaic.js';
import { PLOT_RADIUS_FRACTION, pointSize } from '../modules/home/tile-plot.js';

// The image's side in pixels. The largest tile is about this wide on a
// laptop screen; the others scale it down.
const SIZE = 640;
// Each image pixel is the average of SUPERSAMPLE x SUPERSAMPLE drawn pixels,
// which smooths the points' edges.
const SUPERSAMPLE = 2;

// 'rgb(r,g,b)' as [r, g, b].
function parseRgb(color) {
  return color.match(/\d+/g).map(Number);
}

// The plot as SIZE x SIZE RGB bytes, row by row: each point a square in its
// color class's color, drawn in order of k as the visualizer does.
function rasterize({ orbitOf, reals, imags }, colorCount) {
  const side = SIZE * SUPERSAMPLE;
  const point = pointSize(countDistinctPoints(reals, imags), SIZE) * SUPERSAMPLE;
  const drawn = new Uint8Array(side * side * 3);
  const palette = buildPalette(colorCount).map(parseRgb);
  const scale = (PLOT_RADIUS_FRACTION * side) / plotMaxAbs(reals, imags);
  const center = side / 2;

  for (let k = 0; k < orbitOf.length; k++) {
    const [r, g, b] = palette[getColorClass(k, colorCount)];
    const orbit = orbitOf[k];
    const x0 = Math.round(center + reals[orbit] * scale - point / 2);
    const y0 = Math.round(center - imags[orbit] * scale - point / 2);
    for (let y = y0; y < y0 + point; y++) {
      if (y < 0 || y >= side) continue;
      for (let x = x0; x < x0 + point; x++) {
        if (x < 0 || x >= side) continue;
        const i = (y * side + x) * 3;
        drawn[i] = r;
        drawn[i + 1] = g;
        drawn[i + 2] = b;
      }
    }
  }

  const pixels = new Uint8Array(SIZE * SIZE * 3);
  const samples = SUPERSAMPLE * SUPERSAMPLE;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      for (let channel = 0; channel < 3; channel++) {
        let sum = 0;
        for (let dy = 0; dy < SUPERSAMPLE; dy++) {
          for (let dx = 0; dx < SUPERSAMPLE; dx++) {
            sum += drawn[((y * SUPERSAMPLE + dy) * side + x * SUPERSAMPLE + dx) * 3 + channel];
          }
        }
        pixels[(y * SIZE + x) * 3 + channel] = Math.round(sum / samples);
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

for (const preset of GALLERY_PRESETS) {
  const file = new URL(thumbnailPath(preset), root);
  if (!force && existsSync(file)) continue;
  const { n, w, c } = preset;
  const png = encodePng(rasterize(computeGaussianPeriods(n, w), c), SIZE);
  writeFileSync(file, png);
  console.log(`${thumbnailPath(preset)} (${Math.round(png.length / 1024)} KB)`);
}

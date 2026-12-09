// Paints a plot's points straight into an image's pixels: each point a square
// of whole pixels in its color class's color, later points over earlier ones.
// Writing a pixel costs a few nanoseconds where a canvas fillRect costs about
// a microsecond, which is what lets a plot of millions of points be drawn
// point by point. Pure functions: the big plots of the visualizer and of the
// embedded plots put the pixels on a canvas (points-layer.js), the color
// strip's previews put them on theirs with putImageData (color-filter.js), and
// scripts/render-thumbnails.mjs writes them to a PNG.
//
// The pixels are a Uint32Array over the image's RGBA bytes (ImageData's
// layout), row by row, one element per pixel. 0 is a transparent pixel.

// Whether a Uint32Array stores its low byte first, as nearly every machine
// does: the order of the R, G, B and A bytes inside an element depends on it.
const LITTLE_ENDIAN = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

// The pixel value of the opaque color (r, g, b), each 0 to 255.
export function packRgb(r, g, b) {
  return LITTLE_ENDIAN
    ? ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0
    : ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0;
}

// [r, g, b] of a pixel value.
export function unpackRgb(pixel) {
  return LITTLE_ENDIAN
    ? [pixel & 255, (pixel >>> 8) & 255, (pixel >>> 16) & 255]
    : [pixel >>> 24, (pixel >>> 16) & 255, (pixel >>> 8) & 255];
}

// Each palette's pixel values. A palette array is never changed in place, so
// the values hold for as long as it lives, and a caller that compares them by
// identity (points-layer.js) sees the same array for the same palette.
const packedPalettes = new WeakMap();

// The pixel value of each color of a palette of 'rgb(r,g,b)' strings
// (color-utils.js's buildPalette), by color class.
export function packPalette(palette) {
  let packed = packedPalettes.get(palette);
  if (!packed) {
    packed = Uint32Array.from(palette, (color) => packRgb(...color.match(/\d+/g).map(Number)));
    packedPalettes.set(palette, packed);
  }
  return packed;
}

// Paint points into pixels, an image of width by height.
//
// points: { orbitOf, reals, imags }; point k is reals[o] + i imags[o] for
//   o = orbitOf[k] (state.js).
// layout: { originX, originY, scale, size }, in pixels. The point (re, im) is
//   centered on (originX + re * scale, originY - im * scale) and drawn as a
//   square of size by size pixels (size a whole number), placed on whole
//   pixels. The parts of a square outside the image are left out.
// colors: the pixel value of each color class (packPalette); point k has
//   class k mod colorCount.
// from, to: paint the k from..to-1 in increasing order; or, with order (an
//   array of k), paint order[from..to-1] in that order.
// shown: if given, shown[c] says whether class c is painted.
//
// A later point overwrites an earlier one, so painting every k below a count
// in order leaves each pixel in the color of the largest k that covers it.
// That is also what painting only the last k of each orbit, in increasing
// order (draw-order.js), leaves: the two give the same pixels, and so does
// painting 0..a and then a..b in place of 0..b.
export function paintPoints(
  pixels,
  width,
  height,
  points,
  layout,
  colors,
  colorCount,
  from,
  to,
  { order = null, shown = null } = {}
) {
  const { orbitOf, reals, imags } = points;
  const { originX, originY, scale, size } = layout;
  const half = size / 2;

  for (let i = from; i < to; i++) {
    const k = order ? order[i] : i;
    const colorClass = k % colorCount;
    if (shown && !shown[colorClass]) continue;

    const orbit = orbitOf[k];
    const x0 = Math.round(originX + reals[orbit] * scale - half);
    const y0 = Math.round(originY - imags[orbit] * scale - half);
    const color = colors[colorClass];

    if (size === 1) {
      if (x0 >= 0 && x0 < width && y0 >= 0 && y0 < height) pixels[y0 * width + x0] = color;
      continue;
    }

    const left = x0 < 0 ? 0 : x0;
    const right = x0 + size > width ? width : x0 + size;
    const top = y0 < 0 ? 0 : y0;
    const bottom = y0 + size > height ? height : y0 + size;
    for (let y = top; y < bottom; y++) {
      const row = y * width;
      for (let x = left; x < right; x++) pixels[row + x] = color;
    }
  }
}

const colorCache = new Map();

// HSV to RGB conversion with cache (avoids repeated color calculations)
export function hsvToRgb(h, s, v) {
  const key = `${h},${s},${v}`;
  if (colorCache.has(key)) return colorCache.get(key);

  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r, g, b;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const rgb = `rgb(${((r + m) * 255) | 0},${((g + m) * 255) | 0},${((b + m) * 255) | 0})`;
  colorCache.set(key, rgb);
  return rgb;
}

// Generate evenly-spaced hue palette with given color count, at HSV value
// `value` (saturation 0.9). The plot uses value 1: bright colors on black.
export function buildPalette(colorCount, value = 1.0) {
  const palette = [];
  for (let i = 0; i < colorCount; i++) {
    palette.push(hsvToRgb((360 * i) / colorCount, 0.9, value));
  }
  return palette;
}

// HSV value of the light PNG download's palette: the same hues, darker, so
// that every one stands out from white. At value 1 yellow is 1.07:1 against
// white, cyan 1.25:1 and green 1.37:1; at 0.6 the least, yellow, is 3.0:1
// (WCAG's minimum for graphics).
export const LIGHT_EXPORT_PALETTE_VALUE = 0.6;

// Color class of point k: k mod the color modulus, never negative.
export function getColorClass(k, colorModulus) {
  return ((k % colorModulus) + colorModulus) % colorModulus;
}

const colorCache = new Map();

// HSV to RGB conversion with cache (avoids repeated color calculations)
export function hsvToRgb(h, s, v) {
  const key = `${h},${s},${v}`;
  if (colorCache.has(key)) return colorCache.get(key);

  const c = v * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;

  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];

  const rgb = `rgb(${(r + m) * 255 | 0},${(g + m) * 255 | 0},${(b + m) * 255 | 0})`;
  colorCache.set(key, rgb);
  return rgb;
}

// Generate evenly-spaced hue palette with given color count
export function buildPalette(colorCount) {
  const palette = [];
  for (let i = 0; i < colorCount; i++) {
    palette.push(hsvToRgb((360 * i) / colorCount, 0.9, 1.0));
  }
  return palette;
}

// Interleave opposite sides of the palette so consecutive classes contrast.
export function buildContrastingClassOrder(colorCount) {
  const order = [];
  const splitIndex = Math.ceil(colorCount / 2);

  for (let classIndex = 0; classIndex < splitIndex; classIndex++) {
    order.push(classIndex);

    const oppositeClass = classIndex + splitIndex;
    if (oppositeClass < colorCount) {
      order.push(oppositeClass);
    }
  }

  return order;
}

// Color class of point k: k mod the color modulus, never negative.
export function getColorClass(k, colorModulus) {
  return ((k % colorModulus) + colorModulus) % colorModulus;
}

// Drawing order of points 0..n-1, as their indices k: null in 'number' mode
// (by k); in 'colorClass' mode a Uint32Array grouping them by color class, the
// classes in buildContrastingClassOrder's order, each class by increasing k.
export function buildDrawOrder(n, colorCount, plotMode) {
  if (plotMode !== 'colorClass' || n === 0) return null;

  const order = new Uint32Array(n);
  let i = 0;
  for (const classIndex of buildContrastingClassOrder(colorCount)) {
    for (let k = classIndex; k < n; k += colorCount) order[i++] = k;
  }
  return order;
}

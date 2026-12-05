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

// [r, g, b] (0-255) of a CSS color written as #rgb, #rrggbb or rgb(r, g, b)
// (the forms buildPalette and styles.css use), or null for any other form.
export function parseRgb(color) {
  const text = color.trim().toLowerCase();

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text);
  if (hex) {
    const digits = hex[1].length === 3
      ? hex[1].split('').map(d => d + d)
      : hex[1].match(/../g);
    return digits.map(d => parseInt(d, 16));
  }

  const rgb = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(text);
  if (rgb) return rgb.slice(1, 4).map(Number);

  return null;
}

// WCAG relative luminance of an sRGB color [r, g, b] (0-255): 0 black, 1 white.
export function relativeLuminance([r, g, b]) {
  const linear = c => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

// WCAG contrast ratio of two colors [r, g, b], from 1 (equal) to 21 (black on white).
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// The CSS color color, darkened just enough (same hue, every channel scaled
// down) to have contrast at least minRatio against the CSS color background.
// A color that already has it comes back unchanged, as given. Meant for a
// light background: darkening only lowers the contrast against a dark one.
export function darkenToContrast(color, background, minRatio) {
  const rgb = parseRgb(color);
  const bg = parseRgb(background);
  if (!rgb || !bg || contrastRatio(rgb, bg) >= minRatio) return color;

  const scaled = f => rgb.map(c => Math.floor(c * f));

  // Contrast grows as f falls (the background is lighter than the color), so
  // bisect for the largest scale that reaches minRatio.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (contrastRatio(scaled(mid), bg) >= minRatio) lo = mid;
    else hi = mid;
  }

  const [r, g, b] = scaled(lo);
  return `rgb(${r},${g},${b})`;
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

// Map point index to color class via modular arithmetic
export function getColorClass(point, colorModulus) {
  return ((point.k % colorModulus) + colorModulus) % colorModulus;
}

// Drawing order of the points: as given in 'number' mode; in 'colorClass' mode
// grouped by color class, in buildContrastingClassOrder's order of classes.
export function buildOrderedPoints(points, colorCount, plotMode) {
  if (plotMode !== 'colorClass' || points.length === 0) {
    return points;
  }

  const buckets = Array.from({ length: colorCount }, () => []);
  for (const point of points) {
    buckets[getColorClass(point, colorCount)].push(point);
  }

  const orderedPoints = new Array(points.length);
  let orderedIndex = 0;

  for (const classIndex of buildContrastingClassOrder(colorCount)) {
    const bucket = buckets[classIndex];
    for (const point of bucket) {
      orderedPoints[orderedIndex++] = point;
    }
  }

  return orderedPoints;
}

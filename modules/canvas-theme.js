// The colors the plot canvas and the color strip are drawn in, for the site's
// theme (theme.js). They live in styles.css as custom properties: :root holds
// the dark theme's, html[data-theme="light"] the light theme's. The PNG
// download is the canvas, so it follows too.

import { darkenToContrast } from './color-utils.js';

// Each field of a canvas theme and the custom property it is read from.
export const CANVAS_THEME_PROPERTIES = {
  background: '--canvas-bg',
  axes: '--canvas-axes',
  grid: '--canvas-grid',
  trackedRing: '--canvas-tracked-ring',
  boxZoomStroke: '--canvas-box-zoom-stroke',
  boxZoomFill: '--canvas-box-zoom-fill',
  pointMinContrast: '--canvas-point-min-contrast'
};

// The canvas theme from getProperty(name), which returns a custom property's
// value as getComputedStyle does (a string, maybe with spaces around it).
// pointMinContrast is a number: the least contrast a point's color must have
// against the background (1 keeps the palette as it is).
export function readCanvasTheme(getProperty) {
  const theme = {};
  for (const [field, property] of Object.entries(CANVAS_THEME_PROPERTIES)) {
    theme[field] = getProperty(property).trim();
  }
  theme.pointMinContrast = Number(theme.pointMinContrast);
  return theme;
}

// palette (one CSS color per color class) as drawn on a theme's background:
// each color darkened only as far as it needs to reach pointMinContrast.
export function themedPalette(palette, theme) {
  return palette.map(color =>
    darkenToContrast(color, theme.background, theme.pointMinContrast)
  );
}

let current = null;              // the theme in use, read on first need
let paletteCache = new WeakMap(); // state.plot.palette -> its themed palette

// The canvas theme in use.
export function canvasTheme() {
  if (!current) {
    const style = getComputedStyle(document.documentElement);
    current = readCanvasTheme(name => style.getPropertyValue(name));
  }
  return current;
}

// palette as drawn in the theme in use (computed once per palette and theme).
export function currentPalette(palette) {
  let themed = paletteCache.get(palette);
  if (!themed) {
    themed = themedPalette(palette, canvasTheme());
    paletteCache.set(palette, themed);
  }
  return themed;
}

// Call onChange after each theme switch, once the new colors are in use.
export function onCanvasThemeChange(onChange) {
  window.addEventListener('themechange', () => {
    current = null;
    paletteCache = new WeakMap();
    onChange();
  });
}

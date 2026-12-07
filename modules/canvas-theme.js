// The colors the plot canvas is drawn in. They live in styles.css as custom
// properties on :root, beside the CSS that uses them too (the background of
// .canvas-wrap and of the color strip's previews, .color-preview-canvas, is
// var(--canvas-bg)). Both site themes use them: the plot
// stays dark in light mode, so nothing is redrawn when the theme changes. The
// PNG download is the canvas, so it has them too. The light PNG download (for
// printing) is drawn in colors of its own, also custom properties on :root.

// Each field of the canvas colors and the custom property it is read from.
export const CANVAS_THEME_PROPERTIES = {
  background: '--canvas-bg',
  axes: '--canvas-axes',
  grid: '--canvas-grid',
  trackedRing: '--canvas-tracked-ring',
  boxZoomStroke: '--canvas-box-zoom-stroke',
  boxZoomFill: '--canvas-box-zoom-fill'
};

// Each field of the light PNG download's colors and its custom property. The
// download has no box being dragged, so no box-zoom colors.
export const LIGHT_EXPORT_THEME_PROPERTIES = {
  background: '--canvas-export-light-bg',
  axes: '--canvas-export-light-axes',
  grid: '--canvas-export-light-grid',
  trackedRing: '--canvas-export-light-tracked-ring'
};

// The colors named by properties (a field -> custom property map, by default
// the canvas's) from getProperty(name), which returns a custom property's
// value as getComputedStyle does (a string, maybe with spaces around it).
export function readCanvasTheme(getProperty, properties = CANVAS_THEME_PROPERTIES) {
  const theme = {};
  for (const [field, property] of Object.entries(properties)) {
    theme[field] = getProperty(property).trim();
  }
  return theme;
}

// Each set of colors, read from styles.css on first need.
const cache = new Map();

function readTheme(properties) {
  if (!cache.has(properties)) {
    const style = getComputedStyle(document.documentElement);
    cache.set(
      properties,
      readCanvasTheme((name) => style.getPropertyValue(name), properties)
    );
  }
  return cache.get(properties);
}

// The canvas colors.
export function canvasTheme() {
  return readTheme(CANVAS_THEME_PROPERTIES);
}

// The light PNG download's colors.
export function lightExportTheme() {
  return readTheme(LIGHT_EXPORT_THEME_PROPERTIES);
}

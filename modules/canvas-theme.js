// The colors the plot canvas and the color strip's previews are drawn in. They
// live in styles.css as custom properties on :root, beside the CSS that uses
// them too (.canvas-wrap's background). Both site themes use them: the plot
// stays dark in light mode, so nothing is redrawn when the theme changes. The
// PNG download is the canvas, so it has them too.

// Each field of the canvas colors and the custom property it is read from.
export const CANVAS_THEME_PROPERTIES = {
  background: '--canvas-bg',
  axes: '--canvas-axes',
  grid: '--canvas-grid',
  trackedRing: '--canvas-tracked-ring',
  boxZoomStroke: '--canvas-box-zoom-stroke',
  boxZoomFill: '--canvas-box-zoom-fill'
};

// The canvas colors from getProperty(name), which returns a custom property's
// value as getComputedStyle does (a string, maybe with spaces around it).
export function readCanvasTheme(getProperty) {
  const theme = {};
  for (const [field, property] of Object.entries(CANVAS_THEME_PROPERTIES)) {
    theme[field] = getProperty(property).trim();
  }
  return theme;
}

let current = null; // read from styles.css on first need

// The canvas colors.
export function canvasTheme() {
  if (!current) {
    const style = getComputedStyle(document.documentElement);
    current = readCanvasTheme((name) => style.getPropertyValue(name));
  }
  return current;
}

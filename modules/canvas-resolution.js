// Sharp canvases on high-density screens: the backing store gets
// devicePixelRatio pixels per CSS pixel, and the context is scaled so drawing
// code keeps working in CSS pixels.

// Pixel-ratio caps, bounding the cost on very dense screens: the demo canvases
// up to 2, the full-window backgrounds (redrawn every frame) up to 1.5.
export const DEMO_MAX_PIXEL_RATIO = 2;
export const BACKGROUND_MAX_PIXEL_RATIO = 1.5;

// Sizes canvas for a CSS box of cssWidth by cssHeight and scales ctx to it
// (by the rounded size over the CSS size, so a fractional ratio maps the CSS
// box exactly onto the canvas). Resizing clears the canvas, so it is resized
// only when the size changes; changed says whether it was. Returns the ratio
// used.
export function fitCanvas(
  canvas,
  ctx,
  cssWidth,
  cssHeight,
  maxRatio,
  devicePixelRatio = globalThis.devicePixelRatio
) {
  const ratio = Math.min(devicePixelRatio || 1, maxRatio);
  const width = Math.round(cssWidth * ratio);
  const height = Math.round(cssHeight * ratio);
  const changed = canvas.width !== width || canvas.height !== height;
  if (changed) {
    canvas.width = width;
    canvas.height = height;
  }
  const scaleX = cssWidth > 0 ? width / cssWidth : ratio;
  const scaleY = cssHeight > 0 ? height / cssHeight : ratio;
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  return { ratio, changed };
}

// Calls callback whenever devicePixelRatio changes (browser zoom, or the
// window moving to a screen of another density). Returns a function that
// stops. Browsers without the resolution media query (Safari before 16) never
// report a change; zooming still fires resize there.
export function onPixelRatioChange(callback, win = globalThis) {
  let query = null;
  const add = (q) =>
    typeof q.addEventListener === 'function'
      ? q.addEventListener('change', handleChange)
      : q.addListener(handleChange);
  const remove = (q) =>
    typeof q.removeEventListener === 'function'
      ? q.removeEventListener('change', handleChange)
      : q.removeListener(handleChange);
  // A query matches only the ratio it was made for: re-made after each change.
  const listen = () => {
    query = win.matchMedia(`(resolution: ${win.devicePixelRatio}dppx)`);
    add(query);
  };
  function handleChange() {
    remove(query);
    listen();
    callback();
  }
  listen();
  return () => remove(query);
}

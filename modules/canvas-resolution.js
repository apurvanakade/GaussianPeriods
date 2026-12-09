// Following the screen's pixel density, for canvases sized in device pixels
// (canvas-renderer.js's syncCanvasSize).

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

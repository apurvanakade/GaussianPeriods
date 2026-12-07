// A canvas that shows the first `count` points of a plot, painted pixel by
// pixel (pixel-painter.js) on a transparent background. It remembers what it
// last showed: asked for the same picture with more points, it paints only
// the new ones, which is what makes an animation that adds points in order of
// k cheap; asked for anything else (another plot, layout, size, palette or
// selection, or fewer points), it paints the picture again from nothing.
//
// The visualizer keeps one off screen for its big plots and draws it over the
// axes and grid (canvas-renderer.js); the home page's live tile is one
// (home/live-plot.js).

import { paintPoints } from './pixel-painter.js';

// Whether two pictures differ only in how many points they show.
function samePicture(a, b) {
  return (
    a.points.orbitOf === b.points.orbitOf &&
    a.points.reals === b.points.reals &&
    a.points.imags === b.points.imags &&
    a.colors === b.colors &&
    a.colorCount === b.colorCount &&
    (a.shownKey ?? '') === (b.shownKey ?? '') &&
    a.layout.originX === b.layout.originX &&
    a.layout.originY === b.layout.originY &&
    a.layout.scale === b.layout.scale &&
    a.layout.size === b.layout.size
  );
}

// canvas: the canvas the points are put on. Its size is the image's: set it
// with resize, or leave it to the canvas's owner.
export function createPointsLayer(canvas) {
  const ctx = canvas.getContext('2d');
  let image = null; // the canvas's pixels, as ImageData
  let pixels = null; // the same bytes, one element per pixel
  let painted = null; // the picture in pixels, as show was given it; null: none

  return {
    canvas,

    // Give the canvas this size, in pixels. A canvas that changes size is
    // cleared; show then paints its picture again.
    resize(width, height) {
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    },

    // Show the first picture.count points of a picture:
    //   points, layout, colors, colorCount: as paintPoints takes them.
    //   shown: paintPoints' shown, or null for every color class; shownKey: a
    //     string that differs whenever shown does.
    //   count: how many points are shown, k = 0 .. count - 1.
    //   order(): optional. The k to paint for the whole picture, one per orbit
    //     (draw-order.js), used when the picture is painted from nothing:
    //     far fewer than count for a plot with long orbits.
    // Returns whether the canvas changed.
    show(picture) {
      const { width, height } = canvas;
      if (width === 0 || height === 0) {
        image = pixels = painted = null;
        return false;
      }
      if (!image || image.width !== width || image.height !== height) {
        image = ctx.createImageData(width, height);
        pixels = new Uint32Array(image.data.buffer);
        painted = null;
      }

      const { points, layout, colors, colorCount, count } = picture;
      const options = { shown: picture.shown ?? null };
      const more = painted !== null && samePicture(painted, picture) && count >= painted.count;
      if (more && count === painted.count) return false;

      if (more) {
        paintPoints(
          pixels,
          width,
          height,
          points,
          layout,
          colors,
          colorCount,
          painted.count,
          count,
          options
        );
      } else {
        pixels.fill(0);
        const order = picture.order ? picture.order() : null;
        if (order) options.order = order;
        const to = order ? order.length : count;
        paintPoints(pixels, width, height, points, layout, colors, colorCount, 0, to, options);
      }

      // A copy of what samePicture reads: the caller may change its objects
      // in place (state.plot gets new arrays when another plot is computed).
      painted = {
        points: { orbitOf: points.orbitOf, reals: points.reals, imags: points.imags },
        layout: { ...layout },
        colors,
        colorCount,
        shownKey: picture.shownKey,
        count
      };
      ctx.putImageData(image, 0, 0);
      return true;
    },

    // Show nothing: a transparent canvas.
    clear() {
      painted = null;
      if (!image) return;
      pixels.fill(0);
      ctx.putImageData(image, 0, 0);
    }
  };
}

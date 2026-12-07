import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPointsLayer } from '../modules/points-layer.js';
import { packRgb } from '../modules/pixel-painter.js';

const RED = packRgb(255, 0, 0);
const GREEN = packRgb(0, 255, 0);

// A canvas of width by height whose context records what is put on it:
// canvas.shown is the pixels last put (a copy), canvas.puts how many times.
// Changing its size clears it, as a real canvas does.
function fakeCanvas(width, height) {
  const canvas = {
    puts: 0,
    shown: null,
    images: 0,
    getContext(type) {
      assert.equal(type, '2d');
      return {
        createImageData(w, h) {
          canvas.images++;
          return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
        },
        putImageData(image, x, y) {
          assert.deepEqual([x, y], [0, 0]);
          assert.deepEqual([image.width, image.height], [canvas.width, canvas.height]);
          canvas.puts++;
          canvas.shown = new Uint32Array(image.data.buffer.slice(0));
        }
      };
    }
  };
  let w = width;
  let h = height;
  Object.defineProperty(canvas, 'width', {
    get: () => w,
    set(value) {
      w = value;
      canvas.shown = null;
    }
  });
  Object.defineProperty(canvas, 'height', {
    get: () => h,
    set(value) {
      h = value;
      canvas.shown = null;
    }
  });
  return canvas;
}

// Six points in a row, one pixel apart from x = 0, in two orbits' worth of k:
// k and k + 3 share a place, so the later one recolors it.
function rowPoints() {
  return {
    orbitOf: Int32Array.of(0, 1, 2, 0, 1, 2),
    reals: Float64Array.of(0, 1, 2),
    imags: Float64Array.of(0, 0, 0)
  };
}

// A picture of the first count points of rowPoints, k even red and k odd green.
function picture(count, overrides = {}) {
  return {
    points: rowPoints.points,
    layout: { originX: 0.5, originY: 0.5, scale: 1, size: 1 },
    colors: picture.colors,
    colorCount: 2,
    count,
    ...overrides
  };
}
rowPoints.points = rowPoints();
picture.colors = Uint32Array.of(RED, GREEN);

// The canvas's pixels as letters.
function letters(canvas) {
  return [...canvas.shown].map((p) => (p === RED ? 'r' : p === GREEN ? 'g' : '.')).join('');
}

// Wrap the points' arrays so that reading orbitOf[k] is counted: how many
// points a show painted.
function countingPoints() {
  const points = rowPoints();
  const counted = { reads: 0, reals: points.reals, imags: points.imags };
  counted.orbitOf = new Proxy(points.orbitOf, {
    get(target, key) {
      if (typeof key === 'string' && /^\d+$/.test(key)) counted.reads++;
      return target[key];
    }
  });
  return counted;
}

test('show paints the first count points and puts them on the canvas', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  assert.equal(layer.canvas, canvas);
  assert.equal(layer.show(picture(2)), true);
  assert.equal(letters(canvas), 'rg..');
  assert.equal(canvas.puts, 1);
});

test('the same picture with more points paints only the new ones', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  const points = countingPoints();
  layer.show(picture(2, { points }));
  assert.equal(points.reads, 2);

  assert.equal(layer.show(picture(5, { points })), true);
  assert.equal(points.reads, 5, 'three more points painted');
  // k = 3 (green) covers k = 0, k = 4 (red) covers k = 1.
  assert.equal(letters(canvas), 'grr.');

  assert.equal(layer.show(picture(6, { points })), true);
  assert.equal(points.reads, 6);
  assert.equal(letters(canvas), 'grg.');
  assert.equal(canvas.puts, 3);
  assert.equal(canvas.images, 1, 'one image for all of them');
});

test('the same picture with the same count changes nothing', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  layer.show(picture(4));
  assert.equal(layer.show(picture(4)), false);
  // A new layout object with the same numbers is the same picture.
  assert.equal(layer.show(picture(4, { layout: { ...picture(4).layout } })), false);
  assert.equal(canvas.puts, 1);
});

test('fewer points paints the picture again from nothing', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  layer.show(picture(6));
  assert.equal(letters(canvas), 'grg.');
  assert.equal(layer.show(picture(2)), true);
  assert.equal(letters(canvas), 'rg..');
  assert.equal(layer.show(picture(0)), true);
  assert.equal(letters(canvas), '....');
});

test('another layout, palette, color count, selection or plot paints again from nothing', () => {
  const others = {
    'origin x': { layout: { originX: 1.5, originY: 0.5, scale: 1, size: 1 } },
    'origin y': { layout: { originX: 0.5, originY: 5, scale: 1, size: 1 } },
    scale: { layout: { originX: 0.5, originY: 0.5, scale: 0.1, size: 1 } },
    size: { layout: { originX: 0.5, originY: 0.5, scale: 1, size: 2 } },
    palette: { colors: Uint32Array.of(GREEN, RED) },
    'color count': { colorCount: 1 },
    selection: { shown: Uint8Array.of(1, 0), shownKey: '0' },
    plot: { points: rowPoints() }
  };
  for (const [name, change] of Object.entries(others)) {
    const canvas = fakeCanvas(4, 1);
    const layer = createPointsLayer(canvas);
    layer.show(picture(3));
    assert.equal(layer.show(picture(4, change)), true, name);

    const fresh = fakeCanvas(4, 1);
    createPointsLayer(fresh).show(picture(4, change));
    assert.deepEqual(canvas.shown, fresh.shown, `${name}: as painted from nothing`);
  }
});

test('a plot changed in place (new arrays on the same object) is another picture', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  const plot = rowPoints();
  layer.show(picture(6, { points: plot }));
  assert.equal(letters(canvas), 'grg.');

  // As state.plot gets another plot's arrays.
  plot.orbitOf = Int32Array.of(0, 0, 0, 0, 0, 0);
  plot.reals = Float64Array.of(3);
  plot.imags = Float64Array.of(0);
  assert.equal(layer.show(picture(6, { points: plot })), true);
  assert.equal(letters(canvas), '...g');
});

test('a selection shows only its color classes, also for the points added later', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  const selection = { shown: Uint8Array.of(0, 1), shownKey: '1' };
  layer.show(picture(2, selection));
  assert.equal(letters(canvas), '.g..');
  layer.show(picture(6, selection));
  // Only the odd k: 1, 3 and 5, one on each place.
  assert.equal(letters(canvas), 'ggg.');
});

test('order() gives the k to paint from nothing, and is not asked when points are added', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  let asked = 0;
  // The last k of each orbit among k < 5: 2, 3, 4.
  const order = () => {
    asked++;
    return Uint32Array.of(2, 3, 4);
  };
  const points = countingPoints();
  layer.show(picture(5, { points, order }));
  assert.equal(asked, 1);
  assert.equal(points.reads, 3, 'one point per orbit');
  assert.equal(letters(canvas), 'grr.');

  layer.show(picture(6, { points, order }));
  assert.equal(asked, 1);
  assert.equal(points.reads, 4);
  assert.equal(letters(canvas), 'grg.');
});

test('resize changes the canvas, and the next show paints the picture at the new size', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  layer.show(picture(3));
  layer.resize(4, 1);
  assert.notEqual(canvas.shown, null, 'the same size clears nothing');
  assert.equal(layer.show(picture(3)), false);

  layer.resize(2, 2);
  assert.deepEqual([canvas.width, canvas.height], [2, 2]);
  assert.equal(canvas.shown, null, 'the canvas was cleared');
  assert.equal(layer.show(picture(3)), true);
  assert.equal(letters(canvas), 'rg..');
  assert.equal(canvas.images, 2);
});

test('a canvas resized by its owner is painted again by the next show', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  layer.show(picture(3));
  canvas.width = 3;
  assert.equal(layer.show(picture(3)), true);
  assert.equal(letters(canvas), 'rgr');
});

test('a canvas with no area shows nothing, and paints once it has one', () => {
  const canvas = fakeCanvas(0, 0);
  const layer = createPointsLayer(canvas);
  assert.equal(layer.show(picture(3)), false);
  assert.equal(canvas.puts, 0);
  layer.clear();
  assert.equal(canvas.puts, 0);
  layer.resize(4, 1);
  assert.equal(layer.show(picture(3)), true);
  assert.equal(letters(canvas), 'rgr.');
});

test('clear empties the canvas, and the next show paints from nothing', () => {
  const canvas = fakeCanvas(4, 1);
  const layer = createPointsLayer(canvas);
  layer.show(picture(6));
  layer.clear();
  assert.equal(letters(canvas), '....');
  assert.equal(layer.show(picture(6)), true);
  assert.equal(letters(canvas), 'grg.');
  assert.equal(layer.show(picture(1)), true);
  assert.equal(letters(canvas), 'r...');
});

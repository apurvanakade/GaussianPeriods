import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitCanvas, onPixelRatioChange } from '../modules/canvas-resolution.js';

function fakeCanvas(width = 300, height = 150) {
  const transforms = [];
  let clears = 0;
  const canvas = {
    get width() {
      return width;
    },
    set width(v) {
      width = v;
      clears++;
    },
    get height() {
      return height;
    },
    set height(v) {
      height = v;
      clears++;
    },
    get clears() {
      return clears;
    }
  };
  const ctx = { setTransform: (...args) => transforms.push(args) };
  return { canvas, ctx, transforms };
}

test('fitCanvas: the backing store is the CSS size times the pixel ratio, and the context is scaled', () => {
  const { canvas, ctx, transforms } = fakeCanvas();
  const result = fitCanvas(canvas, ctx, 602, 402, 2, 2);
  assert.deepEqual([canvas.width, canvas.height], [1204, 804]);
  assert.deepEqual(transforms.at(-1), [2, 0, 0, 2, 0, 0]);
  assert.deepEqual(result, { ratio: 2, changed: true });
});

test('fitCanvas caps the ratio and rounds the size', () => {
  const { canvas, ctx, transforms } = fakeCanvas();
  const { ratio } = fitCanvas(canvas, ctx, 1001, 333, 1.5, 3);
  assert.equal(ratio, 1.5);
  assert.deepEqual([canvas.width, canvas.height], [1502, 500]);
  assert.deepEqual(transforms.at(-1), [1502 / 1001, 0, 0, 500 / 333, 0, 0]);
});

test('fitCanvas at ratio 1 is the CSS size with an identity transform; a missing ratio counts as 1', () => {
  const { canvas, ctx, transforms } = fakeCanvas();
  fitCanvas(canvas, ctx, 640, 480, 2, 1);
  assert.deepEqual([canvas.width, canvas.height], [640, 480]);
  assert.deepEqual(transforms.at(-1), [1, 0, 0, 1, 0, 0]);
  fitCanvas(canvas, ctx, 640, 480, 2, undefined);
  assert.deepEqual(transforms.at(-1), [1, 0, 0, 1, 0, 0]);
});

test('fitCanvas at a fractional ratio scales by the rounded size, so the CSS box maps onto the whole canvas', () => {
  const { canvas, ctx, transforms } = fakeCanvas();
  fitCanvas(canvas, ctx, 333, 101, 2, 1.25);
  assert.deepEqual([canvas.width, canvas.height], [416, 126]);
  const [sx, , , sy] = transforms.at(-1);
  assert.equal(333 * sx, 416);
  assert.equal(101 * sy, 126);
});

test('fitCanvas on a zero-size box makes an empty canvas and scales by the ratio', () => {
  const { canvas, ctx, transforms } = fakeCanvas();
  fitCanvas(canvas, ctx, 0, 0, 2, 2);
  assert.deepEqual([canvas.width, canvas.height], [0, 0]);
  assert.deepEqual(transforms.at(-1), [2, 0, 0, 2, 0, 0]);
});

test('fitCanvas leaves an already fitting canvas alone (resizing would clear it)', () => {
  const { canvas, ctx, transforms } = fakeCanvas();
  fitCanvas(canvas, ctx, 640, 480, 2, 2);
  const clears = canvas.clears;
  const result = fitCanvas(canvas, ctx, 640, 480, 2, 2);
  assert.equal(canvas.clears, clears);
  assert.equal(result.changed, false);
  assert.deepEqual(transforms.at(-1), [2, 0, 0, 2, 0, 0]);
});

test('onPixelRatioChange listens for the current ratio and re-arms after each change', () => {
  const queries = [];
  const win = {
    devicePixelRatio: 1,
    matchMedia(query) {
      const listeners = new Set();
      const mql = {
        query,
        addEventListener: (type, fn) => listeners.add(fn),
        removeEventListener: (type, fn) => listeners.delete(fn),
        fire: () => {
          const fns = [...listeners];
          listeners.clear();
          fns.forEach((fn) => fn());
        },
        listeners
      };
      queries.push(mql);
      return mql;
    }
  };
  let calls = 0;
  const stop = onPixelRatioChange(() => calls++, win);
  assert.equal(queries.at(-1).query, '(resolution: 1dppx)');
  win.devicePixelRatio = 2;
  queries.at(-1).fire();
  assert.equal(calls, 1);
  assert.equal(queries.at(-1).query, '(resolution: 2dppx)');
  win.devicePixelRatio = 1.25;
  queries.at(-1).fire();
  assert.equal(calls, 2);
  assert.equal(queries.at(-1).query, '(resolution: 1.25dppx)');
  stop();
  assert.equal(queries.at(-1).listeners.size, 0);
});

test('onPixelRatioChange falls back to MediaQueryList.addListener', () => {
  const queries = [];
  const win = {
    devicePixelRatio: 1,
    matchMedia(query) {
      const listeners = new Set();
      const mql = {
        query,
        addListener: (fn) => listeners.add(fn),
        removeListener: (fn) => listeners.delete(fn),
        listeners
      };
      queries.push(mql);
      return mql;
    }
  };
  let calls = 0;
  const stop = onPixelRatioChange(() => calls++, win);
  win.devicePixelRatio = 2;
  [...queries[0].listeners].forEach((fn) => fn());
  assert.equal(calls, 1);
  assert.equal(queries[0].listeners.size, 0, 'the old query is let go');
  assert.equal(queries[1].query, '(resolution: 2dppx)');
  assert.equal(queries[1].listeners.size, 1);
  stop();
  assert.equal(queries[1].listeners.size, 0);
});

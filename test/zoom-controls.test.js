import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boxFromCorners, zoomToBox } from '../modules/zoom-controls.js';
import { MAX_ZOOM } from '../modules/config.js';

const viewport = (fields = {}) => ({
  zoomFactor: 1,
  panX: 0,
  panY: 0,
  canvasW: 800,
  canvasH: 600,
  ...fields
});

// Where a canvas point lands after the viewport changes from before to after.
const moved = (before, after, x, y) => [
  after.panX + ((x - before.panX) / before.zoomFactor) * after.zoomFactor,
  after.panY + ((y - before.panY) / before.zoomFactor) * after.zoomFactor
];

test('boxFromCorners works from any pair of opposite corners', () => {
  const box = { x: 10, y: 20, width: 30, height: 40 };
  assert.deepEqual(boxFromCorners({ x: 10, y: 20 }, { x: 40, y: 60 }), box);
  assert.deepEqual(boxFromCorners({ x: 40, y: 60 }, { x: 10, y: 20 }), box);
  assert.deepEqual(boxFromCorners({ x: 10, y: 60 }, { x: 40, y: 20 }), box);
  assert.deepEqual(boxFromCorners({ x: 5, y: 5 }, { x: 5, y: 5 }), {
    x: 5,
    y: 5,
    width: 0,
    height: 0
  });
});

test('zoomToBox fits the box to 90% of the canvas and centers it', () => {
  const before = viewport();
  const after = viewport();
  const box = { x: 100, y: 100, width: 200, height: 100 };
  zoomToBox(after, box);

  // The tighter side: 800/200 = 4, 600/100 = 6, so 4 * 0.9.
  assert.equal(after.zoomFactor, 3.6);
  const [cx, cy] = moved(before, after, 200, 150);
  assert.ok(Math.abs(cx - 400) < 1e-9 && Math.abs(cy - 300) < 1e-9, `${cx},${cy}`);
});

test('zoomToBox composes with an existing zoom and pan', () => {
  const before = viewport({ zoomFactor: 2, panX: -150, panY: 40 });
  const after = { ...before };
  const box = { x: 500, y: 50, width: 100, height: 300 };
  zoomToBox(after, box);

  assert.ok(Math.abs(after.zoomFactor - 2 * 1.8) < 1e-12);
  const [cx, cy] = moved(before, after, 550, 200);
  assert.ok(Math.abs(cx - 400) < 1e-9 && Math.abs(cy - 300) < 1e-9, `${cx},${cy}`);
});

test('zoomToBox stops at MAX_ZOOM but still centers the box', () => {
  const before = viewport({ zoomFactor: MAX_ZOOM / 2 });
  const after = { ...before };
  zoomToBox(after, { x: 390, y: 290, width: 10, height: 10 });

  assert.equal(after.zoomFactor, MAX_ZOOM);
  const [cx, cy] = moved(before, after, 395, 295);
  assert.ok(Math.abs(cx - 400) < 1e-6 && Math.abs(cy - 300) < 1e-6, `${cx},${cy}`);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCsv, downloadFilename, pngCanvas } from '../modules/export.js';
import { createState } from '../modules/state.js';
import { buildPalette, LIGHT_EXPORT_PALETTE_VALUE } from '../modules/color-utils.js';

// A plot of 4 points with colorCount colors.
function plot(colorCount) {
  return {
    orbitOf: Int32Array.of(0, 1, 2, 3),
    reals: Float64Array.of(1, -0.5, -0.5, 0.25),
    imags: Float64Array.of(0, 0.8660254037844386, -0.8660254037844386, 1 / 3),
    colorCount
  };
}

test('downloadFilename names the file after n, w and c', () => {
  assert.equal(downloadFilename({ n: 13, w: 3, c: 4 }, 'png'), 'gaussian-period-n13-w3-c4.png');
  assert.equal(
    downloadFilename({ n: 1001, w: 10, c: 7 }, 'csv'),
    'gaussian-period-n1001-w10-c7.csv'
  );
});

test('downloadFilename falls back to a generic name with no plot', () => {
  assert.equal(downloadFilename(null, 'png'), 'gaussian-period.png');
});

test('buildCsv: header, then one quoted row per point with 10 decimals', () => {
  const lines = buildCsv(plot(2), new Set()).split('\n');
  assert.deepEqual(lines, [
    '"k","Real Part","Imaginary Part","Color"',
    '"0","1.0000000000","0.0000000000","0"',
    '"1","-0.5000000000","0.8660254038","1"',
    '"2","-0.5000000000","-0.8660254038","0"',
    '"3","0.2500000000","0.3333333333","1"'
  ]);
});

test("buildCsv writes every k of an orbit, each with the orbit's point", () => {
  const orbits = {
    orbitOf: Int32Array.of(0, 1, 1, 0),
    reals: Float64Array.of(2, -0.5),
    imags: Float64Array.of(0, 0.25),
    colorCount: 2
  };
  assert.deepEqual(buildCsv(orbits, new Set()).split('\n').slice(1), [
    '"0","2.0000000000","0.0000000000","0"',
    '"1","-0.5000000000","0.2500000000","1"',
    '"2","-0.5000000000","0.2500000000","0"',
    '"3","2.0000000000","0.0000000000","1"'
  ]);
});

test('buildCsv keeps only the selected color classes', () => {
  const lines = buildCsv(plot(2), new Set([1])).split('\n');
  assert.deepEqual(
    lines.slice(1).map((l) => l.split(',')[0]),
    ['"1"', '"3"']
  );
  assert.equal(buildCsv(plot(4), new Set([0, 2])).split('\n').length, 3);
});

test('buildCsv with no points is the header alone', () => {
  const empty = {
    orbitOf: new Int32Array(0),
    reals: new Float64Array(0),
    imags: new Float64Array(0),
    colorCount: 3
  };
  assert.equal(buildCsv(empty, new Set()), '"k","Real Part","Imaginary Part","Color"');
});

test('downloadFilename puts a suffix before the extension', () => {
  assert.equal(
    downloadFilename({ n: 13, w: 3, c: 4 }, 'png', '-light'),
    'gaussian-period-n13-w3-c4-light.png'
  );
  assert.equal(downloadFilename(null, 'png', '-light'), 'gaussian-period-light.png');
});

// A 2D context that records each method call, and each property set as
// ['<name>=', value].
function recordingContext() {
  const calls = [];
  return new Proxy(
    {},
    {
      get: (_, name) => (name === 'calls' ? calls : (...args) => calls.push([name, ...args])),
      set: (_, name, value) => {
        calls.push([`${name}=`, value]);
        return true;
      }
    }
  );
}

// A state with a plot of 4 points in 2 colors on a canvas of 300 x 200 CSS
// pixels at device pixel ratio 2, grid lines on, point 3 tracked.
function exportState() {
  const appState = createState();
  Object.assign(appState.plot, {
    orbitOf: Int32Array.of(0, 1, 2, 3),
    reals: Float64Array.of(1, -0.5, -0.5, 0.25),
    imags: Float64Array.of(0, 0.8660254037844386, -0.8660254037844386, 1 / 3),
    colorCount: 2,
    palette: buildPalette(2),
    trackedK: 3
  });
  Object.assign(appState.viewport, { canvasW: 300, canvasH: 200, dpr: 2 });
  return appState;
}

const lightTheme = {
  background: '#fff',
  axes: 'rgba(0, 0, 0, 0.35)',
  grid: 'rgba(0, 0, 0, 0.12)',
  trackedRing: '#000'
};

const lightPalette = buildPalette(2, LIGHT_EXPORT_PALETTE_VALUE);

// The values set to property name, in order.
function sets(calls, name) {
  return calls.filter((call) => call[0] === `${name}=`).map((call) => call[1]);
}

test('pngCanvas: the dark PNG is the page canvas itself; no other canvas is made', () => {
  const pageCanvas = { width: 600, height: 400 };
  const source = pngCanvas(false, {
    canvas: pageCanvas,
    createCanvas: () => assert.fail('no canvas should be made'),
    state: exportState(),
    theme: null
  });
  assert.equal(source, pageCanvas);
});

test('pngCanvas: the light PNG is a new canvas of the page canvas size, in the light colors', () => {
  const ctx = recordingContext();
  const out = {
    getContext: (type) => {
      assert.equal(type, '2d');
      return ctx;
    }
  };
  const source = pngCanvas(true, {
    canvas: { width: 600, height: 400 },
    createCanvas: () => out,
    state: exportState(),
    theme: lightTheme
  });

  assert.equal(source, out);
  assert.equal(out.width, 600);
  assert.equal(out.height, 400);

  const { calls } = ctx;
  assert.deepEqual(calls[0], ['setTransform', 2, 0, 0, 2, 0, 0]);
  assert.deepEqual(calls[1], ['fillStyle=', '#fff']);
  assert.deepEqual(calls[2], ['fillRect', 0, 0, 300, 200]);
  assert.deepEqual(sets(calls, 'strokeStyle'), [lightTheme.axes, lightTheme.grid, '#000']);
  assert.deepEqual(sets(calls, 'fillStyle').slice(1), [
    lightPalette[0],
    lightPalette[1],
    lightPalette[0],
    lightPalette[1]
  ]);
  assert.equal(calls.filter((call) => call[0] === 'arc').length, 4 + 1); // the points and the ring
});

test('pngCanvas: the light PNG draws only the selected color classes', () => {
  const ctx = recordingContext();
  const appState = exportState();
  appState.selection.colors = new Set([1]);
  pngCanvas(true, {
    canvas: { width: 600, height: 400 },
    createCanvas: () => ({ getContext: () => ctx }),
    state: appState,
    theme: lightTheme
  });
  assert.deepEqual(sets(ctx.calls, 'fillStyle'), ['#fff', lightPalette[1]]);
});

test('pngCanvas: the light PNG with grid lines off and no tracked k', () => {
  const ctx = recordingContext();
  const appState = exportState();
  appState.plot.trackedK = null;
  appState.viewport.showGridlines = false;
  pngCanvas(true, {
    canvas: { width: 600, height: 400 },
    createCanvas: () => ({ getContext: () => ctx }),
    state: appState,
    theme: lightTheme
  });
  assert.deepEqual(sets(ctx.calls, 'strokeStyle'), [lightTheme.axes]);
  assert.deepEqual(sets(ctx.calls, 'fillStyle'), [
    '#fff',
    lightPalette[0],
    lightPalette[1],
    lightPalette[0],
    lightPalette[1]
  ]);
  assert.equal(ctx.calls.filter((call) => call[0] === 'arc').length, 4);
});

test('pngCanvas: the light PNG with the axes off keeps the grid lines', () => {
  const ctx = recordingContext();
  const appState = exportState();
  appState.plot.trackedK = null;
  appState.viewport.showAxes = false;
  pngCanvas(true, {
    canvas: { width: 600, height: 400 },
    createCanvas: () => ({ getContext: () => ctx }),
    state: appState,
    theme: lightTheme
  });
  assert.deepEqual(sets(ctx.calls, 'strokeStyle'), [lightTheme.grid]);
});

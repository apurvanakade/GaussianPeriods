import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUrlParams, urlWithState } from '../modules/url-state.js';

// What parseUrlParams returns for a URL with only n, w and c.
const DEFAULTS = {
  selectedColors: [],
  shown: null,
  play: false,
  speed: null,
  track: null,
  axes: true,
  grid: true,
  view: null
};

test('parseUrlParams reads n, w and c as strings, with defaults when missing', () => {
  assert.deepEqual(parseUrlParams('?n=13&w=3&c=2&selected=-1'), {
    n: '13',
    w: '3',
    c: '2',
    ...DEFAULTS
  });
  assert.deepEqual(parseUrlParams(''), { n: '91205', w: '39626', c: '145', ...DEFAULTS });
});

test('parseUrlParams reads the animation, the tracked k and the display options', () => {
  const params = parseUrlParams('?n=13&w=3&c=1&shown=5&play=1&speed=0.5&track=7&axes=0&grid=0');
  assert.equal(params.shown, 5);
  assert.equal(params.play, true);
  assert.equal(params.speed, 0.5);
  assert.equal(params.track, 7);
  assert.equal(params.axes, false);
  assert.equal(params.grid, false);
});

test('parseUrlParams ignores values that are not what the parameter holds', () => {
  const params = parseUrlParams('?shown=-3&play=yes&speed=fast&track=1.5&axes=off&grid=');
  assert.deepEqual({ ...params, n: 0, w: 0, c: 0 }, { n: 0, w: 0, c: 0, ...DEFAULTS });
  assert.equal(parseUrlParams('?speed=-2').speed, null);
  assert.equal(parseUrlParams('?speed=0').speed, null);
  assert.equal(parseUrlParams('?shown=1e3').shown, null);
});

test('parseUrlParams reads the view, a missing part of it at its default', () => {
  assert.deepEqual(parseUrlParams('?zoom=2.5&x=-0.25&y=1e-3').view, {
    zoom: 2.5,
    x: -0.25,
    y: 0.001
  });
  assert.deepEqual(parseUrlParams('?zoom=4').view, { zoom: 4, x: 0, y: 0 });
  assert.deepEqual(parseUrlParams('?x=1').view, { zoom: 1, x: 1, y: 0 });
  assert.equal(parseUrlParams('?zoom=0&x=1').view, null);
  assert.equal(parseUrlParams('?zoom=2&x=left').view, null);
  assert.equal(parseUrlParams('?n=13').view, null);
});

const HREF = 'https://example.com/visualizer.html';

test('urlWithState writes n, w, c and selected, and leaves out the defaults', () => {
  assert.equal(
    urlWithState(HREF, { n: 13, w: 3, c: 2, selectedColors: [], speed: 1 }).search,
    '?n=13&w=3&c=2&selected=-1'
  );
  assert.equal(
    urlWithState(HREF, { n: 13, w: 3, c: 2, selectedColors: [1, 0] }).search,
    '?n=13&w=3&c=2&selected=1%2C0'
  );
});

test('urlWithState writes everything that is not at its default', () => {
  const url = urlWithState(HREF, {
    n: 13,
    w: 3,
    c: 1,
    selectedColors: [],
    shown: 5,
    play: true,
    speed: 0.25,
    track: 7,
    axes: false,
    grid: false,
    view: { zoom: 2.123456789, x: -0.123456789, y: 0 }
  });
  assert.equal(
    url.search,
    '?n=13&w=3&c=1&selected=-1&shown=5&play=1&speed=0.25&track=7&axes=0&grid=0&zoom=2.1235&x=-0.123457&y=0'
  );
});

test('urlWithState replaces the state already in the address and keeps the rest', () => {
  const url = urlWithState(`${HREF}?ref=mail&n=5&shown=3&play=1&zoom=2&x=1&y=1#top`, {
    n: 13,
    w: 3,
    c: 1,
    selectedColors: []
  });
  assert.equal(url.href, `${HREF}?ref=mail&n=13&w=3&c=1&selected=-1#top`);
});

test('a state written by urlWithState is the state parseUrlParams reads', () => {
  const written = {
    n: '13',
    w: '3',
    c: '1',
    selectedColors: [0],
    shown: 5,
    play: true,
    speed: 4,
    track: 12,
    axes: false,
    grid: true,
    view: { zoom: 3.5, x: 0.25, y: -1.5 }
  };
  assert.deepEqual(parseUrlParams(urlWithState(HREF, written).search), written);
});

test('parseUrlParams: selected=-1, empty or missing means all colors', () => {
  assert.deepEqual(parseUrlParams('?selected=-1').selectedColors, []);
  assert.deepEqual(parseUrlParams('?n=13').selectedColors, []);
  assert.deepEqual(parseUrlParams('?selected=').selectedColors, []);
});

test('parseUrlParams keeps whole, non-negative, distinct selected indices', () => {
  assert.deepEqual(parseUrlParams('?selected=2,0,2').selectedColors, [2, 0]);
  assert.deepEqual(parseUrlParams('?selected=1,x,-3,1.5,,4').selectedColors, [1, 4]);
});

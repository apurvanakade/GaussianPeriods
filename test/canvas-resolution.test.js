import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onPixelRatioChange } from '../modules/canvas-resolution.js';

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

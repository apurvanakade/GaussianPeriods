import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAnimationLoop, REDUCED_MOTION_QUERY } from '../modules/animation-loop.js';

// A fake browser: frames run by hand, an intersection observer, the page's
// visibility and the reduced-motion preference, all set by the test.
function fakeEnv({ reduced = false, hidden = false, observer = true } = {}) {
  let queue = [];
  let nextId = 1;
  let now = 1000;
  const docListeners = new Set();
  const motionListeners = new Set();
  const observers = [];
  const env = {
    document: {
      visibilityState: hidden ? 'hidden' : 'visible',
      addEventListener: (type, fn) => {
        if (type === 'visibilitychange') docListeners.add(fn);
      },
      removeEventListener: (type, fn) => {
        if (type === 'visibilitychange') docListeners.delete(fn);
      }
    },
    matchMedia: (query) => {
      assert.equal(query, REDUCED_MOTION_QUERY);
      return motion;
    },
    IntersectionObserver: observer
      ? class {
          constructor(callback) {
            this.callback = callback;
            this.targets = [];
            observers.push(this);
          }
          observe(target) {
            this.targets.push(target);
          }
          disconnect() {
            this.targets = [];
          }
        }
      : undefined,
    requestAnimationFrame: (cb) => {
      const id = nextId++;
      queue.push({ id, cb });
      return id;
    },
    cancelAnimationFrame: (id) => {
      queue = queue.filter((e) => e.id !== id);
    },
    now: () => now
  };
  const motion = {
    matches: reduced,
    addEventListener: (type, fn) => motionListeners.add(fn),
    removeEventListener: (type, fn) => motionListeners.delete(fn)
  };
  return {
    env,
    get pending() {
      return queue.length;
    },
    // Advances the clock by ms, then runs the frames requested before.
    frame(ms = 1000 / 60) {
      now += ms;
      const run = queue;
      queue = [];
      for (const { cb } of run) cb(now);
    },
    wait(ms) {
      now += ms;
    },
    setIntersecting(value) {
      for (const o of observers) if (o.targets.length) o.callback([{ isIntersecting: value }]);
    },
    setHidden(value) {
      env.document.visibilityState = value ? 'hidden' : 'visible';
      for (const fn of docListeners) fn();
    },
    setReduced(value) {
      motion.matches = value;
      for (const fn of motionListeners) fn();
    },
    listenerCount: () => docListeners.size + motionListeners.size
  };
}

function recorder() {
  const frames = [];
  const stills = [];
  return { frames, stills, frame: (t) => frames.push(t), still: (t) => stills.push(t) };
}

test('runs the first frame at once, then one per animation frame', () => {
  const fake = fakeEnv();
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, env: fake.env });
  assert.equal(r.frames.length, 1);
  assert.equal(loop.running, true);
  fake.frame();
  fake.frame();
  assert.equal(r.frames.length, 3);
  assert.deepEqual(r.stills, []);
});

test('immediate: false waits for the first animation frame, whose timestamp is the time', () => {
  const fake = fakeEnv();
  const r = recorder();
  createAnimationLoop({ target: {}, ...r, immediate: false, env: fake.env });
  assert.equal(r.frames.length, 0);
  fake.frame(16);
  assert.deepEqual(r.frames, [1016]);
});

test('stops while the target is off screen and resumes when it is back', () => {
  const fake = fakeEnv();
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, env: fake.env });
  fake.frame();
  fake.setIntersecting(false);
  assert.equal(loop.running, false);
  assert.equal(fake.pending, 0);
  const count = r.frames.length;
  fake.frame();
  fake.frame();
  assert.equal(r.frames.length, count);
  fake.setIntersecting(true);
  assert.equal(loop.running, true);
  fake.frame();
  assert.equal(r.frames.length, count + 1);
});

test('stops while the page is hidden and resumes when it is visible', () => {
  const fake = fakeEnv();
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, env: fake.env });
  fake.setHidden(true);
  assert.equal(loop.running, false);
  assert.equal(fake.pending, 0);
  fake.setHidden(false);
  assert.equal(loop.running, true);
});

test('starts paused on a hidden page, without running a frame', () => {
  const fake = fakeEnv({ hidden: true });
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, env: fake.env });
  assert.equal(r.frames.length, 0);
  assert.equal(loop.running, false);
  fake.setHidden(false);
  fake.frame();
  assert.equal(r.frames.length, 1);
});

test('time leaves out the time spent paused, so it does not jump on resume', () => {
  const fake = fakeEnv();
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, immediate: false, env: fake.env });
  fake.frame(20); // t = 1020
  fake.frame(20); // t = 1040
  assert.deepEqual(r.frames, [1020, 1040]);
  fake.setIntersecting(false);
  fake.wait(60000);
  fake.setHidden(true);
  fake.wait(60000);
  fake.setHidden(false);
  fake.setIntersecting(true);
  fake.frame(20);
  // One frame (1000/60 ms) after the last, however long the pause.
  assert.ok(Math.abs(r.frames[2] - (1040 + 1000 / 60)) < 1e-9, `resumed at ${r.frames[2]}`);
  assert.ok(Math.abs(loop.pausedTime - (120020 - 1000 / 60)) < 1e-9);
  fake.frame(20);
  assert.ok(Math.abs(r.frames[3] - r.frames[2] - 20) < 1e-9, 'then advances with the clock');
});

test('an unpaused loop reports the frame timestamps unchanged', () => {
  const fake = fakeEnv();
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, immediate: false, env: fake.env });
  fake.setIntersecting(true); // the observer's first report
  for (let i = 0; i < 5; i++) fake.frame(16);
  assert.deepEqual(r.frames, [1016, 1032, 1048, 1064, 1080]);
  assert.equal(loop.pausedTime, 0);
});

test('with reduced motion: one still frame and no loop', () => {
  const fake = fakeEnv({ reduced: true });
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, env: fake.env });
  assert.equal(r.stills.length, 1);
  assert.equal(r.frames.length, 0);
  assert.equal(loop.running, false);
  assert.equal(loop.reducedMotion, true);
  assert.equal(fake.pending, 0);
  fake.setIntersecting(true);
  fake.setHidden(true);
  fake.setHidden(false);
  assert.equal(fake.pending, 0, 'visibility changes do not start it');
});

test('follows the reduced-motion preference as it changes', () => {
  const fake = fakeEnv();
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, immediate: false, env: fake.env });
  fake.frame(16);
  fake.setReduced(true);
  assert.equal(loop.running, false);
  assert.equal(fake.pending, 0);
  assert.deepEqual(r.stills, [1016], 'draws a still frame at the current time');
  fake.wait(5000);
  fake.setReduced(false);
  assert.equal(loop.running, true);
  fake.frame(16);
  assert.ok(Math.abs(r.frames[1] - (1016 + 1000 / 60)) < 1e-9, 'resumes without a jump');
});

test('a loop that starts with reduced motion resumes from its start time when it is turned off', () => {
  const fake = fakeEnv({ reduced: true });
  const r = recorder();
  createAnimationLoop({ target: {}, ...r, immediate: false, env: fake.env });
  assert.deepEqual(r.stills, [1000], 'the still is drawn at the start time');
  fake.wait(60000);
  fake.setReduced(false);
  fake.frame(16);
  assert.ok(Math.abs(r.frames[0] - (1000 + 1000 / 60)) < 1e-9, `first frame at ${r.frames[0]}`);
});

test('a loop that starts on a hidden page resumes from its start time', () => {
  const fake = fakeEnv({ hidden: true });
  const r = recorder();
  createAnimationLoop({ target: {}, ...r, immediate: false, env: fake.env });
  fake.wait(60000);
  fake.setHidden(false);
  fake.frame(16);
  assert.ok(Math.abs(r.frames[0] - (1000 + 1000 / 60)) < 1e-9, `first frame at ${r.frames[0]}`);
});

test('reduced motion turned on while paused off screen still draws the still frame', () => {
  const fake = fakeEnv();
  const r = recorder();
  createAnimationLoop({ target: {}, ...r, env: fake.env });
  fake.setIntersecting(false);
  fake.setReduced(true);
  assert.equal(r.stills.length, 1);
  fake.setIntersecting(true);
  assert.equal(fake.pending, 0, 'coming back on screen does not start it');
});

test('falls back to MediaQueryList.addListener', () => {
  const fake = fakeEnv();
  const listeners = new Set();
  const legacy = {
    matches: false,
    addListener: (fn) => listeners.add(fn),
    removeListener: (fn) => listeners.delete(fn)
  };
  const r = recorder();
  const loop = createAnimationLoop({
    target: {},
    ...r,
    env: { ...fake.env, matchMedia: () => legacy }
  });
  assert.equal(listeners.size, 1);
  legacy.matches = true;
  for (const fn of listeners) fn();
  assert.equal(loop.running, false);
  assert.equal(r.stills.length, 1);
  loop.destroy();
  assert.equal(listeners.size, 0);
});

test('without IntersectionObserver it only follows visibility and motion', () => {
  const fake = fakeEnv({ observer: false });
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, env: fake.env });
  assert.equal(loop.running, true);
  fake.setHidden(true);
  assert.equal(loop.running, false);
});

test('destroy from inside a frame stops the loop', () => {
  const fake = fakeEnv();
  let loop = null;
  let frames = 0;
  loop = createAnimationLoop({
    target: {},
    frame: () => {
      frames++;
      if (frames === 2) loop.destroy();
    },
    still: () => {},
    env: fake.env
  });
  fake.frame();
  fake.frame();
  fake.frame();
  assert.equal(frames, 2);
  assert.equal(fake.pending, 0);
});

test('destroy stops the loop and removes its listeners', () => {
  const fake = fakeEnv();
  const r = recorder();
  const loop = createAnimationLoop({ target: {}, ...r, env: fake.env });
  loop.destroy();
  assert.equal(fake.pending, 0);
  assert.equal(fake.listenerCount(), 0);
});

test('honorReducedMotion: false runs with reduced motion and never draws a still frame', () => {
  const fake = fakeEnv({ reduced: true });
  const r = recorder();
  const loop = createAnimationLoop({
    target: {},
    ...r,
    immediate: false,
    honorReducedMotion: false,
    env: fake.env
  });
  assert.equal(loop.running, true);
  assert.equal(loop.reducedMotion, false);
  fake.frame();
  fake.setReduced(false);
  fake.setReduced(true);
  fake.frame();
  assert.equal(r.frames.length, 2);
  assert.deepEqual(r.stills, []);
});

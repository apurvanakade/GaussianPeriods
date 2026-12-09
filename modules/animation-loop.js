// Runs a canvas animation only while someone can see it: the canvas is on
// screen (IntersectionObserver), the tab is visible (visibilitychange) and the
// reader hasn't asked for less motion (prefers-reduced-motion). Used by the
// embedded plots (embed/player.js), the home page's live tile among them.
//
// The loop calls frame(time) once per animation frame while it runs. time is
// the requestAnimationFrame timestamp less the time spent paused, so
// animations driven by it carry on where they stopped instead of leaping
// ahead. With reduced motion it stops and calls still(time) once, to draw one
// representative frame, and again whenever the preference turns on.

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// A paused loop's first frame back counts as one frame after its last.
const FRAME_MS = 1000 / 60;

function browserEnv() {
  return {
    document: globalThis.document,
    matchMedia: (query) => globalThis.matchMedia(query),
    IntersectionObserver: globalThis.IntersectionObserver,
    requestAnimationFrame: (callback) => globalThis.requestAnimationFrame(callback),
    cancelAnimationFrame: (handle) => globalThis.cancelAnimationFrame(handle),
    now: () => globalThis.performance.now()
  };
}

// The reduced-motion media query, for code that only needs to check it.
export function reducedMotionQuery() {
  return globalThis.matchMedia(REDUCED_MOTION_QUERY);
}

// target: the element whose visibility gates the loop.
// frame(time): advance the animation one step and draw it.
// still(time): draw one representative frame for reduced motion.
// immediate: run the first frame now (as code that calls its frame function
//   once to start a requestAnimationFrame loop does), not at the next frame.
// honorReducedMotion: false runs the loop with reduced motion too, for an
//   animation the reader asked for (a Play button); still is then never called.
// env: the browser APIs, replaced in tests.
export function createAnimationLoop({
  target,
  frame,
  still,
  immediate = true,
  honorReducedMotion = true,
  env = browserEnv()
}) {
  const { document } = env;
  const motion = env.matchMedia(REDUCED_MOTION_QUERY);
  let intersecting = true; // until the observer's first report
  let pageVisible = document.visibilityState !== 'hidden';
  let handle = null;
  let destroyed = false;
  // The time of the last frame run (or still drawn): a loop that starts
  // paused or still resumes from its start time.
  let lastTimestamp = env.now();
  let time = lastTimestamp;
  let pausedTime = 0;
  let resuming = false;

  const reduced = () => honorReducedMotion && motion.matches;
  const shouldRun = () => !destroyed && intersecting && pageVisible && !reduced();

  const tick = (timestamp) => {
    handle = null;
    if (resuming) {
      pausedTime += Math.max(0, timestamp - lastTimestamp - FRAME_MS);
    }
    resuming = false;
    lastTimestamp = timestamp;
    time = timestamp - pausedTime;
    frame(time);
    if (shouldRun() && handle === null) handle = env.requestAnimationFrame(tick);
  };

  const update = () => {
    if (shouldRun()) {
      if (handle === null) handle = env.requestAnimationFrame(tick);
    } else {
      if (handle !== null) env.cancelAnimationFrame(handle);
      handle = null;
      resuming = true;
    }
  };

  const onMotionChange = () => {
    update();
    if (reduced()) still(time);
  };
  const onVisibilityChange = () => {
    pageVisible = document.visibilityState !== 'hidden';
    update();
  };

  if (typeof motion.addEventListener === 'function')
    motion.addEventListener('change', onMotionChange);
  else motion.addListener(onMotionChange);
  document.addEventListener('visibilitychange', onVisibilityChange);

  let observer = null;
  if (target && typeof env.IntersectionObserver === 'function') {
    observer = new env.IntersectionObserver((entries) => {
      intersecting = entries[entries.length - 1].isIntersecting;
      update();
    });
    observer.observe(target);
  }

  if (reduced()) {
    still(time);
  } else if (immediate && shouldRun()) {
    frame(time);
  }
  update();

  return {
    // Whether a frame is scheduled (an owner redraws by hand when it isn't).
    get running() {
      return handle !== null;
    },
    get reducedMotion() {
      return reduced();
    },
    get time() {
      return time;
    },
    // Total time spent paused, for animations driven by another clock.
    get pausedTime() {
      return pausedTime;
    },
    destroy() {
      destroyed = true;
      if (handle !== null) env.cancelAnimationFrame(handle);
      handle = null;
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (typeof motion.removeEventListener === 'function')
        motion.removeEventListener('change', onMotionChange);
      else motion.removeListener(onMotionChange);
    }
  };
}

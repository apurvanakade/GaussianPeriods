// An embedded plot's animation: draws the points in order of k over
// ANIMATION_DURATION_MS, with the visualizer's timing (animation-timing.js).
// It can be paused and carried on, or stopped. It owns no canvas: it says how
// many points to show, and embed.js draws them.
//
// As in the visualizer, k is the number of points shown, and 0 shows them all:
// the plot is whole before a run, after one, and when stopped.
//
// A run's frames come from an animation loop (animation-loop.js), which exists
// only while the animation plays and runs only while the plot is on screen in
// a visible tab: a run started off screen waits there.

import { createAnimationLoop } from '../animation-loop.js';
import { animationKAt } from '../animation-timing.js';
import { ANIMATION_DURATION_MS } from '../config.js';

// target: the element whose visibility gates the frames (the canvas).
// count(): the number of points of the plot (n; 0 with no plot).
// onFrame(k): show k points (0: all of them).
// onChange(): playing or k changed in a way the controls show.
// onEnd(): a run reached the last point.
// duration: ms a whole run takes. createLoop: createAnimationLoop, replaced
// in tests.
export function createPlayer({
  target,
  count,
  onFrame,
  onChange = () => {},
  onEnd = () => {},
  duration = ANIMATION_DURATION_MS,
  createLoop = createAnimationLoop
}) {
  let k = 0;
  let playing = false;
  let elapsed = 0; // ms of the run played so far
  let startTime = null; // loop time the run counts from; null until a frame
  let loop = null;

  function endLoop() {
    loop?.destroy();
    loop = null;
    startTime = null;
  }

  // Stop and show every point.
  function stop() {
    endLoop();
    playing = false;
    k = 0;
    elapsed = 0;
    onFrame(0);
    onChange();
  }

  function frame(time) {
    if (startTime === null) startTime = time - elapsed;
    elapsed = time - startTime;
    const shown = animationKAt(elapsed, count(), duration);
    if (shown >= count()) {
      stop(); // finished: every point is shown
      onEnd();
      return;
    }
    k = shown;
    onFrame(k);
    onChange();
  }

  return {
    get playing() {
      return playing;
    },
    // Number of points shown; 0 shows them all.
    get k() {
      return k;
    },

    // Start, or carry on from where it was paused.
    // honorReducedMotion: for a run nobody asked for (autoplay). With reduced
    //   motion it doesn't run: the plot is shown whole, also if the reader
    //   asks for less motion during the run.
    play({ honorReducedMotion = false } = {}) {
      if (playing || count() === 0) return;
      playing = true;
      if (k === 0) k = 1; // the first point shows at once
      onFrame(k);
      onChange();

      // still may be called before createLoop returns.
      let own = null;
      let stilled = false;
      own = createLoop({
        target,
        frame,
        still() {
          stilled = true;
          if (loop === own && own !== null) stop();
        },
        immediate: false,
        honorReducedMotion
      });
      loop = own;
      if (stilled) stop();
    },

    // Stop at the current point, keeping the points shown so far.
    pause() {
      if (!playing) return;
      endLoop();
      playing = false;
      onChange();
    },

    stop
  };
}

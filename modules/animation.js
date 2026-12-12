// Owns the animation that draws the points in order of k: its
// requestAnimationFrame loop, its timing, and its controls (over the plot's
// top left corner Play / Pause and Stop, the speed with a button either side
// to halve or double it, and the k/n counter; in the panel the progress bar,
// which can be dragged to any k). Its state is state.animation. While it
// plays the view is locked (state.js's viewLocked): no zoom or pan.
//
// The URL holds the animation too (history.js): the points shown while it is
// paused, that it plays, and its speed.
//
// A run draws the whole plot in a fixed time, whatever n is: the speed is a
// share of the plot per second, not a number of points per second, so a plot
// of twenty million points takes as long as one of twenty. Each step of the
// speed halves or doubles that time. The timing itself is animation-timing.js,
// shared with the embedded plots.

import { state, resetAnimationState, cancelAnimationLoop, pointCount } from './state.js';
import { ANIMATION_DURATION_MS } from './config.js';
import { runDuration, animationKAt, elapsedForK } from './animation-timing.js';
import { reducedMotionQuery } from './animation-loop.js';
import { syncUrl } from './history.js';
import { createPlayControls } from './play-controls.js';
import { syncZoomControls } from './zoom-controls.js';

let ui; // the animation's controls, found by initAnimation
let redraw; // schedules a redraw of the canvas

// The speeds are 2^step for these steps: 0.125x to 16x, 1x at step 0.
export const SPEED_STEPS = { min: -3, max: 4 };

// The speed at a step: each step doubles it.
export function speedFromStep(step) {
  return 2 ** step;
}

// The step of a speed, or null if it is not one of the speeds.
export function stepFromSpeed(speed) {
  const step = Math.log2(speed);
  return Number.isInteger(step) && step >= SPEED_STEPS.min && step <= SPEED_STEPS.max ? step : null;
}

// A speed in full: the speed and how long a run takes at it.
export function speedLabel(speed, baseMs = ANIMATION_DURATION_MS) {
  const seconds = runDuration(speed, baseMs) / 1000;
  return `${speed}x · ${seconds} s`;
}

// Attach the animation's controls; redraw schedules a redraw of the canvas.
export function initAnimation({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  ui = {
    playControls: createPlayControls({
      onPlayPause() {
        if (state.animation.isPlaying) pauseAnimation();
        else startAnimation();
      },
      onStop: stopAnimation
    }),
    progress: document.getElementById('progressSlider'),
    progressValue: document.getElementById('progressValue'),
    counter: document.getElementById('animationCounter'),
    transport: document.getElementById('plotTransport'),
    slowerButton: document.getElementById('slowerButton'),
    fasterButton: document.getElementById('fasterButton'),
    speedValue: document.getElementById('speedValue'),
    statusText: document.getElementById('status')
  };

  // Play / Pause and Stop come first in #plotTransport, before the speed.
  ui.transport.prepend(ui.playControls.element);
  ui.progress.addEventListener('input', seekFromProgress);
  ui.progress.addEventListener('change', endSeek);
  ui.slowerButton.addEventListener('click', () => stepSpeed(-1));
  ui.fasterButton.addEventListener('click', () => stepSpeed(1));
  showSpeed(state.animation.speed);
}

// Show the speed between its buttons (how long a run takes is its tooltip),
// and disable the button that has no further step.
function showSpeed(speed) {
  const step = stepFromSpeed(speed);
  ui.speedValue.textContent = `${speed}x`;
  ui.speedValue.title = speedLabel(speed);
  ui.slowerButton.disabled = step <= SPEED_STEPS.min;
  ui.fasterButton.disabled = step >= SPEED_STEPS.max;
}

// Make the controls show state.animation and the plot's size: Play or Pause,
// Stop (only when there is something to stop), the progress bar, the counter
// (hidden while every point is shown), and the zoom buttons (disabled while
// it plays).
export function syncAnimationUI() {
  const { animation, plot } = state;
  const n = pointCount(plot);
  const shown = animation.k || n;

  ui.playControls.sync({ playing: animation.isPlaying, canStop: animation.k > 0 });

  ui.progress.disabled = n === 0;
  ui.progress.max = Math.max(n, 1);
  ui.progress.value = Math.max(shown, 1);
  ui.progressValue.textContent = n === 0 ? '' : `${shown} / ${n}`;

  ui.counter.hidden = animation.k === 0;
  ui.counter.textContent = `${shown}/${n}`;

  syncZoomControls();
}

// Animation loop for plotting points sequentially
function animationFrame(timestamp) {
  const { animation, plot } = state;
  animation.frameId = null;
  if (!animation.isPlaying) return;

  if (animation.startTime === null) {
    animation.startTime = timestamp - animation.elapsedTime;
  }

  const elapsed = timestamp - animation.startTime;
  const n = pointCount(plot);
  const newK = animationKAt(elapsed, n, runDuration(animation.speed));

  if (newK >= n) {
    stopAnimation(); // finished: every point is shown
    return;
  }

  animation.k = newK;
  animation.lastFrameTime = timestamp;
  syncAnimationUI();
  redraw();
  animation.frameId = requestAnimationFrame(animationFrame);
}

// Start, or carry on from where it was paused or dragged to (from the first
// point when that is the end).
function startAnimation() {
  const { animation, plot } = state;
  if (pointCount(plot) === 0) {
    ui.statusText.textContent = 'Plot points first.';
    return;
  }

  if (animation.k >= pointCount(plot)) resetAnimationState(state);
  cancelAnimationLoop(state);
  animation.startTime = null; // the first frame counts from elapsedTime
  animation.isPlaying = true;
  syncAnimationUI();
  syncUrl(); // the URL says it plays; it is not written again until it stops
  animation.frameId = requestAnimationFrame(animationFrame);
}

// Show the animation as a link's state has it, from a stopped one: at its
// speed (1 if it is not one of the speeds), with `shown` points (all of them
// if that is null or not a number of points part way through the plot), and
// playing from there if play is set. With reduced motion it does not start
// on its own: Play still works.
export function restoreAnimation({ shown, speed, play }) {
  const { animation, plot } = state;
  resetAnimationState(state);

  animation.speed = speedFromStep(stepFromSpeed(speed ?? 1) ?? 0);
  showSpeed(animation.speed);

  const n = pointCount(plot);
  if (Number.isInteger(shown) && shown >= 1 && shown < n) seek(shown);
  syncAnimationUI();
  redraw();

  if (play && n > 0 && !reducedMotionQuery().matches) startAnimation();
}

// Stop at the current point, keeping the points shown so far.
function pauseAnimation() {
  const { animation } = state;
  cancelAnimationLoop(state);
  animation.isPlaying = false;
  animation.seeking = false;

  // Time played so far, from the last frame drawn (none since a seek or a
  // speed change: elapsedTime is already set).
  if (animation.lastFrameTime !== null && animation.startTime !== null) {
    animation.elapsedTime = animation.lastFrameTime - animation.startTime;
  }

  syncAnimationUI();
  redraw();
}

// Stop and show every point.
function stopAnimation() {
  resetAnimationState(state);
  syncAnimationUI();
  redraw();
}

// Put the animation at k points (1..n), playing or not.
function seek(k) {
  const { animation, plot } = state;
  animation.k = k;
  animation.elapsedTime = elapsedForK(k, pointCount(plot), runDuration(animation.speed));
  animation.startTime = null;
  animation.lastFrameTime = null;
}

// The progress bar moved: show that many points. While it is dragged during
// play the loop waits, so it doesn't pull the bar from under the pointer.
function seekFromProgress() {
  const { animation } = state;
  if (animation.isPlaying && !animation.seeking) {
    animation.seeking = true;
    cancelAnimationLoop(state);
  }
  seek(parseInt(ui.progress.value));
  syncAnimationUI();
  redraw();
}

// The progress bar was released: carry on playing from there.
function endSeek() {
  const { animation } = state;
  if (!animation.seeking) return;
  animation.seeking = false;
  if (animation.isPlaying) animation.frameId = requestAnimationFrame(animationFrame);
}

// Halve (by -1) or double (by 1) the speed, within the speeds there are.
function stepSpeed(by) {
  const { animation } = state;
  const step = stepFromSpeed(animation.speed) + by;
  if (step < SPEED_STEPS.min || step > SPEED_STEPS.max) return;
  animation.speed = speedFromStep(step);
  showSpeed(animation.speed);

  // Carry on from the current point at the new speed.
  if (animation.k > 0) seek(animation.k);
  syncUrl();
}

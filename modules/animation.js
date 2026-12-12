// Owns the animation that draws the points in order of k: its
// requestAnimationFrame loop, its timing, and its controls (Play / Pause and
// Stop over the plot's top left corner, with the k/n counter beside them; in
// the panel the progress bar, which can be dragged to any k, and the speed
// slider). Its state is state.animation. While it
// plays the view is locked (state.js's viewLocked): no zoom or pan.
//
// The URL holds the animation too (history.js): the points shown while it is
// paused, that it plays, and its speed.
//
// A run draws the whole plot in a fixed time, whatever n is: the speed is a
// share of the plot per second, not a number of points per second, so a plot
// of twenty million points takes as long as one of twenty. The slider halves
// or doubles that time at each step. The timing itself is animation-timing.js,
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

// The speed a position of the speed slider stands for: each step doubles it.
export function speedFromSlider(value) {
  return 2 ** value;
}

// The slider position of a speed, or null if the slider (positions min..max)
// has none for it.
export function sliderFromSpeed(speed, min, max) {
  const value = Math.log2(speed);
  return Number.isInteger(value) && value >= min && value <= max ? value : null;
}

// The speed slider's label: the speed and how long a run takes at it.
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
    speedSlider: document.getElementById('speedSlider'),
    speedValue: document.getElementById('speedValue'),
    statusText: document.getElementById('status')
  };

  // The buttons come before the counter, in #plotTransport.
  ui.counter.before(ui.playControls.element);
  ui.progress.addEventListener('input', seekFromProgress);
  ui.progress.addEventListener('change', endSeek);
  ui.speedSlider.addEventListener('input', setSpeedFromSlider);
  showSpeed(state.animation.speed);
}

// Show the speed on the slider's label and, since the slider's value is an
// exponent, as the slider's aria-valuetext for screen readers.
function showSpeed(speed) {
  const label = speedLabel(speed);
  ui.speedValue.textContent = label;
  ui.speedSlider.setAttribute('aria-valuetext', label);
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
// speed (1 if the slider has no such speed), with `shown` points (all of them
// if that is null or not a number of points part way through the plot), and
// playing from there if play is set. With reduced motion it does not start
// on its own: Play still works.
export function restoreAnimation({ shown, speed, play }) {
  const { animation, plot } = state;
  resetAnimationState(state);

  const { speedSlider } = ui;
  const position = sliderFromSpeed(speed ?? 1, Number(speedSlider.min), Number(speedSlider.max));
  speedSlider.value = position ?? 0;
  animation.speed = speedFromSlider(Number(speedSlider.value));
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

function setSpeedFromSlider() {
  const { animation } = state;
  animation.speed = speedFromSlider(parseFloat(ui.speedSlider.value));
  showSpeed(animation.speed);

  // Carry on from the current point at the new speed.
  if (animation.k > 0) seek(animation.k);
  syncUrl();
}

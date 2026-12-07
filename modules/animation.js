// Owns the animation that draws the points in order of k: its
// requestAnimationFrame loop, its timing, and its controls (Play / Pause,
// Stop, the progress bar, which can be dragged to any k, the k/n counter on
// the canvas and the speed slider). Its state is state.animation.
//
// A run draws the whole plot in a fixed time, whatever n is: the speed is a
// share of the plot per second, not a number of points per second, so a plot
// of twenty million points takes as long as one of twenty. The slider halves
// or doubles that time at each step.

import { state, resetAnimationState, cancelAnimationLoop, pointCount } from './state.js';
import { ANIMATION_DURATION_MS } from './config.js';

let ui; // the animation's controls, found by initAnimation
let redraw; // schedules a redraw of the canvas

// Milliseconds a run takes to draw a whole plot at the given speed.
export function runDuration(speed, baseMs = ANIMATION_DURATION_MS) {
  return baseMs / speed;
}

// Number of the n points shown elapsed ms into a run that takes duration ms:
// the first point shows at once, the last when the run's last n-th begins.
export function animationKAt(elapsed, n, duration) {
  return Math.min(n, Math.floor((elapsed * n) / duration) + 1);
}

// Milliseconds into a run of n points over duration ms at which it shows k
// points (k >= 1), so a run can carry on from k after a seek or a speed
// change. It is the middle of the time k points are shown, so that float
// rounding can't make animationKAt answer k - 1.
export function elapsedForK(k, n, duration) {
  return ((k - 0.5) * duration) / n;
}

// The speed a position of the speed slider stands for: each step doubles it.
export function speedFromSlider(value) {
  return 2 ** value;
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
    playButton: document.getElementById('playButton'),
    stopButton: document.getElementById('stopButton'),
    progress: document.getElementById('progressSlider'),
    progressValue: document.getElementById('progressValue'),
    counter: document.getElementById('animationCounter'),
    speedSlider: document.getElementById('speedSlider'),
    speedValue: document.getElementById('speedValue'),
    statusText: document.getElementById('status')
  };

  ui.playButton.addEventListener('click', () => {
    if (state.animation.isPlaying) pauseAnimation();
    else startAnimation();
  });
  ui.stopButton.addEventListener('click', stopAnimation);
  ui.progress.addEventListener('input', seekFromProgress);
  ui.progress.addEventListener('change', endSeek);
  ui.speedSlider.addEventListener('input', setSpeedFromSlider);
  ui.speedValue.textContent = speedLabel(state.animation.speed);
}

// Make the controls show state.animation and the plot's size: Play or Pause,
// Stop (only when there is something to stop), the progress bar and the
// counter (hidden while every point is shown).
export function syncAnimationUI() {
  const { animation, plot } = state;
  const n = pointCount(plot);
  const shown = animation.k || n;

  const playLabel = animation.isPlaying ? 'Pause' : 'Play';
  ui.playButton.classList.toggle('is-playing', animation.isPlaying);
  ui.playButton.setAttribute('aria-label', playLabel);
  ui.stopButton.disabled = animation.k === 0;

  ui.progress.disabled = n === 0;
  ui.progress.max = Math.max(n, 1);
  ui.progress.value = Math.max(shown, 1);
  ui.progressValue.textContent = n === 0 ? '' : `${shown} / ${n}`;

  ui.counter.hidden = animation.k === 0;
  ui.counter.textContent = `${shown}/${n}`;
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
  animation.frameId = requestAnimationFrame(animationFrame);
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
  ui.speedValue.textContent = speedLabel(animation.speed);

  // Carry on from the current point at the new speed.
  if (animation.k > 0) seek(animation.k);
}

// Owns the animation that draws the points one k at a time: its
// requestAnimationFrame loop, its timing, and its controls (Play, Pause,
// double-click Play to rewind, the k/n counter and the speed slider).
// Its state is state.animation.

import { state, resetAnimationState, cancelAnimationLoop } from './state.js';
import { ANIMATION_POINTS_PER_SECOND } from './config.js';

let ui;      // the animation's controls, found by initAnimation
let redraw;  // schedules a redraw of the canvas

// Milliseconds each point takes at pointsPerSecond times speed.
export function pointDuration(pointsPerSecond, speed) {
  return 1000 / (pointsPerSecond * speed);
}

// Number of points shown elapsed ms into a run: the first point shows at once.
export function animationKAt(elapsed, pointsPerSecond, speed) {
  return Math.floor(elapsed / pointDuration(pointsPerSecond, speed)) + 1;
}

// Start time of a run that shows k points at time now, so a speed change
// carries on from the current point.
export function startTimeForK(now, k, pointsPerSecond, speed) {
  return now - (k - 1) * pointDuration(pointsPerSecond, speed);
}

// Attach the animation's controls; redraw schedules a redraw of the canvas.
export function initAnimation({ redraw: requestRedraw }) {
  redraw = requestRedraw;
  ui = {
    playButton: document.getElementById('playButton'),
    pauseButton: document.getElementById('pauseButton'),
    counter: document.getElementById('animationCounter'),
    speedSlider: document.getElementById('speedSlider'),
    speedValue: document.getElementById('speedValue'),
    statusText: document.getElementById('status')
  };

  ui.playButton.addEventListener('dblclick', resetAnimation);
  ui.playButton.addEventListener('click', startAnimation);
  ui.pauseButton.addEventListener('click', pauseAnimation);
  ui.speedSlider.addEventListener('input', setSpeedFromSlider);
}

// Show Pause and the counter while playing, Play otherwise.
export function setAnimationUI(isPlaying) {
  ui.playButton.style.display = isPlaying ? 'none' : 'block';
  ui.pauseButton.style.display = isPlaying ? 'block' : 'none';
  ui.counter.style.display = isPlaying ? 'block' : 'none';
}

// Animation loop for plotting points sequentially
function animationFrame(timestamp) {
  const { animation, plot } = state;
  animation.frameId = null;
  if (!animation.isPlaying) return;

  if (animation.startTime === null) {
    animation.startTime = timestamp - (animation.elapsedTime || 0);
  }

  const elapsed = timestamp - animation.startTime;
  const newK = animationKAt(elapsed, ANIMATION_POINTS_PER_SECOND, animation.speed);

  if (newK >= plot.points.length) {
    resetAnimationState(state);
    animation.k = plot.points.length; // finished: the next Play starts over
    setAnimationUI(false);
    redraw();
    return;
  }

  animation.k = newK;
  animation.lastFrameTime = timestamp;
  ui.counter.textContent = `${newK}/${plot.points.length}`;
  redraw();
  animation.frameId = requestAnimationFrame(animationFrame);
}

// Start/resume animation
function startAnimation() {
  const { animation, plot } = state;
  if (plot.points.length === 0) {
    ui.statusText.textContent = 'Plot points first.';
    return;
  }

  // If animation finished, reset to beginning
  if (animation.k >= plot.points.length) {
    resetAnimationState(state);
  } else {
    // Resume from pause - just reset start time, keep the elapsed time
    cancelAnimationLoop(state);
    animation.startTime = null;
  }

  animation.isPlaying = true;
  setAnimationUI(true);
  animation.frameId = requestAnimationFrame(animationFrame);
}

// Pause animation
function pauseAnimation() {
  const { animation } = state;
  cancelAnimationLoop(state);
  animation.isPlaying = false;
  setAnimationUI(false);

  // Store the elapsed time (calculated from the last animation frame's timestamp)
  if (animation.lastFrameTime !== null && animation.startTime !== null) {
    animation.elapsedTime = animation.lastFrameTime - animation.startTime;
  }

  // Redraw to show only points up to current animation index
  redraw();
}

// Rewind to the start and show every point
function resetAnimation() {
  resetAnimationState(state);
  setAnimationUI(false);
  redraw();
}

function setSpeedFromSlider() {
  const { animation } = state;
  const speed = parseFloat(ui.speedSlider.value);
  animation.speed = speed;
  ui.speedValue.textContent = speed.toFixed(1) + 'x';

  // Adjust animation timing to continue smoothly from current position
  if (animation.isPlaying && animation.startTime !== null) {
    const now = animation.lastFrameTime || performance.now();
    animation.startTime = startTimeForK(now, animation.k, ANIMATION_POINTS_PER_SECOND, speed);
  }
}

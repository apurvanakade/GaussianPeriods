// The home page's live tile: an embedded plot (embed/embed.js) with its
// animation on, shown one preset after another. Each plot is drawn point by
// point by the embed, held for HOLD_MS once whole, then faded out for the
// next, which is computed during the hold.
//
// With reduced motion it doesn't run at all: the page keeps showing the image
// under the plot. The same holds if a computation fails.

import { reducedMotionQuery } from '../animation-loop.js';
import { createEmbed } from '../embed/embed.js';

const HOLD_MS = 5000;
// The plot's opacity transition in home.css takes as long.
export const FADE_MS = 700;

// root: the tile's embedded plot (class gp-embed), over the image it replaces.
// presets: the presets to draw, in turn and then over again, as { n, w, c }.
// onShow(preset): called when a preset starts being drawn.
// onLive(isLive): called when the plot takes over from the image (true) or
//   hands back to it (false: reduced motion turned on).
export function startLivePlot({ root, presets, onShow, onLive }) {
  const motion = reducedMotionQuery();
  const embed = createEmbed(root, {
    animate: true,
    controls: false,
    caption: false,
    onEnd: hold
  });

  let index = 0; // of the preset on the canvas (or being computed first)
  // Each start and each still begins a new run: what an earlier run was
  // waiting for (a computation, a timer) is ignored when it arrives.
  let run = 0;
  let timers = [];

  function later(fn, ms) {
    const mine = run;
    timers.push(
      setTimeout(() => {
        if (mine === run) fn();
      }, ms)
    );
  }

  // Compute presets[i], then hand its plot to done. A failure ends the run:
  // the tile stays as it is.
  function compute(i, done) {
    const mine = run;
    embed.compute(presets[i]).then(
      (plot) => {
        if (mine === run) done(plot);
      },
      () => {}
    );
  }

  function begin(plot) {
    embed.show(plot);
    root.style.opacity = '1';
    onShow(plot.view);
    onLive(true);
  }

  // The plot is whole: hold it, then fade it out and begin the next one, once
  // that is computed too.
  function hold() {
    const nextIndex = (index + 1) % presets.length;
    let next = null;
    let held = false;
    const fade = () => {
      if (!next || !held) return;
      root.style.opacity = '0';
      later(() => {
        index = nextIndex;
        begin(next);
      }, FADE_MS);
    };
    compute(nextIndex, (plot) => {
      next = plot;
      fade();
    });
    later(() => {
      held = true;
      fade();
    }, HOLD_MS);
  }

  function start() {
    compute(index, begin);
  }

  // Reduced motion: back to the image, of the preset last shown. If motion
  // comes back, that preset starts over.
  function still() {
    run++;
    timers.forEach(clearTimeout);
    timers = [];
    embed.reset();
    root.style.opacity = '0';
    onLive(false);
  }

  motion.addEventListener('change', () => {
    if (motion.matches) still();
    else start();
  });
  if (!motion.matches) start();
}

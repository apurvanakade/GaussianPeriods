// What the landing page's demo canvases share: a canvas sized to its box at the
// screen's pixel ratio, and an animation loop that runs only while the canvas
// can be seen. Subclasses draw in CSS pixels (this.width by this.height) and
// define step() (advance one frame and draw it), draw() (draw the current
// state) and, optionally, showStill() (move to the frame shown with reduced
// motion; by default the current one).

import { createAnimationLoop } from '../animation-loop.js';
import { fitCanvas, DEMO_MAX_PIXEL_RATIO } from '../canvas-resolution.js';

export class DemoCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.loop = null;
    this.resize();
  }

  // Starts the animation; called by the subclass once its state is set up.
  start() {
    this.loop = createAnimationLoop({
      target: this.canvas,
      frame: () => this.step(),
      still: () => {
        this.showStill();
        this.draw();
      }
    });
  }

  showStill() {}

  // Fits the canvas to its box (border included, as before), and redraws if
  // the canvas was cleared and no frame is coming to repaint it.
  resize() {
    this.width = this.canvas.offsetWidth;
    this.height = this.canvas.offsetHeight;
    const { changed } = fitCanvas(
      this.canvas,
      this.ctx,
      this.width,
      this.height,
      DEMO_MAX_PIXEL_RATIO
    );
    if (changed && this.loop && !this.loop.running) this.draw();
  }
}

// Animated coloring demo: the Gaussian periods appear one by one, each in its
// color class's color, with the visualizer's palette and math.

import { buildPalette } from '../color-utils.js';
import { computeGaussianPeriods } from '../gaussian-periods.js';

export class ColoringVisualization {
  constructor(canvas, n = 12, omega = 7, colorCount = 3) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.n = n;
    this.omega = omega;
    this.colorCount = colorCount;
    this.frameCount = 0;
    this.pointDelay = 60; // frames between each point appearing
    this.palette = buildPalette(this.colorCount);
    this.computePoints();
    this.animate();
  }

  // Point k is the k-th Gaussian period, colored by k mod colorCount.
  computePoints() {
    const { reals, imags } = computeGaussianPeriods(this.n, this.omega);

    this.points = [];
    for (let k = 0; k < this.n; k++) {
      const colorIdx = k % this.colorCount;

      this.points.push({
        index: k,
        real: reals[k],
        imag: imags[k],
        colorIdx: colorIdx,
        color: this.palette[colorIdx]
      });
    }
  }

  animate() {
    // Ensure canvas has dimensions
    if (this.canvas.width === 0 || this.canvas.height === 0) {
      this.canvas.width = this.canvas.offsetWidth;
      this.canvas.height = this.canvas.offsetHeight;
    }

    const width = this.canvas.width;
    const height = this.canvas.height;

    if (width === 0 || height === 0) {
      this.frameCount++;
      requestAnimationFrame(() => this.animate());
      return;
    }
    const centerX = width / 2;
    const centerY = height / 2;

    // Clear
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, width, height);

    // Draw crosshairs
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.moveTo(0, centerY);
    this.ctx.lineTo(width, centerY);
    this.ctx.moveTo(centerX, 0);
    this.ctx.lineTo(centerX, height);
    this.ctx.stroke();

    // Calculate scale - max distance from origin
    let maxAbs = 0;
    for (const p of this.points) {
      const a = Math.hypot(p.real, p.imag);
      if (a > maxAbs) maxAbs = a;
    }
    if (maxAbs === 0) maxAbs = 1;

    const scale = 0.35 * Math.min(width, height) / maxAbs;
    const pointRadius = 6;

    // Determine which points should be visible
    const totalFrames = this.n * this.pointDelay + 60;
    const cycleFrame = this.frameCount % totalFrames;

    // Draw all points that should be visible by this frame
    for (let k = 0; k < this.n; k++) {
      const pt = this.points[k];
      const appearFrame = k * this.pointDelay;

      if (cycleFrame >= appearFrame) {
        const x = centerX + pt.real * scale;
        const y = centerY - pt.imag * scale;
        const color = pt.color;

        // Fade in when this point appears
        const timeSinceAppear = cycleFrame - appearFrame;
        const fadeProgress = Math.min(timeSinceAppear / 10, 1);

        // Draw glow
        this.ctx.fillStyle = color;
        this.ctx.globalAlpha = fadeProgress * 0.3;
        this.ctx.beginPath();
        this.ctx.arc(x, y, pointRadius * 2, 0, Math.PI * 2);
        this.ctx.fill();

        // Draw point
        this.ctx.fillStyle = color;
        this.ctx.globalAlpha = fadeProgress;
        this.ctx.beginPath();
        this.ctx.arc(x, y, pointRadius, 0, Math.PI * 2);
        this.ctx.fill();

        // Draw label (k = 0, k = 1, etc.) - visible for entire pointDelay duration
        const fadeOutStart = this.pointDelay - 10; // start fading 10 frames before next point
        let labelAlpha = 0.8;

        if (timeSinceAppear >= fadeOutStart) {
          const fadeFrames = this.pointDelay - fadeOutStart;
          const fadeProgress = (timeSinceAppear - fadeOutStart) / fadeFrames;
          labelAlpha = 0.8 * (1 - fadeProgress);
        }

        if (labelAlpha > 0) {
          this.ctx.fillStyle = color;
          this.ctx.globalAlpha = labelAlpha;
          this.ctx.font = 'bold 12px Georgia';
          this.ctx.textAlign = 'left';
          this.ctx.textBaseline = 'middle';
          this.ctx.fillText(`k = ${k}`, x + 12, y - 10);
        }

        this.ctx.globalAlpha = 1;
      }
    }

    this.frameCount++;
    requestAnimationFrame(() => this.animate());
  }
}

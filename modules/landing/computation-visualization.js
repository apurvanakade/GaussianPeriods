// Computation Visualization - Shows step-by-step computation
import { DemoCanvas } from './demo-canvas.js';

export class ComputationVisualization extends DemoCanvas {
  constructor(canvas, formulaElement, n = 12, omega = 7) {
    super(canvas);
    this.formulaElement = formulaElement;
    this.formulaHtml = null; // the formula last written
    this.n = n;
    this.omega = omega;
    this.frameCount = 0;
    this.pointDuration = 120; // frames per point
    this.computeResidues();
    this.computePoints();
    this.start();
  }

  computeResidues() {
    this.residues = [];
    let res = 1;
    do {
      this.residues.push(res);
      res = (res * this.omega) % this.n;
    } while (res !== 1);
  }

  computePoints() {
    this.points = [];
    const cosA = new Array(this.n);
    const sinA = new Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const angle = 2 * Math.PI * i / this.n;
      cosA[i] = Math.cos(angle);
      sinA[i] = Math.sin(angle);
    }

    for (let k = 0; k < this.n; k++) {
      const terms = [];
      let realSum = 0;
      let imagSum = 0;

      for (const r of this.residues) {
        const idx = (k * r) % this.n;
        const real = cosA[idx];
        const imag = sinA[idx];
        terms.push({ real, imag, idx, r });
        realSum += real;
        imagSum += imag;
      }

      this.points.push({
        k: k,
        terms: terms,
        real: realSum,
        imag: imagSum
      });
    }
  }

  updateFormula(pointData) {
    let html = `<div style="line-height: 1.8;">`;
    html += `<div style="color: #aaa; margin-bottom: 0.5rem;">η<sub>${pointData.k}</sub> = Σ ζ<sub>12</sub><sup>(<span style="color: #fff;">${pointData.k}</span>·r)</sup></div>`;
    html += `<div style="color: #aaa; margin-bottom: 1rem;">where r ∈ {${this.residues.join(', ')}}</div>`;
    html += `<div style="color: #fff; font-weight: 500;">Terms:</div>`;

    pointData.terms.forEach((term, i) => {
      html += `<div style="color: #bbb; font-size: 0.9rem; margin: 0.3rem 0;">`;
      html += `ζ<sub>12</sub><sup>${term.idx}</sup> = ${term.real.toFixed(2)} + ${term.imag.toFixed(2)}i`;
      html += `</div>`;
    });

    html += `<div style="color: #fff; font-weight: 500; margin-top: 0.8rem;">Result:</div>`;
    html += `<div style="color: #0f0; font-weight: 500;">η<sub>${pointData.k}</sub> = ${pointData.real.toFixed(2)} + ${pointData.imag.toFixed(2)}i</div>`;
    html += `</div>`;

    // Rewrite the formula only when it changes (once per point, not per frame).
    if (html !== this.formulaHtml) {
      this.formulaHtml = html;
      this.formulaElement.innerHTML = html;
    }
  }

  step() {
    this.draw();
    this.frameCount++;
  }

  // With reduced motion: the last frame of the last point, every result shown.
  showStill() {
    this.frameCount = this.pointDuration * this.n - 1;
  }

  draw() {
    const width = this.width;
    const height = this.height;
    if (width === 0 || height === 0) return;

    const centerX = width / 2;
    const centerY = height / 2;

    // Determine which point we're showing
    const pointIndex = Math.floor((this.frameCount % (this.pointDuration * this.n)) / this.pointDuration);
    const pointData = this.points[pointIndex];
    const frameInPoint = this.frameCount % this.pointDuration;

    // Clear
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, width, height);

    // Draw axes
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.moveTo(0, centerY);
    this.ctx.lineTo(width, centerY);
    this.ctx.moveTo(centerX, 0);
    this.ctx.lineTo(centerX, height);
    this.ctx.stroke();

    // Calculate scale
    let maxAbs = 0;
    for (const p of this.points) {
      const a = Math.hypot(p.real, p.imag);
      if (a > maxAbs) maxAbs = a;
    }
    if (maxAbs === 0) maxAbs = 1;
    const scale = 0.3 * Math.min(width, height) / maxAbs;

    // Update formula display
    this.updateFormula(pointData);

    // Animation stages
    const termsRevealDuration = Math.floor(this.pointDuration * 0.6);
    const sumDuration = this.pointDuration - termsRevealDuration;

    const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#ffd93d'];

    // Draw all previously completed points
    for (let p = 0; p < pointIndex; p++) {
      const prevPoint = this.points[p];
      const resultX = centerX + prevPoint.real * scale;
      const resultY = centerY - prevPoint.imag * scale;

      this.ctx.fillStyle = '#fff';
      this.ctx.globalAlpha = 0.6;
      this.ctx.beginPath();
      this.ctx.arc(resultX, resultY, 6, 0, Math.PI * 2);
      this.ctx.fill();
    }

    // Draw individual terms for current point (animated)
    const termsToShow = Math.min(
      pointData.terms.length,
      Math.ceil((frameInPoint / termsRevealDuration) * pointData.terms.length)
    );

    let cumulativeReal = 0;
    let cumulativeImag = 0;

    for (let i = 0; i < termsToShow; i++) {
      const term = pointData.terms[i];
      const color = colors[i % colors.length];

      // Draw vector from origin to this term
      const termX = centerX + term.real * scale;
      const termY = centerY - term.imag * scale;

      this.ctx.strokeStyle = color;
      this.ctx.globalAlpha = 0.6;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(centerX, centerY);
      this.ctx.lineTo(termX, termY);
      this.ctx.stroke();

      // Draw term point
      this.ctx.fillStyle = color;
      this.ctx.globalAlpha = 0.8;
      this.ctx.beginPath();
      this.ctx.arc(termX, termY, 4, 0, Math.PI * 2);
      this.ctx.fill();

      cumulativeReal += term.real;
      cumulativeImag += term.imag;
    }

    // Draw cumulative sum (result) for current point
    if (frameInPoint > termsRevealDuration * 0.8) {
      const progress = Math.min((frameInPoint - termsRevealDuration * 0.8) / (sumDuration * 0.2), 1);
      const resultX = centerX + pointData.real * scale;
      const resultY = centerY - pointData.imag * scale;

      // Draw result point
      this.ctx.fillStyle = '#fff';
      this.ctx.globalAlpha = progress * 0.9;
      this.ctx.beginPath();
      this.ctx.arc(resultX, resultY, 7, 0, Math.PI * 2);
      this.ctx.fill();

      // Draw glow
      this.ctx.strokeStyle = '#fff';
      this.ctx.globalAlpha = progress * 0.4;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.arc(resultX, resultY, 12, 0, Math.PI * 2);
      this.ctx.stroke();
    }

    this.ctx.globalAlpha = 1;
  }
}

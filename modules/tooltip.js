// Owns the hover tooltip over the canvas: k, color class and coordinates of
// the point under the pointer (found by hover-index.js). The color class is
// written as the color strip labels it (color-filter.js): k ≡ j (mod c).

import { state } from './state.js';
import { findHoverPoint } from './hover-index.js';

// Show the tooltip while the pointer is over a point of the plot's canvas.
export function initTooltip({ canvas }) {
  const tooltip = document.getElementById('tooltip');

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const nearest = findHoverPoint(state, mx, my);

    if (!nearest) {
      tooltip.style.display = 'none';
      return;
    }

    tooltip.style.display = 'block';
    tooltip.style.left = `${mx + 12}px`;
    tooltip.style.top = `${my + 12}px`;
    tooltip.textContent =
      `k = ${nearest.k}\nk ≡ ${nearest.color} (mod ${state.plot.colorCount})\n` +
      `Re ≈ ${nearest.real.toFixed(5)}\nIm ≈ ${nearest.imag.toFixed(5)}`;
  });

  canvas.addEventListener('mouseleave', () => {
    tooltip.style.display = 'none';
  });
}

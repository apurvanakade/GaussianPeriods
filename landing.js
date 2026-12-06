// The landing page's entry point (index.html): builds the gallery, starts the
// background and the demos, and keeps the demo canvases sized to the page.
// A module script runs after the page is parsed, before DOMContentLoaded.

import { GALLERY_PRESETS } from './modules/config.js';
import { galleryCarouselHtml } from './modules/landing/gallery.js';
import { initEquations } from './modules/landing/equations.js';
import { CosmicBackground } from './modules/landing/cosmic-background.js';
import { UnitCircleViz } from './modules/landing/unit-circle-viz.js';
import { GaussianPeriodsViz } from './modules/landing/gaussian-periods-viz.js';
import { ColoringVisualization } from './modules/landing/coloring-visualization.js';
import { ComputationVisualization } from './modules/landing/computation-visualization.js';
import { initExamplesCarousel } from './modules/landing/examples-carousel.js';

// The demo canvases, sized to their CSS boxes on load and on every resize.
const DEMO_CANVAS_IDS = ['vizCanvas1', 'vizCanvas2', 'coloringCanvas', 'computationCanvas'];

function sizeCanvases() {
  for (const id of DEMO_CANVAS_IDS) {
    const canvas = document.getElementById(id);
    if (canvas) {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    }
  }
}

// The gallery's cards, before the carousel counts its pages.
const carousel = document.querySelector('.examples-carousel');
if (carousel) carousel.innerHTML = galleryCarouselHtml(GALLERY_PRESETS);

// Initialize everything
document.addEventListener('DOMContentLoaded', () => {
  // Keep the ambient field independent from third-party equation rendering.
  const bgCanvas = document.getElementById('bgCanvas');
  if (bgCanvas) new CosmicBackground(bgCanvas);

  // Initialize equations
  initEquations();

  // Initialize visualizations
  const vizCanvas1 = document.getElementById('vizCanvas1');
  const vizCanvas2 = document.getElementById('vizCanvas2');
  const coloringCanvas = document.getElementById('coloringCanvas');
  const computationCanvas = document.getElementById('computationCanvas');
  const formulaElement = document.getElementById('computationFormula');

  if (vizCanvas1) new UnitCircleViz(vizCanvas1, 12);
  if (vizCanvas2) new GaussianPeriodsViz(vizCanvas2, 12, 2);
  if (coloringCanvas) new ColoringVisualization(coloringCanvas, 12, 7);
  if (computationCanvas && formulaElement) new ComputationVisualization(computationCanvas, formulaElement, 12, 7);
  initExamplesCarousel();

  // Smooth scroll behavior for navigation
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
      e.preventDefault();
      const target = document.querySelector(this.getAttribute('href'));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
});

window.addEventListener('resize', sizeCanvases);
window.addEventListener('load', sizeCanvases);

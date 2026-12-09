// Makes a page's embedded plots: every element with class gp-embed and a
// data-n (modules/embed/options.js has the attributes) becomes a plot
// (modules/embed/embed.js). The Quarto pages load it, with embed.css, through
// the `periods` shortcode (_pages/periods.lua).
//
// A plot is computed when it comes near the screen, so a page of many plots
// costs what the reader scrolls to.

import { createEmbed } from './modules/embed/embed.js';
import { embedOptions } from './modules/embed/options.js';

// How far from the screen a plot starts being computed.
const LOAD_MARGIN = '400px';

function mount(root) {
  const { view, ...options } = embedOptions(root.dataset);
  createEmbed(root, options).load(view);
}

const roots = document.querySelectorAll('.gp-embed[data-n]');

if (typeof IntersectionObserver === 'function') {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        mount(entry.target);
      }
    },
    { rootMargin: LOAD_MARGIN }
  );
  roots.forEach((root) => observer.observe(root));
} else {
  roots.forEach(mount);
}

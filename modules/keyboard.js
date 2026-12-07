// Owns the visualizer's keyboard shortcuts:
// - Escape: close the preset gallery, else leave fullscreen, else show every color
// - Left/Right: step the color selection (not in text fields, sliders, selects or on the panel divider)
// - Enter in the n / ω / colors inputs: plot

import { state } from './state.js';
import { isPresetGalleryOpen, closePresetGallery } from './preset-gallery.js';
import { isFullscreen, toggleFullscreen } from './display-controls.js';
import { navigateColorGroups, clearColorSelection } from './color-filter.js';
import { plot, isParameterInput } from './plotting.js';

export function initKeyboard() {
  document.addEventListener('keydown', onKeyDown);
}

// Whether el takes the arrow keys itself.
function usesArrowKeys(el) {
  return (
    el instanceof Element &&
    (el.matches('input, textarea, select, [role="separator"]') || el.isContentEditable)
  );
}

function onKeyDown(e) {
  const { selection } = state;

  if (e.key === 'Escape') {
    if (isPresetGalleryOpen()) {
      e.preventDefault();
      closePresetGallery();
    } else if (isFullscreen()) {
      e.preventDefault();
      toggleFullscreen();
    } else if (selection.colors.size > 0) {
      e.preventDefault();
      clearColorSelection();
    }
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    // Leave arrows to text fields, sliders, selects and the panel divider, and leave Alt+Arrow
    // (browser Back/Forward) and other modified arrows to the browser.
    if (selection.colors.size === 0 || e.altKey || e.ctrlKey || e.metaKey) return;
    if (usesArrowKeys(e.target)) return;
    e.preventDefault();
    navigateColorGroups(e.key === 'ArrowLeft' ? 'left' : 'right');
  } else if (e.key === 'Enter') {
    // Plot only from the parameter fields; elsewhere Enter activates the
    // focused button or card as usual.
    if (isParameterInput(e.target)) {
      e.preventDefault();
      plot();
    }
  }
}

// Owns the preset gallery: the panel of cards for examples.js's plots, a
// dropdown under the navbar (opened and closed by the arrow beside the
// navbar's Gallery link, marking the card of the plot on screen), and handing
// a picked card to the caller.

import { EXAMPLES } from '../examples.js';
import { thumbnailPath } from './home/mosaic.js';

// Space in px between the toggle and the panel, and between the panel and
// the window's edges.
const PANEL_GAP = 8;

let ui; // the gallery's elements, found by initPresetGallery
let presetCards = []; // the gallery's card elements

// Build the cards and attach the gallery's controls. onPick({ n, w, c }) is
// called with the card's values (strings) after a card is clicked and the
// panel has closed.
export function initPresetGallery({ onPick }) {
  ui = {
    toggle: document.querySelector('.nav-menu-toggle'),
    panel: document.getElementById('presetGalleryPanel'),
    close: document.getElementById('presetGalleryClose'),
    grid: document.getElementById('presetGalleryGrid')
  };

  buildCards();

  // The toggle is in every page's navbar and shown only where it has a panel
  // to open: its split button (the Gallery link and the toggle) is marked.
  ui.toggle.setAttribute('aria-controls', ui.panel.id);
  ui.toggle.parentElement.classList.add('has-menu');
  window.addEventListener('resize', () => {
    if (!ui.panel.hidden) positionPanel();
  });

  ui.toggle.addEventListener('click', () => {
    setPresetGalleryOpen(ui.panel.hidden);
  });
  ui.close.addEventListener('click', closePresetGallery);
  ui.grid.addEventListener('click', (event) => {
    const card = event.target.closest('.preset-card');
    if (!card) return;

    closePresetGallery();
    const { n, w, c } = card.dataset;
    onPick({ n, w, c });
  });
  // A press anywhere outside the panel and its toggle closes the panel.
  document.addEventListener('pointerdown', (event) => {
    if (!ui.panel.hidden && !ui.panel.contains(event.target) && !ui.toggle.contains(event.target)) {
      setPresetGalleryOpen(false);
    }
  });
}

export function isPresetGalleryOpen() {
  return !ui.panel.hidden;
}

// Close the panel and return focus to its toggle button.
export function closePresetGallery() {
  setPresetGalleryOpen(false);
  ui.toggle.focus();
}

// Mark the card with these values as the plot on screen (and no other).
export function syncPresetSelection(n, w, c) {
  presetCards.forEach((card) => {
    const isActive =
      Number(card.dataset.n) === n && Number(card.dataset.w) === w && Number(card.dataset.c) === c;
    card.classList.toggle('is-active', isActive);
    card.setAttribute('aria-pressed', String(isActive));
  });
}

function setPresetGalleryOpen(isOpen) {
  ui.panel.hidden = !isOpen;
  ui.toggle.setAttribute('aria-expanded', String(isOpen));

  if (isOpen) {
    positionPanel();
    ui.close.focus();
  }
}

// Put the open panel under the split button, its left edge on the button's,
// moved left as far as it takes to stay inside the window.
function positionPanel() {
  const anchor = ui.toggle.parentElement.getBoundingClientRect();
  const maxLeft = window.innerWidth - ui.panel.offsetWidth - PANEL_GAP;
  ui.panel.style.top = `${anchor.bottom + PANEL_GAP}px`;
  ui.panel.style.left = `${Math.max(PANEL_GAP, Math.min(anchor.left, maxLeft))}px`;
}

function buildCards() {
  const fragment = document.createDocumentFragment();

  EXAMPLES.forEach((preset) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'preset-card';
    card.dataset.n = preset.n;
    card.dataset.w = preset.w;
    card.dataset.c = preset.c;
    card.setAttribute('aria-pressed', 'false');
    card.setAttribute('aria-label', `Render N ${preset.n}, ω ${preset.w}, with ${preset.c} colors`);

    const imageWrap = document.createElement('span');
    imageWrap.className = 'preset-card-image';

    const image = document.createElement('img');
    image.src = thumbnailPath(preset); // the home page's tile image
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    imageWrap.appendChild(image);

    if (preset.n >= 1000000) {
      const badge = document.createElement('span');
      badge.className = 'preset-card-badge';
      badge.textContent = 'Large';
      imageWrap.appendChild(badge);
    }

    const copy = document.createElement('span');
    copy.className = 'preset-card-copy';

    const title = document.createElement('span');
    title.className = 'preset-card-title';
    title.textContent = `N=${preset.n}`;

    const meta = document.createElement('span');
    meta.className = 'preset-card-meta';
    meta.textContent = `ω=${preset.w}  /  colors=${preset.c}`;

    copy.append(title, meta);
    card.append(imageWrap, copy);
    fragment.appendChild(card);
  });

  ui.grid.appendChild(fragment);
  presetCards = Array.from(ui.grid.querySelectorAll('.preset-card'));
}

// Owns the preset gallery: the panel of cards for config.js's presets over
// the canvas (opening and closing it, marking the card of the plot on
// screen), and handing a picked card to the caller.

import { GALLERY_PRESETS } from './config.js';

let ui; // the gallery's elements, found by initPresetGallery
let presetCards = []; // the gallery's card elements

// Build the cards and attach the gallery's controls. onPick({ n, w, c }) is
// called with the card's values (strings) after a card is clicked and the
// panel has closed.
export function initPresetGallery({ onPick }) {
  ui = {
    gallery: document.getElementById('presetGallery'),
    toggle: document.getElementById('presetGalleryToggle'),
    panel: document.getElementById('presetGalleryPanel'),
    close: document.getElementById('presetGalleryClose'),
    grid: document.getElementById('presetGalleryGrid'),
    canvasWrap: document.querySelector('.canvas-wrap'),
    toolbar: document.querySelector('.canvas-toolbar')
  };

  buildCards();

  // The panel opens just below the toolbar, which wraps onto more rows when
  // the canvas is narrow (styles.css reads --toolbar-bottom).
  new ResizeObserver(() => {
    const bottom = ui.toolbar.offsetTop + ui.toolbar.offsetHeight;
    ui.canvasWrap.style.setProperty('--toolbar-bottom', `${bottom}px`);
  }).observe(ui.toolbar);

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
    if (
      !ui.panel.hidden &&
      !ui.gallery.contains(event.target) &&
      !ui.toggle.contains(event.target)
    ) {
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
  ui.canvasWrap.classList.toggle('is-preset-gallery-open', isOpen);

  if (isOpen) {
    ui.close.focus();
  }
}

function buildCards() {
  const fragment = document.createDocumentFragment();

  GALLERY_PRESETS.forEach((preset) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'preset-card';
    card.dataset.n = preset.n;
    card.dataset.w = preset.w;
    card.dataset.c = preset.c;
    card.setAttribute('aria-pressed', 'false');
    card.setAttribute(
      'aria-label',
      `Render n ${preset.n}, omega ${preset.w}, with ${preset.c} colors`
    );

    const imageWrap = document.createElement('span');
    imageWrap.className = 'preset-card-image';

    const image = document.createElement('img');
    image.src = `images/gaussian-period-n${preset.n}-w${preset.w}-c${preset.c}.png`;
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
    title.textContent = `n=${preset.n}`;

    const meta = document.createElement('span');
    meta.className = 'preset-card-meta';
    meta.textContent = `omega=${preset.w}  /  colors=${preset.c}`;

    copy.append(title, meta);
    card.append(imageWrap, copy);
    fragment.appendChild(card);
  });

  ui.grid.appendChild(fragment);
  presetCards = Array.from(ui.grid.querySelectorAll('.preset-card'));
}

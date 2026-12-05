// Owns the preset gallery: the list of example parameter sets, the panel of
// preset cards over the canvas (opening and closing it, marking the card of
// the plot on screen), and handing a picked card to the caller.

export const galleryPresets = [
  { n: 16383, w: 2, c: 3 },
  { n: 19565, w: 171, c: 5 },
  { n: 29070, w: 1189, c: 3 },
  { n: 30030, w: 1693, c: 5 },
  { n: 37367, w: 608, c: 11 },
  { n: 44161, w: 608, c: 13 },
  { n: 51319, w: 27, c: 73 },
  { n: 51319, w: 138, c: 19 },
  { n: 51319, w: 430, c: 37 },
  { n: 52059, w: 766, c: 7 },
  { n: 62160, w: 319, c: 3 },
  { n: 66005, w: 613, c: 43 },
  { n: 68913, w: 88, c: 3 },
  { n: 70091, w: 3447, c: 17 },
  { n: 70091, w: 21792, c: 7 },
  { n: 82677, w: 8147, c: 21 },
  { n: 91205, w: 1322, c: 37 },
  { n: 91205, w: 2337, c: 17 },
  { n: 91205, w: 39626, c: 5 },
  { n: 95095, w: 626, c: 5 },
  { n: 100000, w: 45807, c: 8 },
  { n: 185925, w: 766, c: 25 },
  { n: 245820, w: 4609, c: 12 },
  { n: 255255, w: 254, c: 7 },
  { n: 273615, w: 184747, c: 51 },
  { n: 328549, w: 6077, c: 13 },
  { n: 328549, w: 9247, c: 127 },
  { n: 352655, w: 54184, c: 5 },
  { n: 357193, w: 8862, c: 113 },
  { n: 405557, w: 5507, c: 113 },
  { n: 455175, w: 3599, c: 289 },
  { n: 477493, w: 2547, c: 31 },
  { n: 478125, w: 3124, c: 9 },
  { n: 988113, w: 710216, c: 211 },
  { n: 1000000, w: 45807, c: 8 },
  { n: 1432479, w: 1463, c: 73 },
  { n: 1481151, w: 54184, c: 21 },
  { n: 6467729, w: 6085605, c: 401 },
  { n: 10000000, w: 45807, c: 32 }
];

let ui;              // the gallery's elements, found by initPresetGallery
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
    canvasWrap: document.querySelector('.canvas-wrap')
  };

  buildCards();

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
    if (!ui.panel.hidden
      && !ui.gallery.contains(event.target)
      && !ui.toggle.contains(event.target)) {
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
    const isActive = Number(card.dataset.n) === n
      && Number(card.dataset.w) === w
      && Number(card.dataset.c) === c;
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

  galleryPresets.forEach((preset) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'preset-card';
    card.dataset.n = preset.n;
    card.dataset.w = preset.w;
    card.dataset.c = preset.c;
    card.setAttribute('aria-pressed', 'false');
    card.setAttribute('aria-label', `Render n ${preset.n}, omega ${preset.w}, with ${preset.c} colors`);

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

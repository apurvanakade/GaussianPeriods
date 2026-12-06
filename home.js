// The home page's entry point (index.html): fills the mosaic with the gallery
// presets' tiles and starts the live tile.

import { GALLERY_PRESETS } from './modules/config.js';
import {
  liveTileOrder,
  mosaicHtml,
  presetLabel,
  thumbnailPath,
  visualizerUrl
} from './modules/home/mosaic.js';
import { startLivePlot } from './modules/home/live-plot.js';

const liveTile = document.querySelector('.live-tile');
const liveCanvas = document.getElementById('liveCanvas');
const liveCaption = document.getElementById('liveCaption');
const liveOpen = document.getElementById('liveOpen');

liveTile.insertAdjacentHTML('afterend', mosaicHtml(GALLERY_PRESETS));

// The image under the canvas. It is made here, not in index.html, because the
// first preset is picked at random: index.html has no image to name.
const liveImage = new Image(640, 640);
liveImage.alt = '';
liveCanvas.before(liveImage);

// The tile's text follows the plot on the canvas, and so does the image under
// it, which shows until the canvas starts and again if it stops (reduced
// motion).
function show(preset) {
  liveImage.src = thumbnailPath(preset);
  liveCaption.textContent = presetLabel(preset);
  liveCaption.href = visualizerUrl(preset);
  liveCaption.hidden = false;
  liveOpen.href = visualizerUrl(preset);
}

// A new order on every visit, first preset included.
const presets = liveTileOrder(GALLERY_PRESETS);
show(presets[0]);

startLivePlot({
  canvas: liveCanvas,
  presets,
  onShow: show,
  onLive(isLive) {
    liveTile.classList.toggle('is-live', isLive);
  }
});

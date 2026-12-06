// The home page's entry point (index.html): fills the mosaic with the gallery
// presets' tiles and starts the live tile.

import { GALLERY_PRESETS } from './modules/config.js';
import {
  LIVE_TILE_PRESETS,
  mosaicHtml,
  presetLabel,
  presetsByKey,
  thumbnailPath,
  visualizerUrl
} from './modules/home/mosaic.js';
import { startLivePlot } from './modules/home/live-plot.js';

const liveTile = document.querySelector('.live-tile');
const liveImage = document.getElementById('liveImage');
const liveCaption = document.getElementById('liveCaption');
const liveOpen = document.getElementById('liveOpen');

liveTile.insertAdjacentHTML('afterend', mosaicHtml(GALLERY_PRESETS));

startLivePlot({
  canvas: document.getElementById('liveCanvas'),
  presets: presetsByKey(GALLERY_PRESETS, LIVE_TILE_PRESETS),
  // The tile's text follows the plot on the canvas, and so does the image
  // under it, which shows again if the canvas stops (reduced motion).
  onShow(preset) {
    liveImage.src = thumbnailPath(preset);
    liveCaption.textContent = presetLabel(preset);
    liveCaption.href = visualizerUrl(preset);
    liveOpen.href = visualizerUrl(preset);
  },
  onLive(isLive) {
    liveTile.classList.toggle('is-live', isLive);
  }
});

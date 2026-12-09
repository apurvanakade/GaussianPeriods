// The home page's entry point (index.html): fills the mosaic with the gallery
// presets' tiles and starts the live tile.

import { EXAMPLES } from './examples.js';
import {
  liveTileOrder,
  mosaicHtml,
  presetLabel,
  thumbnailPath,
  visualizerUrl
} from './modules/home/mosaic.js';
import { startLivePlot } from './modules/home/live-plot.js';

const liveTile = document.querySelector('.live-tile');
const livePlot = document.getElementById('livePlot');
const liveCaption = document.getElementById('liveCaption');
const liveOpen = document.getElementById('liveOpen');

liveTile.insertAdjacentHTML('afterend', mosaicHtml(EXAMPLES));

// The image under the live plot. It is made here, not in index.html, because
// the first preset is picked at random: index.html has no image to name.
const liveImage = new Image(640, 640);
liveImage.alt = '';
livePlot.before(liveImage);

// The tile's text follows the plot being drawn, and so does the image under
// it, which shows until the plot starts and again if it stops (reduced
// motion).
function show(preset) {
  liveImage.src = thumbnailPath(preset);
  liveCaption.textContent = presetLabel(preset);
  liveCaption.href = visualizerUrl(preset);
  liveCaption.hidden = false;
  liveOpen.href = visualizerUrl(preset);
}

// A new order on every visit, first preset included.
const presets = liveTileOrder(EXAMPLES);
show(presets[0]);

startLivePlot({
  root: livePlot,
  presets,
  onShow: show,
  onLive(isLive) {
    liveTile.classList.toggle('is-live', isLive);
  }
});

// embed.html: one plot filling the window, for another site to show in an
// <iframe> (a page elsewhere can't run embed.js itself: a browser won't start
// this site's worker from another site's page).
//
//   <iframe src="https://www.gaussianperiods.com/embed.html?n=157339&w=21823&c=1&animate=1"
//           title="Gaussian periods for N = 157339, ω = 21823"
//           width="420" height="420"></iframe>
//
// The query is the plot's options, named as the attributes of an embedded
// plot's element (modules/embed/options.js): n, w, c, animate, controls,
// caption, axes, grid.

import { createEmbed } from './modules/embed/embed.js';
import { searchOptions } from './modules/embed/options.js';

const { view, ...options } = searchOptions(location.search);
createEmbed(document.querySelector('.gp-embed'), options).load(view);

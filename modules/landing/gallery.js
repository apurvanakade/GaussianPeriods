// The landing page's gallery cards, built from config.js's presets (the list
// the visualizer's preset gallery shows), so the two never disagree.

// Cards per carousel page.
export const PRESETS_PER_PAGE = 6;

function presetCardHtml({ n, w, c }) {
  const label = `n=${n}, ω=${w}, c=${c}`;
  return `
              <a href="visualizer.html?n=${n}&w=${w}&c=${c}" style="text-decoration: none;">
                <div class="example-card">
                  <h3>${label}</h3>
                  <div class="example-image">
                    <img src="images/gaussian-period-n${n}-w${w}-c${c}.png" alt="${label}">
                  </div>
                </div>
              </a>`;
}

// The carousel's contents: the presets in order, PRESETS_PER_PAGE to a page.
// The whitespace matches the hand-written markup this replaced.
export function galleryCarouselHtml(presets) {
  const pages = [];
  for (let i = 0; i < presets.length; i += PRESETS_PER_PAGE) {
    const cards = presets
      .slice(i, i + PRESETS_PER_PAGE)
      .map(presetCardHtml)
      .join('');
    pages.push(`
            <div class="examples-page">${cards}
            </div>`);
  }
  return `${pages.join('\n')}
          `;
}

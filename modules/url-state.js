export function getParamsFromUrl() {
  const p = new URLSearchParams(window.location.search);
  const selectedColorsStr = p.get('selected');
  let selectedColors = [];

  if (selectedColorsStr) {
    if (selectedColorsStr === '-1') {
      selectedColors = []; // Empty set means show all
    } else {
      // Keep whole, non-negative, distinct indices; the caller drops any >= the color count.
      const indices = selectedColorsStr.split(',').map(s => (s.trim() === '' ? NaN : Number(s)));
      selectedColors = [...new Set(indices.filter(i => Number.isInteger(i) && i >= 0))];
    }
  }

  return {
    n: p.get('n') ?? '91205',
    w: p.get('w') ?? '39626',
    c: p.get('c') ?? '5',
    selectedColors
  };
}

// The URL holds the view: n, w, c and the selected colors. Each change of view
// adds a history entry, so Back steps through them. replace rewrites the
// current entry instead (first load). No new entry if the URL would not change.
export function writeUrl({ n, w, c, selectedColors }, { replace = false } = {}) {
  const url = new URL(window.location.href);
  url.searchParams.set('n', n);
  url.searchParams.set('w', w);
  url.searchParams.set('c', c);
  // -1 means all colors
  url.searchParams.set('selected', selectedColors.length === 0 ? '-1' : selectedColors.join(','));

  if (replace) window.history.replaceState(null, '', url);
  else if (url.href !== window.location.href) window.history.pushState(null, '', url);
}

export function loadParamsFromUrl(nInput, wInput, cInput) {
  const { n, w, c } = getParamsFromUrl();
  nInput.value = n;
  wInput.value = w;
  cInput.value = c;
}

export function buildStatusText(state) {
  return [
    `time: ${state.computeTime.toFixed(2)} ms`,
    `ord_N(omega): ${state.order}`,
    `distinct visible: ${state.distinctCount} / ${state.n}`,
    `gcd(N, omega): ${state.gcdOmegaN}`,
    `gcd(N, omega - 1): ${state.gcdOmegaMinusOne}`,
    `gcd(colors, N): ${state.gcdColorsN}`,
    `gcd(colors, ord_N(omega)): ${state.gcdColorsOrder}`,
    `omega inverse mod N: ${state.omegaInverse}`
  ].join('\n');
}

export function updateColorFilterOptions(colorFilter, c, selectedColors = null) {
  colorFilter.innerHTML = '';
  for (let i = 0; i < c; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = `Color ${i}`;
    opt.selected = selectedColors === null || selectedColors.includes(i);
    colorFilter.appendChild(opt);
  }
}

export function getSelectedColors(colorFilter) {
  return Array.from(colorFilter.selectedOptions).map(o => Number(o.value));
}

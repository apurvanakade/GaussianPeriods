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

// Write the plot's parameters to the URL. mode 'push' adds a history entry (or
// rewrites the current one if the URL would not change); 'replace' rewrites it.
// Returns what was done: 'push' or 'replace'.
export function updateUrl(n, w, c, selectedColors = [], mode = 'push') {
  const url = new URL(window.location.href);
  url.searchParams.set('n', n);
  url.searchParams.set('w', w);
  url.searchParams.set('c', c);

  // Encode selected colors: -1 for all, comma-separated numbers for specific colors
  if (selectedColors.length === 0) {
    url.searchParams.set('selected', '-1');
  } else {
    url.searchParams.set('selected', selectedColors.join(','));
  }

  const state = { n, w, c, selectedColors };

  if (mode === 'replace' || url.href === window.location.href) {
    window.history.replaceState(state, '', url);
    return 'replace';
  }
  window.history.pushState(state, '', url);
  return 'push';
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

// The divider between the plot and the controls panel: dragging it, or the
// arrow keys while it has focus, changes the panel's width; a double-click or
// Home puts the default back. The width is kept in localStorage.
//
// The width is the custom property --controls-width on .app; styles.css
// clamps it to the same limits, so a stored width still fits a smaller window.

export const PANEL_WIDTH = { min: 280, max: 480, initial: 320, maxShare: 0.5, keyStep: 16 };

const STORAGE_KEY = 'gaussian-periods-panel-width';

// The width nearest to width that the panel may have when .app is available
// pixels wide inside its padding.
export function clampPanelWidth(width, available) {
  const max = Math.max(
    PANEL_WIDTH.min,
    Math.min(PANEL_WIDTH.max, available * PANEL_WIDTH.maxShare)
  );
  return Math.round(Math.min(max, Math.max(PANEL_WIDTH.min, width)));
}

function readStoredWidth() {
  try {
    const stored = Number.parseInt(window.localStorage.getItem(STORAGE_KEY), 10);
    return Number.isFinite(stored) ? stored : null;
  } catch {
    return null; // storage unavailable
  }
}

function storeWidth(width) {
  try {
    if (width === null) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, String(width));
  } catch {
    // storage unavailable: the width lasts until the page is left
  }
}

// Attach the divider; redraw schedules a redraw of the canvas. Call it before
// the canvas is first sized, so a stored width is in place by then.
export function initPanelResizer({ redraw }) {
  const app = document.querySelector('.app');
  const resizer = document.getElementById('panelResizer');
  const controls = document.querySelector('.controls');

  // The width of .app inside its padding, which the panel's share is taken of.
  const available = () => {
    const style = getComputedStyle(app);
    return app.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  };

  const describe = () => {
    resizer.setAttribute('aria-valuenow', String(Math.round(controls.offsetWidth)));
    resizer.setAttribute('aria-valuemax', String(clampPanelWidth(Infinity, available())));
  };

  // width null: the default.
  const setWidth = (width) => {
    const clamped = width === null ? null : clampPanelWidth(width, available());
    if (clamped === null) app.style.removeProperty('--controls-width');
    else app.style.setProperty('--controls-width', `${clamped}px`);
    storeWidth(clamped);
    describe();
    redraw();
  };

  const stored = readStoredWidth();
  if (stored !== null) app.style.setProperty('--controls-width', `${stored}px`);
  resizer.setAttribute('aria-valuemin', String(PANEL_WIDTH.min));
  describe();
  window.addEventListener('resize', describe);

  let drag = null; // { pointerId, startX, startWidth } while dragging
  resizer.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault(); // no text selection while dragging
    resizer.focus();
    resizer.setPointerCapture(event.pointerId);
    resizer.classList.add('dragging');
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: controls.offsetWidth
    };
  });
  resizer.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    // The panel is on the right: moving the divider left widens it.
    setWidth(drag.startWidth + drag.startX - event.clientX);
  });
  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag = null;
    resizer.classList.remove('dragging');
  };
  resizer.addEventListener('pointerup', endDrag);
  resizer.addEventListener('pointercancel', endDrag);

  resizer.addEventListener('dblclick', () => setWidth(null));

  resizer.addEventListener('keydown', (event) => {
    // Modified keys belong to the browser (Alt+←/→ is Back/Forward).
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const width = controls.offsetWidth;
    if (event.key === 'ArrowLeft') setWidth(width + PANEL_WIDTH.keyStep);
    else if (event.key === 'ArrowRight') setWidth(width - PANEL_WIDTH.keyStep);
    else if (event.key === 'Home') setWidth(null);
    else return;
    event.preventDefault();
  });
}

// Owns panning and zooming the plot with the pointer on the canvas: left-drag
// pans, the wheel and a two-finger pinch zoom about the pointer, right-click
// zooms out, double-click resets the view. None of them changes the view while
// it is locked (state.js's viewLocked: the animation is playing). The toolbar's
// zoom buttons and box zoom are zoom-controls.js's.

import { zoomAt, resetViewport } from './viewport.js';
import { viewLocked } from './state.js';

// Attach the gestures to canvas. They change state.viewport, keep their
// progress in state.interaction, and then call draw (draw now) or redraw
// (draw at the next animation frame).
export function initCanvasGestures({ canvas, state, draw, redraw }) {
  const { viewport, interaction } = state;
  const locked = () => viewLocked(state);
  const deps = { canvas, viewport, interaction, locked, draw, redraw };
  attachPan(deps);
  attachWheel(deps);
  attachDoubleClick(deps);
  attachRightClick(deps);
  attachPinch(deps);
}

// While box-zoom mode is on, a left drag draws the box (zoom-controls.js) and
// does not pan. zoom-controls.js stops the event in the capture phase, but
// browsers that run a target's listeners in registration order would still
// call this mousedown and start a pan nothing ends; so check the mode here too.
function attachPan({ canvas, viewport, interaction, locked, redraw }) {
  const { drag, boxZoom } = interaction;

  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || boxZoom.active || locked()) return;
    drag.active = true;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.startPanX = viewport.panX;
    drag.startPanY = viewport.panY;
    canvas.style.cursor = 'grabbing';
  });

  window.addEventListener('mousemove', (e) => {
    if (!drag.active || locked()) return;
    viewport.panX = drag.startPanX + (e.clientX - drag.startX);
    viewport.panY = drag.startPanY + (e.clientY - drag.startY);
    redraw();
  });

  window.addEventListener('mouseup', () => {
    if (!drag.active) return;
    drag.active = false;
    canvas.style.cursor = '';
  });
}

// Wheel deltas are summed and applied once per animation frame, then drawn
// in that same frame. A locked view still takes the wheel event, so the page
// does not scroll under the pointer instead.
function attachWheel({ canvas, viewport, interaction, locked, draw }) {
  const { wheel } = interaction;

  function flushWheel() {
    wheel.framePending = false;
    if (locked()) wheel.delta = 0;
    if (wheel.delta === 0) return;
    const factor = Math.exp(-wheel.delta * 0.001);
    zoomAt(viewport, wheel.mouseX, wheel.mouseY, viewport.zoomFactor * factor);
    wheel.delta = 0;
    draw();
  }

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (locked()) return;
      const rect = canvas.getBoundingClientRect();
      wheel.mouseX = e.clientX - rect.left;
      wheel.mouseY = e.clientY - rect.top;

      const lineH = 16;
      const pageH = viewport.canvasH || 600;
      const raw =
        e.deltaMode === 2 ? e.deltaY * pageH : e.deltaMode === 1 ? e.deltaY * lineH : e.deltaY;

      wheel.delta += raw;

      if (!wheel.framePending) {
        wheel.framePending = true;
        requestAnimationFrame(flushWheel);
      }
    },
    { passive: false }
  );
}

function attachDoubleClick({ canvas, viewport, locked, draw }) {
  canvas.addEventListener('dblclick', () => {
    if (locked()) return;
    resetViewport(viewport);
    draw();
  });
}

function attachRightClick({ canvas, viewport, locked, draw }) {
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (locked()) return;
    const rect = canvas.getBoundingClientRect();
    zoomAt(viewport, e.clientX - rect.left, e.clientY - rect.top, viewport.zoomFactor / 1.2);
    draw();
  });
}

// Two fingers zoom by the change in their distance since the last touch
// event, about their midpoint: spreading them to twice the distance doubles
// the zoom, and fingers held still leave it unchanged. A locked view keeps
// measuring, so a pinch held until the view is free carries on with no jump.
function attachPinch({ canvas, viewport, interaction, locked, draw }) {
  const { pinch } = interaction;

  // Record the touches' distance and midpoint (canvas pixels) in pinch.
  function measure(e) {
    const [t0, t1] = e.touches;
    const rect = canvas.getBoundingClientRect();
    pinch.dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    pinch.centerX = (t0.clientX + t1.clientX) / 2 - rect.left;
    pinch.centerY = (t0.clientY + t1.clientY) / 2 - rect.top;
  }

  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        measure(e);
      }
    },
    { passive: false }
  );

  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 2 && pinch.dist !== null) {
        e.preventDefault();
        const lastDist = pinch.dist;
        measure(e);
        // Two touches at one point have no distance to scale by.
        if (locked() || lastDist === 0 || pinch.dist === lastDist) return;
        const ratio = pinch.dist / lastDist;
        zoomAt(viewport, pinch.centerX, pinch.centerY, viewport.zoomFactor * ratio);
        draw();
      }
    },
    { passive: false }
  );

  canvas.addEventListener('touchend', () => {
    pinch.dist = null;
  });
}

import { state } from './state.js';
import { zoomAt, resetViewport } from './viewport.js';
import { getCanvasElement } from './canvas-renderer.js';

const { viewport, interaction } = state;

export function attachMouseEvents(draw) {
  const canvas = getCanvasElement();
  const { drag } = interaction;

  canvas.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    drag.active = true;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.startPanX = viewport.panX;
    drag.startPanY = viewport.panY;
    canvas.style.cursor = 'grabbing';
  });

  window.addEventListener('mousemove', e => {
    if (!drag.active) return;
    viewport.panX = drag.startPanX + (e.clientX - drag.startX);
    viewport.panY = drag.startPanY + (e.clientY - drag.startY);
    requestDraw(draw);
  });

  window.addEventListener('mouseup', () => {
    if (!drag.active) return;
    drag.active = false;
    canvas.style.cursor = '';
  });
}

export function attachWheelEvent(draw) {
  const canvas = getCanvasElement();
  const { wheel } = interaction;

  function flushWheel() {
    wheel.framePending = false;
    if (wheel.delta === 0) return;
    const factor = Math.exp(-wheel.delta * 0.001);
    zoomAt(viewport, wheel.mouseX, wheel.mouseY, viewport.zoomFactor * factor);
    wheel.delta = 0;
    draw();
  }

  canvas.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      wheel.mouseX = e.clientX - rect.left;
      wheel.mouseY = e.clientY - rect.top;

      const lineH = 16;
      const pageH = viewport.canvasH || 600;
      const raw =
        e.deltaMode === 2 ? e.deltaY * pageH :
        e.deltaMode === 1 ? e.deltaY * lineH :
        e.deltaY;

      wheel.delta += raw;

      if (!wheel.framePending) {
        wheel.framePending = true;
        requestAnimationFrame(flushWheel);
      }
    },
    { passive: false }
  );
}

export function attachDoubleClickEvent(draw) {
  const canvas = getCanvasElement();

  canvas.addEventListener('dblclick', () => {
    resetViewport(viewport);
    draw();
  });
}

export function attachRightClickEvent(draw) {
  const canvas = getCanvasElement();

  canvas.addEventListener('contextmenu', e => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoomAt(viewport, e.clientX - rect.left, e.clientY - rect.top, viewport.zoomFactor / 1.2);
    draw();
  });
}

export function attachTouchEvents(draw) {
  const canvas = getCanvasElement();
  const { pinch } = interaction;

  canvas.addEventListener(
    'touchstart',
    e => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const t0 = e.touches[0], t1 = e.touches[1];
        pinch.dist = Math.hypot(
          t1.clientX - t0.clientX,
          t1.clientY - t0.clientY
        );
        const rect = canvas.getBoundingClientRect();
        pinch.centerX = ((t0.clientX + t1.clientX) / 2) - rect.left;
        pinch.centerY = ((t0.clientY + t1.clientY) / 2) - rect.top;
      }
    },
    { passive: false }
  );

  canvas.addEventListener(
    'touchmove',
    e => {
      if (e.touches.length === 2 && pinch.dist !== null) {
        e.preventDefault();
        const t0 = e.touches[0], t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        const ratio = dist / pinch.dist;
        pinch.dist = dist;

        const rect = canvas.getBoundingClientRect();
        pinch.centerX = ((t0.clientX + t1.clientX) / 2) - rect.left;
        pinch.centerY = ((t0.clientY + t1.clientY) / 2) - rect.top;

        zoomAt(viewport, pinch.centerX, pinch.centerY, viewport.zoomFactor * ratio * 2.0);
        draw();
      }
    },
    { passive: false }
  );

  canvas.addEventListener('touchend', () => {
    pinch.dist = null;
  });
}

export function attachResizeEvent(draw) {
  window.addEventListener('resize', () => {
    draw();
  });
}

function requestDraw(draw) {
  if (interaction.drawPending) return;
  interaction.drawPending = true;
  requestAnimationFrame(() => {
    interaction.drawPending = false;
    draw();
  });
}

export { requestDraw };

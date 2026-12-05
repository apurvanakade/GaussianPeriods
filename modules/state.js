// Centralized mutable state: computation results, viewport transforms, interaction state
export const state = {
  points: [],
  orderedPoints: [],
  current: null, // metadata of the plot on screen: n, w, c, order, gcds, timing (no points)
  colorCount: 3,
  plotMode: 'number',
  trackedK: null,

  // Viewport: complex plane to canvas transformation
  zoomFactor: 1,
  panX: 0,
  panY: 0,
  showGridlines: true,

  // Canvas: dimensions and DPI for proper rendering
  canvasW: 0,
  canvasH: 0,
  dpr: 1,

  // Drag interaction state
  rafPending: false,
  isDragging: false,
  dragStartX: 0,
  dragStartY: 0,
  dragPanX: 0,
  dragPanY: 0,

  // Touch pinch gesture state
  lastPinchDist: null,
  lastPinchMX: 0,
  lastPinchMY: 0,

  // Mouse wheel zoom state (debounced via RAF)
  pendingWheelMX: 0,
  pendingWheelMY: 0,
  pendingWheelDelta: 0,
  wheelRafPending: false,

  // Animation state
  isAnimating: false,
  animationK: 0,
  animationSpeed: 1,
  animationStartTime: null,
  animationElapsedTime: 0,
  lastAnimationFrameTime: null,
  pointsPerSecond: 100,
  animationFrameId: null, // pending requestAnimationFrame of the animation loop

  recolorTimer: null
};

// Cancel the animation loop's pending frame, so no two loops can run at once.
export function cancelAnimationLoop(state) {
  if (state.animationFrameId !== null) {
    cancelAnimationFrame(state.animationFrameId);
    state.animationFrameId = null;
  }
}

// Stop the animation and rewind it to the start, forgetting any paused position.
export function resetAnimationState(state) {
  cancelAnimationLoop(state);
  state.isAnimating = false;
  state.animationK = 0;
  state.animationStartTime = null;
  state.animationElapsedTime = 0;
  state.lastAnimationFrameTime = null;
}

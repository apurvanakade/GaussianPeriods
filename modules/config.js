// Shared limits for the visualizer and its worker.

// Largest n the visualizer computes. The worker keeps about 36 bytes per point,
// and k * r (both below n) must stay below Number.MAX_SAFE_INTEGER (n < 9.4e7).
export const MAX_N = 20_000_000;

// A computation still running after this long is stopped.
export const COMPUTE_TIMEOUT_MS = 30_000;

// Zoom limits shared by the wheel, pinch, buttons and box zoom.
export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 200;

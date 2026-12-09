// Runs the computation (compute/worker.js) in a worker, for the visualizer and
// the embedded plots (embed/embed.js).

import { COMPUTE_TIMEOUT_MS } from './config.js';

// A runner of computations, one at a time: starting a new one stops the one
// before it. The visualizer uses the shared runner below; each embedded plot
// makes its own, so the plots of one page compute side by side.
export function createWorkerManager() {
  // One worker per computation.
  let current = null; // { worker, timer }

  function stopCurrent() {
    if (!current) return;
    clearTimeout(current.timer);
    current.worker.terminate();
    current = null;
  }

  // Calls callback(result) or callback(null, error) once, unless a later call
  // to computeAsync or terminateWorker supersedes this computation first.
  // result is the worker's: { orbitOf, reals, imags, pointOf, order,
  // distinctCount, factors }. The timeout covers computing the points (the worker says when
  // they are computed), not counting the distinct ones and factoring N, ω and
  // ω - 1 after it.
  function computeAsync(n, w, callback) {
    stopCurrent();

    const worker = new Worker(new URL('../compute/worker.js', import.meta.url), {
      type: 'module'
    });
    const job = { worker, timer: null };
    current = job;

    const finish = (result, error) => {
      if (current !== job) return;
      stopCurrent();
      callback(result, error);
    };

    worker.onmessage = ({ data }) => {
      if (current !== job) return;
      if (data.computed) {
        clearTimeout(job.timer);
      } else if (data.error) {
        finish(null, new Error(data.error));
      } else {
        finish(data);
      }
    };

    worker.onerror = (err) => {
      finish(null, new Error(`Worker error: ${err.message}`));
    };

    job.timer = setTimeout(() => {
      finish(
        null,
        new Error(
          `Computation timeout exceeded (${COMPUTE_TIMEOUT_MS / 1000}s). Try a different N.`
        )
      );
    }, COMPUTE_TIMEOUT_MS);

    worker.postMessage({ n, w });
  }

  return { computeAsync, terminateWorker: stopCurrent };
}

// The visualizer's runner.
const shared = createWorkerManager();
export const computeAsync = shared.computeAsync;
export const terminateWorker = shared.terminateWorker;

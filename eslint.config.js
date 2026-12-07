import js from '@eslint/js';
import globals from 'globals';

// The modules worker.js imports (directly or through each other). They also
// run in the worker, so they get only the globals browsers, workers and Node
// share: no window or document.
const workerModules = ['modules/gaussian-periods.js', 'modules/math-utils.js', 'modules/config.js'];

export default [
  // site_libs/ and _extensions/ are written by Quarto.
  { ignores: ['node_modules/', 'site_libs/', '_extensions/', '.quarto/'] },
  js.configs.recommended,
  {
    rules: {
      'no-unused-vars': 'error'
    }
  },
  {
    // The site's ES modules, loaded by the pages with <script type="module">.
    files: ['*.js', 'modules/**/*.js'],
    ignores: ['worker.js', 'eslint.config.js', ...workerModules],
    languageOptions: {
      sourceType: 'module',
      globals: globals.browser
    }
  },
  {
    // theme.js is a classic script, loaded in <head> before first paint.
    files: ['theme.js'],
    languageOptions: { sourceType: 'script' }
  },
  {
    // A module worker, started by modules/worker-manager.js.
    files: ['worker.js'],
    languageOptions: { sourceType: 'module', globals: globals.worker }
  },
  {
    files: workerModules,
    languageOptions: { sourceType: 'module', globals: globals['shared-node-browser'] }
  },
  {
    // Unit tests (node --test), the scripts and this config run in Node.
    files: ['test/**/*.js', 'scripts/**/*.mjs', 'eslint.config.js'],
    languageOptions: { sourceType: 'module', globals: globals.node }
  }
];

import js from '@eslint/js';
import globals from 'globals';

export default [
  // site_libs/ and _extensions/ are written by Quarto; notes/ is gitignored.
  { ignores: ['node_modules/', 'site_libs/', '_extensions/', '.quarto/', 'notes/'] },
  js.configs.recommended,
  {
    rules: {
      'no-unused-vars': 'error'
    }
  },
  {
    // The site's ES modules, loaded by the pages with <script type="module">.
    files: ['*.js', 'modules/**/*.js'],
    ignores: ['eslint.config.js'],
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
    files: ['compute/worker.js'],
    languageOptions: { sourceType: 'module', globals: globals.worker }
  },
  {
    // compute/ holds the mathematics. Its modules run in the worker, in Node
    // and on a page, so they get only the globals all three share: no window
    // or document.
    files: ['compute/**/*.js'],
    ignores: ['compute/worker.js'],
    languageOptions: { sourceType: 'module', globals: globals['shared-node-browser'] }
  },
  {
    // Unit tests (node --test), the scripts and this config run in Node.
    files: ['test/**/*.js', 'scripts/**/*.mjs', 'eslint.config.js'],
    languageOptions: { sourceType: 'module', globals: globals.node }
  }
];

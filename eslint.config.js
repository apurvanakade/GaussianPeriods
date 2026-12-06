import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/'] },
  js.configs.recommended,
  {
    rules: {
      'no-unused-vars': 'error'
    }
  },
  {
    // The site's ES modules, loaded by the pages with <script type="module">.
    files: ['*.js', 'modules/**/*.js'],
    ignores: ['worker.js', 'eslint.config.js'],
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
    // Unit tests (node --test) and this config run in Node.
    files: ['test/**/*.js', 'eslint.config.js'],
    languageOptions: { sourceType: 'module', globals: globals.node }
  }
];

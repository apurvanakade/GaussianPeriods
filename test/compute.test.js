import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// compute/ is the mathematics, kept apart from the pages: its modules import
// only each other, and use no page.
const dir = new URL('../compute/', import.meta.url);
const files = readdirSync(dir)
  .filter((name) => name.endsWith('.js'))
  .sort();

test('compute/ holds the computation, its helpers and the worker', () => {
  assert.deepEqual(files, [
    'distinct-points.js',
    'gaussian-periods.js',
    'number-theory.js',
    'worker.js'
  ]);
});

test('a compute/ module imports only modules of compute/', () => {
  for (const name of files) {
    const source = readFileSync(new URL(name, dir), 'utf8');
    assert.ok(!/\bimport\s*\(/.test(source), `${name}: no dynamic import`);
    const imports = [
      ...source.matchAll(/^\s*(?:import|export)\b[^'"]*\bfrom\s*['"]([^'"]+)['"]/gm)
    ];
    for (const [, specifier] of imports) {
      assert.match(specifier, /^\.\/[\w-]+\.js$/, `${name} imports ${specifier}`);
      assert.ok(files.includes(specifier.slice(2)), `${name} imports ${specifier}`);
    }
  }
});

test('a compute/ module uses no page', () => {
  for (const name of files) {
    const source = readFileSync(new URL(name, dir), 'utf8');
    assert.ok(!/\b(?:document|window|localStorage)\b/.test(source), name);
  }
});

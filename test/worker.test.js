import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_N } from '../modules/config.js';

// worker.js talks to `self`; a stub records what it posts.
const posted = [];
globalThis.self = {
  postMessage(message, transfer) {
    posted.push({ message, transfer });
  },
};
await import('../worker.js');

function send(data) {
  posted.length = 0;
  self.onmessage({ data });
  assert.equal(posted.length, 1, 'posts exactly one message');
  return posted[0];
}

test('worker posts the points, residues, order and distinct count, transferring the buffers', () => {
  const { message, transfer } = send({ n: 13, w: 3 });
  assert.deepEqual(Object.keys(message),
    ['reals', 'imags', 'residues', 'order', 'distinctCount', 'countTime']);
  assert.equal(message.distinctCount, 5);  // the period at k = 0 and the 4 coset periods
  assert.ok(message.countTime >= 0);
  assert.ok(message.reals instanceof Float64Array);
  assert.ok(message.imags instanceof Float64Array);
  assert.ok(message.residues instanceof Int32Array);
  assert.deepEqual([...message.residues], [1, 3, 9]);
  assert.equal(message.order, 3);
  assert.equal(message.reals.length, 13);
  assert.deepEqual(transfer, [message.reals.buffer, message.imags.buffer, message.residues.buffer]);
});

test('worker posts an error message for invalid input', () => {
  const { message, transfer } = send({ n: MAX_N + 1, w: 3 });
  assert.deepEqual(message, {
    error: `n must be an integer from 2 to ${MAX_N.toLocaleString()} and omega a positive integer.`,
  });
  assert.equal(transfer, undefined);
});

test('worker posts an error instead of looping forever when n and w are not coprime', () => {
  const { message, transfer } = send({ n: 4, w: 2 });
  assert.deepEqual(message, { error: 'n and omega must be coprime. gcd(4, 2) = 2.' });
  assert.equal(transfer, undefined);
});

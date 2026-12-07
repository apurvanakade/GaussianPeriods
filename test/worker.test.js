import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_N } from '../compute/gaussian-periods.js';

// compute/worker.js talks to `self`; a stub records what it posts.
const posted = [];
globalThis.self = {
  postMessage(message, transfer) {
    posted.push({ message, transfer });
  }
};
await import('../compute/worker.js');

// The messages the worker posts for data.
function send(data) {
  posted.length = 0;
  globalThis.self.onmessage({ data });
  return [...posted];
}

test('worker posts { computed: true }, then the orbits, their periods, the order, distinct count and factorizations, transferring the buffers', () => {
  const messages = send({ n: 13, w: 3 });
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[0], { message: { computed: true }, transfer: undefined });
  const { message, transfer } = messages[1];
  assert.deepEqual(Object.keys(message), [
    'orbitOf',
    'reals',
    'imags',
    'pointOf',
    'order',
    'distinctCount',
    'factors'
  ]);
  assert.deepEqual(message.factors, { n: [[13, 1]], omega: [[3, 1]], omegaMinusOne: [[2, 1]] });
  assert.equal(message.distinctCount, 5); // the period at k = 0 and the 4 coset periods
  assert.ok(message.reals instanceof Float64Array);
  assert.ok(message.imags instanceof Float64Array);
  assert.ok(message.orbitOf instanceof Int32Array);
  assert.equal(message.orbitOf.length, 13);
  assert.equal(message.order, 3);
  assert.equal(message.reals.length, 5); // one period per orbit
  assert.equal(message.imags.length, 5);
  assert.ok(message.pointOf instanceof Int32Array);
  assert.equal(message.pointOf.length, 5); // one number per orbit
  assert.deepEqual([...message.pointOf].sort(), [0, 1, 2, 3, 4]); // five different points
  assert.deepEqual(transfer, [
    message.orbitOf.buffer,
    message.reals.buffer,
    message.imags.buffer,
    message.pointOf.buffer
  ]);
});

test('worker factors N, ω and ω - 1, including ω = 1 and a large prime ω', () => {
  assert.deepEqual(send({ n: 91205, w: 39626 })[1].message.factors, {
    n: [
      [5, 1],
      [17, 1],
      [29, 1],
      [37, 1]
    ],
    omega: [
      [2, 1],
      [19813, 1]
    ],
    omegaMinusOne: [
      [5, 3],
      [317, 1]
    ]
  });
  assert.deepEqual(send({ n: 12, w: 1 })[1].message.factors, {
    n: [
      [2, 2],
      [3, 1]
    ],
    omega: [],
    omegaMinusOne: []
  });
  const prime = 9007199254740881; // the largest prime below 2^53
  assert.deepEqual(send({ n: 13, w: prime })[1].message.factors.omega, [[prime, 1]]);
});

test('worker posts an error message for invalid input', () => {
  assert.deepEqual(send({ n: MAX_N + 1, w: 3 }), [
    {
      message: {
        error: `N must be an integer from 2 to ${MAX_N.toLocaleString()} and ω a positive integer.`
      },
      transfer: undefined
    }
  ]);
});

test('worker posts an error instead of looping forever when n and w are not coprime', () => {
  assert.deepEqual(send({ n: 4, w: 2 }), [
    {
      message: { error: 'N and ω must be coprime. gcd(4, 2) = 2.' },
      transfer: undefined
    }
  ]);
});

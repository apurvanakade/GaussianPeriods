// Counts the distinct points among complex numbers given in floating point.
//
// Two k in one orbit share one stored period (gaussian-periods.js), but
// periods of different orbits can be equal too (many orbits sum to 0, say),
// and floating point then gives values a few 1e-16 apart. So each coordinate
// is rounded to the nearest multiple of 10^-6, and points are distinct when
// their rounded coordinates differ. A value that is exactly a multiple of
// 10^-6, such as 0 or an integer, sits in the middle of its rounding
// interval, so its computed copies all round to it.

const SCALE = 1e6; // 6 decimal places
const TWO_32 = 2 ** 32;

// x as a whole number of 10^-6, rounded to the nearest (never -0). Expects
// |x| < 2^53 / 10^6 (about 9e9), so that the result is a safe integer.
export function roundedKey(x) {
  return Math.round(x * SCALE) + 0;
}

// The number of distinct points reals[i] + i imags[i], to 6 decimal places.
// The pairs of rounded coordinates go into an open-addressing hash table
// (linear probing) that doubles to stay at most half full: 32 to 64 bytes per
// distinct point, and half as much again while the table grows.
export function countDistinctPoints(reals, imags) {
  let size = 1024;
  let keys = emptyTable(size); // slot s holds a key pair at 2s, 2s + 1; NaN: empty
  let count = 0;
  for (let i = 0; i < reals.length; i++) {
    if (insertKeyPair(keys, size, roundedKey(reals[i]), roundedKey(imags[i]))) {
      count++;
      if (2 * count > size) {
        const old = keys;
        size *= 2;
        keys = emptyTable(size);
        for (let s = 0; s < old.length; s += 2) {
          if (!Number.isNaN(old[s])) insertKeyPair(keys, size, old[s], old[s + 1]);
        }
      }
    }
  }
  return count;
}

function emptyTable(size) {
  return new Float64Array(2 * size).fill(NaN);
}

// Add the pair (re, im) to the table keys of size slots, unless it is there
// already; returns whether it was added. The table must have an empty slot.
function insertKeyPair(keys, size, re, im) {
  const mask = size - 1;
  let slot = hashPair(re, im) & mask;
  for (;;) {
    const i = 2 * slot;
    if (Number.isNaN(keys[i])) {
      keys[i] = re;
      keys[i + 1] = im;
      return true;
    }
    if (keys[i] === re && keys[i + 1] === im) return false;
    slot = (slot + 1) & mask;
  }
}

// A 32-bit hash of two safe integers of either sign: MurmurHash3's finalizer
// over their low and high 32 bits.
function hashPair(a, b) {
  let h = fmix(a | 0);
  h = fmix(h ^ (Math.floor(a / TWO_32) | 0));
  h = fmix(h ^ (b | 0));
  return fmix(h ^ (Math.floor(b / TWO_32) | 0));
}

function fmix(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return h ^ (h >>> 16);
}

// Counts the distinct points of a plot (the number the summary shows as
// "visible"), and says which entries are the same point.
//
//
// WHY THIS IS NOT JUST THE NUMBER OF ORBITS
//
// gaussian-periods.js stores one period per orbit, so two k in the same orbit
// are the same point. But two different orbits can have the same period too.
// For n = 185,925 and w = 766 there are 22,329 orbits and only 12,406
// distinct periods; many orbits have period 0, for example.
//
// The periods of two such orbits are computed by different sums, and floating
// point gives results that differ in the last digits, about 1e-16 apart. So
// comparing the stored numbers with === would count them as two points.
//
//
// THE METHOD
//
// 1. Round each coordinate to the nearest multiple of 10^-6 (roundedKey).
//    Two points are counted as the same when both rounded coordinates agree.
// 2. Put the pairs of rounded coordinates into a hash table, and number the
//    ones that were not there already (labelDistinctPoints). The count is how
//    many numbers were given out (countDistinctPoints).
//
// Rounding to the NEAREST multiple, not down, matters. Many periods are
// exactly 0 or an integer. Their computed copies are scattered a few 1e-16 on
// either side of the true value. Rounding down would send 1e-16 to 0 and
// -1e-16 to -0.000001: two points. Rounding to the nearest sends both to 0,
// because the true value sits in the middle of its rounding interval.
//
// What the count cannot do: two periods that really differ by less than about
// 10^-6 are counted as one, and two copies of a period that lies within a
// rounding error of the boundary between two intervals (an odd multiple of
// 0.5·10^-6) may be counted as two.
//
// The cost is one hash-table insertion per orbit, not per k.

// The number of decimal places kept: coordinates are compared in units of
// 10^-6.
const SCALE = 1e6;
const TWO_32 = 2 ** 32;

// x in units of 10^-6, rounded to the nearest whole number.
//
//   roundedKey(1.2345674) is 1234567
//   roundedKey(-0.5)      is -500000
//   roundedKey(-1e-16)    is 0
//
// The "+ 0" turns -0 into 0. Math.round(-1e-10) is -0, and although
// -0 === 0, keeping one form means the keys of equal points are identical
// however they are later compared or printed.
//
// Expects |x| < 2^53 / 10^6 (about 9e9), so that the result is an exact
// integer. A period is a sum of d numbers of size 1, so |x| <= d <= 2e7.
export function roundedKey(x) {
  return Math.round(x * SCALE) + 0;
}

// Numbers the distinct points reals[i] + i imags[i], to 6 decimal places.
// reals and imags are arrays of the same length; the worker passes the two
// arrays computeGaussianPeriods returns, one entry per orbit.
//
// Returns { count, pointOf }: count is the number of distinct points, and
// pointOf[i] (an Int32Array) the number of point i, from 0 to count - 1 in
// order of first appearance. Two entries are the same point exactly when
// their numbers agree, so a caller can count the distinct points of any
// subset of the entries without a hash table of its own (the color strip
// counts each color class's).
//
// The hash table. Each point becomes a pair of integers (roundedKey of its
// real and imaginary parts). The table is one Float64Array of `size` slots,
// two numbers per slot: slot s holds a pair at positions 2s and 2s + 1, and
// NaN at 2s marks an empty slot (no key is NaN). A second array, ids, holds
// the number of the point in each used slot.
//
// - To insert a pair, hash it to a starting slot and step forward, wrapping
//   around at the end, until the pair itself is found (seen before) or an
//   empty slot is found (new: store it there). This is open addressing with
//   linear probing.
// - `size` is a power of 2, so "slot mod size" is the bit operation
//   `slot & (size - 1)`.
// - When the table gets more than half full it is replaced by one twice the
//   size, and every pair is inserted again. Staying at most half full keeps
//   the walks short: a few slots on average.
//
// Memory: 20 bytes per slot and at most half the slots used, so 40 to 80
// bytes per distinct point, and half as much again while the table grows;
// and 4 bytes per entry for pointOf.
// A JavaScript Map of strings such as "0.500000,-1.250000" would do the same
// job with several times the memory and the cost of building each string.
export function labelDistinctPoints(reals, imags) {
  const pointOf = new Int32Array(reals.length);
  let size = 1024;
  let keys = emptyTable(size);
  let ids = new Int32Array(size);
  let count = 0;
  for (let i = 0; i < reals.length; i++) {
    const found = insertKeyPair(keys, size, roundedKey(reals[i]), roundedKey(imags[i]));
    if (found >= 0) {
      pointOf[i] = ids[found];
      continue;
    }
    ids[~found] = count;
    pointOf[i] = count;
    count++;

    // More than half full: move every pair to a table of twice the size.
    if (2 * count > size) {
      const oldKeys = keys;
      const oldIds = ids;
      size *= 2;
      keys = emptyTable(size);
      ids = new Int32Array(size);
      for (let s = 0; s < oldIds.length; s++) {
        if (Number.isNaN(oldKeys[2 * s])) continue;
        ids[~insertKeyPair(keys, size, oldKeys[2 * s], oldKeys[2 * s + 1])] = oldIds[s];
      }
    }
  }
  return { count, pointOf };
}

// The number of distinct points reals[i] + i imags[i], to 6 decimal places.
export function countDistinctPoints(reals, imags) {
  return labelDistinctPoints(reals, imags).count;
}

// A table of `size` empty slots (two numbers each, all NaN).
function emptyTable(size) {
  return new Float64Array(2 * size).fill(NaN);
}

// Looks the pair (re, im) up in the table `keys` of `size` slots, adding it
// if it is not there. Returns its slot s if it was there, and ~s (a negative
// number; ~~s is s again) if it was added at slot s.
//
// The table must have an empty slot, or the walk would never end;
// labelDistinctPoints keeps it at most half full.
function insertKeyPair(keys, size, re, im) {
  const mask = size - 1;
  let slot = hashPair(re, im) & mask;
  for (;;) {
    const i = 2 * slot;
    if (Number.isNaN(keys[i])) {
      keys[i] = re;
      keys[i + 1] = im;
      return ~slot;
    }
    if (keys[i] === re && keys[i + 1] === im) return slot;
    slot = (slot + 1) & mask; // the next slot, wrapping around
  }
}

// A 32-bit hash of the pair of integers (a, b): the slot where the search
// for the pair starts.
//
// A good hash sends nearby pairs to unrelated slots. The points of a plot are
// often evenly spaced, and a simple formula such as a + 31 b would send them
// to runs of neighboring slots, which makes the walks in insertKeyPair long.
//
// The keys can exceed 32 bits (up to about 2e13), and JavaScript's bit
// operations work on 32 bits. So each key is cut in two: `a | 0` is its low
// 32 bits, and `Math.floor(a / 2^32) | 0` its high bits. The four pieces are
// mixed in one after another with fmix.
function hashPair(a, b) {
  let h = fmix(a | 0);
  h = fmix(h ^ (Math.floor(a / TWO_32) | 0));
  h = fmix(h ^ (b | 0));
  return fmix(h ^ (Math.floor(b / TWO_32) | 0));
}

// Scrambles a 32-bit integer so that changing any one bit of the input
// changes about half the bits of the output. This is the finishing step
// ("fmix32") of the MurmurHash3 hash function by Austin Appleby; the two
// multipliers are its constants. Math.imul is 32-bit integer multiplication.
function fmix(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return h ^ (h >>> 16);
}

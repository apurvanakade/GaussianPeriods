// Euclidean algorithm for greatest common divisor
export function gcd(a, b) {
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

// Extended Euclidean algorithm: finds modular inverse of w modulo n
export function modInverse(w, n) {
  let [oldR, r, oldS, s] = [w, n, 1, 0];
  while (r) {
    const q = Math.floor(oldR / r);
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  return oldR === 1 ? ((oldS % n) + n) % n : null;
}

// The prime factorization of a safe integer m by trial division: [prime,
// exponent] pairs, primes increasing. Empty for m < 2.
export function factorize(m) {
  const factors = [];
  for (let p = 2; p * p <= m; p += p === 2 ? 1 : 2) {
    if (m % p !== 0) continue;
    let exponent = 0;
    do {
      m /= p;
      exponent++;
    } while (m % p === 0);
    factors.push([p, exponent]);
  }
  if (m > 1) factors.push([m, 1]);
  return factors;
}

// The number of distinct points reals[k] + i imags[k] to 6 decimal places: of
// distinct strings `${reals[k].toFixed(6)},${imags[k].toFixed(6)}`, counted
// without building them. Each coordinate becomes the integer fixedKey gives,
// and the key pairs go into an open-addressing hash table (linear probing)
// that doubles to stay at most half full.
export function countDistinctPoints(reals, imags) {
  let size = 1024;
  let keys = emptyTable(size); // slot s holds a key pair at 2s, 2s + 1; NaN: empty
  let count = 0;
  for (let k = 0; k < reals.length; k++) {
    if (insertKeyPair(keys, size, fixedKey(reals[k]), fixedKey(imags[k]))) {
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

const SCALE = 1e6; // 6 decimal places
const TWO_32 = 2 ** 32;

// An integer that is equal for two finite numbers exactly when their
// toFixed(6) strings are: m for x >= 0 (-0 included) and -m - 1 for x < 0,
// where m is the integer toFixed writes, |x| * 10^6 rounded to the nearest
// integer with ties up. toFixed writes "-" for every x < 0, so -1e-9 gives
// "-0.000000" and 1e-9 gives "0.000000". Expects |x| < 2^53 / 10^6 (about
// 9e9), so that m is a safe integer.
export function fixedKey(x) {
  const ax = Math.abs(x);
  const p = ax * SCALE; // within p * 2^-53 of the exact |x| * 10^6
  const f = Math.floor(p);
  const frac = p - f; // exact
  let m;
  if (Math.abs(frac - 0.5) > p * 2 ** -52) {
    m = frac < 0.5 ? f : f + 1;
  } else {
    // Too close to a tie for p to decide: read the digits toFixed writes.
    m = Number(ax.toFixed(6).replace('.', ''));
  }
  return x < 0 ? -m - 1 : m;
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

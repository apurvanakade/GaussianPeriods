// Integer arithmetic the site needs besides the periods themselves: gcd,
// inverses mod n and prime factorizations. Every argument is a safe integer.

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

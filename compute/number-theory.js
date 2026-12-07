// Integer arithmetic the site needs besides the periods themselves:
//
// - gcd: to check that N and ω are coprime before computing;
// - modInverse: the inverse of ω mod N, shown in the plot's summary;
// - factorize: the prime factorizations of N, ω, ω - 1 and the number of
//   colors, shown in the plot's summary.
//
// Every argument is a non-negative safe integer (below 2^53), so every step
// below is exact in JavaScript's numbers.

// The greatest common divisor of a and b, by the Euclidean algorithm.
//
// It rests on gcd(a, b) = gcd(b, a mod b): a common divisor of a and b also
// divides a mod b = a - q b, and the other way round. The second number
// shrinks at each step, and when it reaches 0 the first is the answer,
// since gcd(a, 0) = a.
//
//   gcd(12, 18): (12, 18) -> (18, 12) -> (12, 6) -> (6, 0), so 6.
//
// Cost: the pair at least halves every two steps, so about log(min(a, b))
// steps. gcd(0, 0) is 0.
export function gcd(a, b) {
  while (b) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a;
}

// The inverse of w mod n: the x in 0..n-1 with w x = 1 (mod n). Returns null
// if there is none, which is exactly when gcd(w, n) is not 1.
//
// This is the extended Euclidean algorithm. It runs the Euclidean algorithm
// on (w, n), and alongside each remainder keeps a coefficient s with
//
//   remainder = s · w   (mod n).
//
// The first two "remainders" are w and n themselves, with s = 1 and s = 0:
// w = 1·w, and n = 0·w mod n. Each step replaces a remainder by
// (older remainder) - q · (newer remainder), and the same combination of the
// two coefficients keeps the relation true. When the algorithm stops, the
// last non-zero remainder is gcd(w, n). If it is 1, then 1 = s · w (mod n),
// so s is the inverse.
//
//   modInverse(3, 7):   remainder   s
//                           3       1
//                           7       0
//                           3       1      (3 - 0·7)
//                           1      -2      (7 - 2·3)
//                           0              (stop)
//   The inverse is -2 = 5 (mod 7), and indeed 3·5 = 15 = 1 (mod 7).
export function modInverse(w, n) {
  let [olderR, newerR] = [w, n]; // two consecutive remainders
  let [olderS, newerS] = [1, 0]; // their coefficients
  while (newerR) {
    const q = Math.floor(olderR / newerR);
    [olderR, newerR] = [newerR, olderR - q * newerR];
    [olderS, newerS] = [newerS, olderS - q * newerS];
  }
  // olderR is now gcd(w, n), and olderS its coefficient, which may be
  // negative: bring it into 0..n-1.
  return olderR === 1 ? ((olderS % n) + n) % n : null;
}

// The prime factorization of m, as a list of [prime, exponent] pairs with the
// primes increasing. Empty for m < 2.
//
//   factorize(360) is [[2, 3], [3, 2], [5, 1]], for 360 = 2^3 · 3^2 · 5.
//
// This is trial division: try p = 2, 3, 5, 7, 9, ... (2, then the odd
// numbers), and divide m by p for as long as p divides it. Three remarks:
//
// - A p that divides m at that point is prime. Its own prime factors are
//   smaller than p, and they were all divided out of m earlier. So composite
//   candidates such as 9 or 15 are tried but never divide.
// - The loop stops once p·p > m. What is left of m then has no prime factor
//   up to its square root, so it is 1 or a prime, the largest prime factor.
// - m shrinks as factors are found, so the stopping point comes sooner.
//
// Cost: at most about sqrt(m) / 2 trial divisions, reached when m is prime or
// has a large prime factor. That is fast for N (at most 20,000,000, so 2,236
// divisions), but ω can be any safe integer, and a prime ω near 2^53 takes
// about 47 million divisions: most of a second. This is why the factoring
// runs in the worker.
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
  if (m > 1) factors.push([m, 1]); // what is left is prime
  return factors;
}

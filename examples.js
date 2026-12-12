// The example plots: the home page's tiles and live tile, and the visualizer's
// preset gallery, in this order.
//
// To add one:
//   1. Add a line below: n, w (ω) and c (colors). ω must be coprime to n, and
//      colors a proper divisor of n. `large: true` gives it a large home tile.
//   2. Run `npm run thumbnails` to draw its image, and commit the image too.
// `npm test` checks both steps.

export const EXAMPLES = [
  { n: 11663, w: 1711, c: 109 },
  { n: 16383, w: 2, c: 1 },
  { n: 19565, w: 171, c: 455 },
  { n: 29070, w: 1189, c: 171 },
  { n: 30030, w: 1693, c: 195 },
  { n: 37367, w: 608, c: 11 },
  { n: 44161, w: 608, c: 13 },
  { n: 51319, w: 27, c: 73 },
  { n: 51319, w: 138, c: 19 },
  { n: 51319, w: 430, c: 37 },
  { n: 52059, w: 766, c: 7 },
  { n: 61455, w: 4609, c: 15 },
  { n: 62160, w: 319, c: 777 },
  { n: 66005, w: 613, c: 215 },
  { n: 68913, w: 88, c: 9 },
  { n: 70091, w: 3447, c: 17 },
  { n: 70091, w: 21792, c: 119 },
  { n: 82677, w: 8147, c: 21 },
  { n: 91205, w: 1322, c: 37 },
  { n: 91205, w: 2337, c: 17 },
  { n: 91205, w: 39626, c: 145 },
  { n: 95095, w: 626, c: 455 },
  { n: 100000, w: 45807, c: 16 },
  { n: 185925, w: 766, c: 25, large: true },
  { n: 245820, w: 4609, c: 30 },
  { n: 255255, w: 254, c: 1001 },
  { n: 273615, w: 184747, c: 51, large: true },
  { n: 328549, w: 6077, c: 13 },
  { n: 328549, w: 9247, c: 127 },
  { n: 352655, w: 54184, c: 5, large: true },
  { n: 357193, w: 8862, c: 113 },
  { n: 398157, w: 1070, c: 37 },
  { n: 405557, w: 5507, c: 113 },
  { n: 455175, w: 3599, c: 2023 },
  { n: 477493, w: 2547, c: 31, large: true },
  { n: 478125, w: 3124, c: 153, large: true },
  { n: 988113, w: 710216, c: 211 },
  { n: 1000000, w: 45807, c: 32 },
  { n: 1065023, w: 219191, c: 1031 },
  { n: 1432479, w: 1463, c: 73 },
  { n: 1481151, w: 54184, c: 21, large: true },
  { n: 1971191, w: 240237, c: 1409 },
  { n: 6467729, w: 6085605, c: 401, large: true }
];

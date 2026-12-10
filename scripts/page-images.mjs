// The image each math page shows in the listing (math/index.qmd): the `image`
// in its front matter, a plot of one of the page's own examples, drawn by
// scripts/render-thumbnails.mjs like the home page's tiles.

import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);

// The front matter's `image`, as written: a path from math/.
const IMAGE = /^image:\s*(\S+)\s*$/m;
// An image of the plot for n, w and c (thumbnailPath in modules/home/mosaic.js).
const THUMBNAIL = /^\.\.\/(images\/thumbs\/gaussian-period-n(\d+)-w(\d+)-c(\d+)\.png)$/;

// For each page of math/ but the listing, in order of name:
//   { page, image, file, n, w, c }
// `page` is its name without .qmd and `image` its front matter's `image`
// (undefined if it has none). If that is a plot's image, `file` is its path
// from the site's root and n, w and c are the plot's.
export function pageImages() {
  return readdirSync(new URL('math/', root))
    .filter((name) => name.endsWith('.qmd') && name !== 'index.qmd')
    .sort()
    .map((name) => {
      const source = readFileSync(new URL(`math/${name}`, root), 'utf8');
      const [, frontMatter = ''] = source.match(/^---\n(.*?)\n---\n/s) ?? [];
      const image = frontMatter.match(IMAGE)?.[1];
      const [, file, n, w, c] = image?.match(THUMBNAIL) ?? [];
      return { page: name.slice(0, -4), image, file, n: Number(n), w: Number(w), c: Number(c) };
    });
}

// Whether the page's source has a `periods` shortcode for that plot (c is 1
// where the shortcode leaves it out).
export function pageHasPlot(page, { n, w, c }) {
  const source = readFileSync(new URL(`math/${page}.qmd`, root), 'utf8');
  return [...source.matchAll(/\{\{<\s*periods\s+(.*?)>\}\}/g)].some(([, args]) => {
    const value = (name) => Number(args.match(new RegExp(`(?:^|\\s)${name}=(\\d+)`))?.[1]);
    return value('n') === n && value('w') === w && (value('c') || 1) === c;
  });
}

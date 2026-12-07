# Contributing

The site is plain HTML, CSS and ES modules. GitHub Pages serves the repository root as it is, so nothing is built when the site is deployed. The gallery and the visualizer are hand-written; the prose pages (About) are written in [Quarto](https://quarto.org) and their rendered HTML is committed (see [Prose pages](#prose-pages-quarto)).

## Run it locally

Serve the folder with any static server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/> (the home page) or <http://localhost:8000/visualizer.html>.

Opening the HTML files straight from disk (`file://`) does not work: browsers refuse to load ES modules and module workers from `file://` URLs.

## Checks

You need Node 24. Install the development tools once:

```sh
npm ci
```

| Command                | What it does                                         |
| ---------------------- | ---------------------------------------------------- |
| `npm test`             | Unit tests (`node --test`, files in `test/`)         |
| `npm run lint`         | ESLint, including `no-unused-vars`                   |
| `npm run format:check` | Checks the files' formatting (see `.prettierignore`) |
| `npm run format`       | Formats the files with Prettier                      |
| `npm run pages`        | Renders the Quarto pages (needs Quarto)              |

CI runs `lint`, `format:check` and `test` on every push and pull request. Run them before you open a pull request.

`npm test` needs no installed packages, so it works without `npm ci`.

Tests are `test/<module>.test.js` (and `test/pages.test.js` for the pages' shared markup), using `node:test` and `node:assert/strict`. Run one file with `node --test test/<module>.test.js`.

## Conventions

- The mathematics lives in `compute/`: the periods, the count of distinct points, the number theory, and the worker that runs them. A module there imports only other `compute/` modules and uses no page (`test/compute.test.js` checks both), so it runs in the worker, in Node and on a page. A change to how something is computed updates `compute/README.md`, which explains the method to the site's readers.
- The computation returns one point per orbit of multiplication by ω, and the orbit of each `k` (`orbitOf`): point `k` is `reals[orbitOf[k]] + i * imags[orbitOf[k]]`. Code that draws or lists points reads them this way.
- Other code that can run without a page (input checks, plot metadata, layout) lives in its own module under `modules/` and should have unit tests.
- No module touches the page when it is imported. `visualizer.js` and `home.js` find the page's elements and hand them to the modules. `theme.js` is a classic script in `<head>` that applies the saved theme before the page renders.
- Every page has the same navbar markup (only `aria-current="page"` moves) and loads `navbar.css`, which styles it. The hand-written pages load `site.css` (the reset and the base colors and type), then `navbar.css`, then their own stylesheet. The navbar ends with a link to the repository on GitHub and the theme switch. A new hand-written page copies the navbar; a new navbar button goes into every page and into `_pages/navbar.html`.
- ESLint gives `compute/` only the globals that browsers, workers and Node share (no `window` or `document`), and `compute/worker.js` the worker's.
- Defaults and the gallery presets live in `modules/config.js`; the largest `n`, `MAX_N`, is in `compute/gaussian-periods.js`. The home page's mosaic is built from those presets, and its live tile draws every one with n up to `LIVE_TILE_MAX_N` (`modules/home/mosaic.js`): a new preset that small joins the live tile on its own. A new preset needs its tile image, which the mosaic and the visualizer's Examples panel both show: run `node scripts/render-thumbnails.mjs`, which draws the missing ones into `images/thumbs/`.
- The visualizer's canvas colors (background, axes, grid, tracked ring, box zoom) are CSS custom properties in `styles.css`, read by `modules/canvas-theme.js`. Point colors come from `buildPalette` in `modules/color-utils.js`. The light PNG download (for printing) has its own colors, the `--canvas-export-light-*` properties, and draws the points with `buildPalette` at `LIGHT_EXPORT_PALETTE_VALUE` (the same hues, darker).

## Prose pages (Quarto)

The pages that are mostly text and mathematics are Quarto documents: `about.qmd` becomes `about.html` beside it. `_quarto.yml` lists them under `render`.

You need Quarto 1.11.9, the version CI uses. After editing a `.qmd` file, `references.bib`, `_quarto.yml` or anything in `_pages/`, run:

```sh
npm run pages
```

It empties `site_libs/` and runs `quarto render`. Commit the changed sources together with what the render wrote: the `.html` page and `site_libs/`. Quarto names its stylesheets by a hash that differs between platforms, so a render on another machine may rename two files in `site_libs/bootstrap/`; commit that too.

CI checks that the pages render, and `npm test` checks that every `site_libs/` file a committed page loads is committed.

- `_pages/` holds what the Quarto pages share: `navbar.html` (the site's navbar), `head.html` (loads `theme.js` and `navbar.css`, and keeps Quarto's light and dark stylesheets in step with `theme.js`), and `theme-dark.scss` / `theme-light.scss` with `_page.scss` (the site's colors and the page layout).
- The look comes from the [mathviz](https://github.com/apurvanakade/mathviz) Quarto theme, installed in `_extensions/`. Update it with `quarto update extension apurvanakade/mathviz`, then `npm run pages`.
- `.nojekyll` tells GitHub Pages to serve the files as they are. Without it Pages runs Jekyll, which would read a `.qmd` file's front matter and try to process the page.
- Never edit a rendered `.html` page, `site_libs/` or `_extensions/` by hand.
- A new page: add `<name>.qmd`, list it under `render` in `_quarto.yml` and in `QUARTO_PAGES` in `test/pages.test.js`. Its navbar marks About as the current page unless it gets a navbar button of its own.
- `references.bib` is the bibliography. The About page lists every entry in it.

## Git blame

The commit that first formatted the repository with Prettier is listed in `.git-blame-ignore-revs`. GitHub's blame view skips it. To skip it locally too:

```sh
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

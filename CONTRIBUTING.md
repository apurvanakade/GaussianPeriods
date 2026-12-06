# Contributing

The site is plain HTML, CSS and ES modules with no build step. GitHub Pages serves the repository root as it is.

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

CI runs `lint`, `format:check` and `test` on every push and pull request. Run them before you open a pull request.

`npm test` needs no installed packages, so it works without `npm ci`.

Tests are `test/<module>.test.js` (and `test/pages.test.js` for the pages' shared markup), using `node:test` and `node:assert/strict`. Run one file with `node --test test/<module>.test.js`.

## Conventions

- Code that can run without a page (the computation, the math helpers, input checks, plot metadata) lives in its own module under `modules/` and should have unit tests.
- No module touches the page when it is imported. `visualizer.js` and `home.js` find the page's elements and hand them to the modules. `theme.js` is a classic script in `<head>` that applies the saved theme before the page renders.
- Every page has the same navbar markup (only `aria-current="page"` moves) and loads `site.css`, which styles it, before its own stylesheet. A new page copies the navbar; a new navbar button goes into every page.
- `worker.js` runs `modules/gaussian-periods.js`, `modules/math-utils.js` and `modules/config.js` in a module worker, so those may use only globals that browsers, workers and Node share (no `window` or `document`). If `worker.js` gains an import, add the module to `workerModules` in `eslint.config.js`.
- Limits, defaults and the gallery presets live in `modules/config.js`. The home page's mosaic is built from those presets, and its live tile draws every one with n up to `LIVE_TILE_MAX_N` (`modules/home/mosaic.js`): a new preset that small joins the live tile on its own. A new preset needs its image for the visualizer's gallery (`images/gaussian-period-n<n>-w<w>-c<c>.png`) and its tile image: run `node scripts/render-thumbnails.mjs`, which draws the missing ones into `images/thumbs/`.
- The visualizer's canvas colors (background, axes, grid, tracked ring, box zoom) are CSS custom properties in `styles.css`, read by `modules/canvas-theme.js`. Point colors come from `buildPalette` in `modules/color-utils.js`. The light PNG download (for printing) has its own colors, the `--canvas-export-light-*` properties, and draws the points with `buildPalette` at `LIGHT_EXPORT_PALETTE_VALUE` (the same hues, darker).

## Git blame

The commit that first formatted the repository with Prettier is listed in `.git-blame-ignore-revs`. GitHub's blame view skips it. To skip it locally too:

```sh
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

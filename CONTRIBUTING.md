# Contributing

The site is plain HTML, CSS and ES modules. GitHub Pages serves the repository root as it is, so nothing is built when the site is deployed. The gallery and the visualizer are hand-written; the prose pages (About) are written in [Quarto](https://quarto.org) and their rendered HTML is committed (see [Prose pages](#prose-pages-quarto)).

## How to contribute

Direct pushes to `main` are not accepted. Instead:

1. Fork the repository.
2. Make your change on a branch in your fork.
3. Run the [checks](#checks).
4. Open a pull request into `main`.

We highly recommend writing code with an AI assistant that follows the project's specifications in [CLAUDE.md](CLAUDE.md).

## Layout

The [README](README.md#how-the-code-fits-together) has a diagram of how the parts connect.

| Path                                                    | What is there                                             |
| ------------------------------------------------------- | --------------------------------------------------------- |
| `examples.js`                                           | The example plots                                         |
| `index.html`, `home.js`, `home.css`                     | Home page: a mosaic of example plots, led by a live tile  |
| `visualizer.html`, `visualizer.js`, `styles.css`        | The visualizer; `visualizer.js` only connects the modules |
| `site.css`, `navbar.css`, `theme.js`                    | Shared styling and the light/dark theme                   |
| `compute/`                                              | The mathematics ([compute/README.md](compute/README.md))  |
| `modules/`                                              | The pages' code; see each file's opening comment          |
| `about.qmd`, `_quarto.yml`, `_pages/`, `references.bib` | Sources of the [prose pages](#prose-pages-quarto)         |
| `about.html`, `site_libs/`, `_extensions/`              | Rendered or installed by Quarto                           |
| `images/`                                               | Tile images (`thumbs/`), favicon and UI assets            |
| `scripts/render-thumbnails.mjs`                         | Draws the tile images                                     |
| `test/`                                                 | Unit tests                                                |

## Run it locally

Serve the folder with any static server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/> (the home page) or <http://localhost:8000/visualizer.html>.

Opening the HTML files straight from disk (`file://`) does not work: browsers refuse to load ES modules and module workers from `file://` URLs.

## Checks

You need Node 26. Install the development tools once:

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

### Computation (`compute/`)

- All the mathematics goes here.
- Import only other `compute/` modules and never touch a page, so the code runs in the worker, in Node and on a page. `test/compute.test.js` and ESLint's globals enforce this.
- Results hold one point per orbit of multiplication by ω. Point `k` is `reals[orbitOf[k]] + i * imags[orbitOf[k]]`.
- If you change how something is computed, update [compute/README.md](compute/README.md).

### Modules

- Importing a module must not touch the page: `visualizer.js` and `home.js` find the elements and pass them in.
- Code that can run without a page (input checks, plot metadata, layout) gets its own module and unit tests.

### Navbar and styles

- Every page has the same navbar markup; only `aria-current="page"` moves.
- To change it, edit every hand-written page and `_pages/navbar.html`.
- The arrow beside Gallery (`.nav-menu-toggle`) is in every page's markup and hidden until a script marks its `.nav-split` with `has-menu`; only the visualizer does, to open its examples.
- The visualizer's controls panel is a column of `.panel-section` grids with one shared label column; its colors are custom properties on `.controls`, so a new control needs no light-theme rules.
- The panel's width is `--controls-width` on `.app`, set by the divider (`modules/panel-resizer.js`) and kept in localStorage. Its limits are in `PANEL_WIDTH` there and in the `clamp()` on `.controls`; `test/panel-resizer.test.js` checks that they agree.
- Stylesheets load in this order: `site.css`, `navbar.css`, the page's own.
- `theme.js` stays a classic script in `<head>`, so the saved theme applies before the page renders.

### Colors

- Canvas colors are CSS custom properties in `styles.css`, read by `modules/canvas-theme.js`.
- Point colors come from `buildPalette` in `modules/color-utils.js`.
- The light PNG download uses the `--canvas-export-light-*` properties and darker point colors (`LIGHT_EXPORT_PALETTE_VALUE`).

### Presets

- The example plots are in `examples.js`, whose opening comment says how to add one.
- Defaults are in `modules/config.js`; the largest `n` (`MAX_N`) is in `compute/gaussian-periods.js`.
- Every example also appears in the home page's live tile.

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

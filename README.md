# Gaussian Periods Visualizer

Gaussian Periods Visualizer is a small static web project for exploring Gaussian periods in the complex plane.

It includes:

- a home page that is the gallery: a wall of example plots, each opening in the visualizer
- an interactive visualizer for plotting and inspecting points
- an About page: who makes the site, and the papers it builds on

The goal is simple: make a fairly abstract number-theory object feel concrete, explorable, and a little beautiful.

## What You Can Do

- Plot Gaussian periods from your own `n`, `ω`, and `colors` values
- Pan, zoom, box-zoom, and reset the view
- Hover over points to inspect coordinates
- Track a specific `k`: switch tracking on, type `k`, and its point is ringed and its coordinates shown
- Animate the plot in order of k: a run takes 8 seconds whatever n is, or 0.5 to 64 seconds with the speed slider; play, pause, stop, or drag the progress bar to any point
- Read the summary: the prime factorizations of `N`, `ω`, `ω - 1` and `colors`, and the order of `ω`
- Filter the view by color groups using the preview strip
- Download the current plot as a PNG, as shown or on a white background for printing
- Download the computed data as a CSV
- Share a state through URL parameters

For larger computations, the visualizer now shows a loading placeholder instead of leaving the canvas blank, so it feels clearer when work is in progress.

## Project Layout

- `index.html`  
  The home page: a mosaic of the gallery's plots, led by a live tile that draws one plot after another.

- `visualizer.html`  
  The main interactive plotting interface.

- `about.qmd` / `about.html`  
  The About page, written in [Quarto](https://quarto.org); `about.html` is its rendered output. `_quarto.yml`, `_pages/`, `_extensions/`, `site_libs/` and `references.bib` belong to the Quarto pages. See [CONTRIBUTING.md](CONTRIBUTING.md).

- `navbar.css`  
  The navbar, in both themes. Every page loads it.

- `site.css`  
  Styling the hand-written pages share: the reset and the page's base colors and type, in both themes. Each loads it before `navbar.css` and its own stylesheet.

- `home.js` / `home.css`  
  Entry point and styling for the home page. `home.js` builds the mosaic's tiles from the presets in `modules/config.js` and starts the live tile, both in `modules/home/`.

- `visualizer.js` / `styles.css`  
  Entry point and styling for the visualizer. `visualizer.js` only connects the modules.

- `compute/`  
  The mathematics, apart from the pages: the Gaussian periods (`gaussian-periods.js`), the count of distinct points (`distinct-points.js`), gcd, inverses and factorizations (`number-theory.js`), and the worker that runs them off the main thread (`worker.js`). [compute/README.md](compute/README.md) explains the computation and why it takes about `n` steps.

- `modules/`  
  The pages' modules; none of the mathematics is here. `modules/home/` holds the home page's: the mosaic's tiles (`mosaic.js`), the live tile (`live-plot.js`) and how a plot is fitted into a tile (`tile-plot.js`). The live tile uses `animation-timing.js`, the visualizer's count of the points shown at each moment of a run, and `animation-loop.js`, which runs an animation only while its canvas is on screen and the tab is visible, and not when the reader prefers reduced motion, and `canvas-resolution.js`, which sizes a canvas for the screen's pixel density. The rest are the visualizer's, each owning one part of it: plotting from the inputs (`plotting.js`), input checks (`validation.js`), the plot's metadata and status text (`plot-info.js`), the color strip (`color-filter.js`), the animation, k tracking, zoom controls, pan and zoom gestures on the canvas (`canvas-gestures.js`), display options, the preset gallery, downloads (`export.js`), keyboard shortcuts, the tooltip and the point under the pointer (`hover-index.js`), browser history and the URL format (`url-state.js`), drawing (`canvas-renderer.js`, with `plot-layout.js` placing the points, `draw-order.js` choosing the one point drawn for each orbit, and `canvas-theme.js` reading its colors from `styles.css`), state, starting the worker (`worker-manager.js`), viewport logic, and the defaults and presets (`config.js`). `visualizer.js` finds the canvas and hands it to the modules that need it; no module touches the page when it is imported.

- `test/` / `package.json`  
  Unit tests for the pure functions, run with `npm test` (Node's built-in `node --test`; Node 24), plus ESLint and Prettier as development tools. See [CONTRIBUTING.md](CONTRIBUTING.md).

- `scripts/render-thumbnails.mjs`  
  Draws the mosaic's tile image for each preset into `images/thumbs/`. Run `node scripts/render-thumbnails.mjs` after adding a preset.

- `images/`  
  The tile images (`thumbs/`) that the home page's mosaic and the visualizer's Examples panel show, the favicon/title image, and UI assets.

## Quick Start

The gallery and the visualizer need no build step. (The About page is rendered with Quarto, and its output is committed.)

1. Serve the folder with a local server (for example `python3 -m http.server`), then open `index.html` to browse the gallery, or `visualizer.html` directly.
2. Enter values for:
   - `n`
   - `ω`
   - `colors`
3. Click `Plot`.

The pages load ES modules, which browsers do not load from `file://` URLs, so opening the HTML files directly from disk does not work.

To run the tests, lint and formatter, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Input Notes

- `n` should be an integer with `2 <= n <= 20,000,000` (larger plots need more memory than a browser tab has)
- `ω` should be an integer with `ω >= 1`
- `ω` must be coprime to `n`
- `colors` must be a positive proper divisor of `n`

If an input is invalid, the visualizer explains the issue in the summary panel.

## Interaction Cheatsheet

- Drag: pan
- Scroll or pinch: zoom
- Double-click: reset view
- Right-click: zoom out
- Hover: inspect a nearby point
- Enter (in n / ω / colors): plot
- Left/right arrows: move through selected color groups

## A Few Nice Touches

- The favicon/title image is now circular with real transparency
- The status area in the visualizer has been restyled to fit the rest of the app better

## Why It’s Organized This Way

The visualizer started as a single script and has been split into smaller modules so the rendering logic, event handling, computation, and state management are easier to reason about independently.

The mathematics is in `compute/` and the interface in `modules/`: `compute/` imports nothing from the pages, so the computation can be read, tested and run on its own.

## Deployment

The site is static and works well with GitHub Pages.

If a Pages deployment fails even though the build succeeds, it may be a GitHub-side deployment issue rather than a problem in the site itself. In that case, re-running the deployment is often enough.

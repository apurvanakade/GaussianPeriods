# Gaussian Periods Visualizer

Gaussian Periods Visualizer is a small static web project for exploring Gaussian periods in the complex plane.

It includes:

- a landing page that introduces the math in a more visual, approachable way
- an interactive visualizer for plotting and inspecting points
- a gallery of example parameter sets you can jump into directly

The goal is simple: make a fairly abstract number-theory object feel concrete, explorable, and a little beautiful.

## What You Can Do

- Plot Gaussian periods from your own `n`, `omega`, and `colors` values
- Pan, zoom, box-zoom, and reset the view
- Hover over points to inspect coordinates
- Track a specific `k` with both an input box and a slider
- Animate the plot point-by-point with adjustable speed
- Filter the view by color groups using the preview strip
- Download the current plot as a PNG, as shown or on a white background for printing
- Download the computed data as a CSV
- Share a state through URL parameters

For larger computations, the visualizer now shows a loading placeholder instead of leaving the canvas blank, so it feels clearer when work is in progress.

## Project Layout

- `index.html`  
  The landing page with the math overview, animated demos, and gallery.

- `visualizer.html`  
  The main interactive plotting interface.

- `landing.js` / `landing-styles.css`  
  Entry point and styling for the landing page. `landing.js` builds the gallery from the presets in `modules/config.js` and starts the demos in `modules/landing/`, one module per animation (the background, the unit circle, the grouped roots, the computation and the coloring demos, the last four sharing `demo-canvas.js`), plus the equations, the gallery cards and the gallery carousel.

- `roots-of-unity.html`, `character-grouping.html`, `minimal-polynomial.html` / `topic-page.js` / `topic-content.js`  
  The topic pages: `topic-page.js` renders each page from its entry in `topic-content.js` and draws its background.

- `visualizer.js` / `styles.css`  
  Entry point and styling for the visualizer. `visualizer.js` only connects the modules.

- `worker.js`  
  Runs the Gaussian period computation off the main thread.

- `modules/`  
  The modules. `modules/landing/` holds the landing page's (see `landing.js` above). The landing and topic pages' animations share `animation-loop.js`, which runs an animation only while its canvas is on screen and the tab is visible, and draws one still frame instead when the reader prefers reduced motion, and `canvas-resolution.js`, which sizes a canvas for the screen's pixel density. The rest are the visualizer's, each owning one part of it: plotting from the inputs (`plotting.js`), input checks (`validation.js`), the plot's metadata and status text (`plot-info.js`), the color strip (`color-filter.js`), the animation, k tracking, zoom controls, pan and zoom gestures on the canvas (`canvas-gestures.js`), display options, the preset gallery, downloads (`export.js`), keyboard shortcuts, the tooltip and the point under the pointer (`hover-index.js`), browser history and the URL format (`url-state.js`), drawing (`canvas-renderer.js`, with `plot-layout.js` placing the points and `canvas-theme.js` reading its colors from `styles.css`), state, the Gaussian period computation, math helpers, viewport logic, and the limits, defaults and presets (`config.js`). `visualizer.js` finds the canvas and hands it to the modules that need it; no module touches the page when it is imported.

- `test/` / `package.json`  
  Unit tests for the pure functions, run with `npm test` (Node's built-in `node --test`; Node 24), plus ESLint and Prettier as development tools. See [CONTRIBUTING.md](CONTRIBUTING.md).

- `images/`  
  Gallery images, favicon/title image, and UI assets.

## Quick Start

This project does not need a build step.

1. Serve the folder with a local server (for example `python3 -m http.server`), then open `index.html` to browse the landing page, or `visualizer.html` directly.
2. Enter values for:
   - `n`
   - `omega`
   - `colors`
3. Click `Plot`.

The pages load ES modules, which browsers do not load from `file://` URLs, so opening the HTML files directly from disk does not work.

To run the tests, lint and formatter, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Input Notes

- `n` should be an integer with `2 <= n <= 20,000,000` (larger plots need more memory than a browser tab has)
- `omega` should be an integer with `omega >= 1`
- `omega` must be coprime to `n`
- `colors` must be a positive proper divisor of `n`

If an input is invalid, the visualizer explains the issue in the summary panel.

## Interaction Cheatsheet

- Drag: pan
- Scroll or pinch: zoom
- Double-click: reset view
- Right-click: zoom out
- Hover: inspect a nearby point
- Enter (in n / omega / colors): plot
- Left/right arrows: move through selected color groups

## A Few Nice Touches

- The homepage gallery now has page dots and arrow controls for easier browsing
- Gallery cards are square for a cleaner grid
- The favicon/title image is now circular with real transparency
- The status area in the visualizer has been restyled to fit the rest of the app better

## Why It’s Organized This Way

The visualizer started as a single script and has been split into smaller modules so the rendering logic, event handling, computation, and state management are easier to reason about independently.

That makes it easier to keep experimenting with the interface without turning the math code into a mess.

## Deployment

The site is static and works well with GitHub Pages.

If a Pages deployment fails even though the build succeeds, it may be a GitHub-side deployment issue rather than a problem in the site itself. In that case, re-running the deployment is often enough.

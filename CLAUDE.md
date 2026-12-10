# CLAUDE.md

## What this is

Static site (GitHub Pages serves the repository root, `CNAME` → www.gaussianperiods.com) for visualizing Gaussian periods in the complex plane. Plain HTML, CSS and ES modules with no bundler; the prose pages are Quarto documents whose rendered HTML is committed. `README.md` introduces the project, `CONTRIBUTING.md` has the file layout and conventions: read both before changing anything.

## Commands

```sh
python3 -m http.server 8000   # serve; ES modules and the worker need http, not file://
npm ci                        # once: ESLint and Prettier
npm test                      # node --test, files in test/
npm run lint
npm run format:check          # npm run format fixes
npm run pages                 # empty site_libs/ and quarto render (Quarto 1.11.9)
```

CI (`.github/workflows/test.yml`) runs lint, format:check, test, and a Quarto render.

## Layout

- **Gallery** (home): `index.html` + `home.js` + `home.css`; modules in `modules/home/`. Its live tile is an embedded plot with its animation on, shown one example after another by `modules/home/live-plot.js`.
- **Visualizer**: `visualizer.html` + `visualizer.js` + `styles.css`; UI modules in `modules/`. Defaults are in `modules/config.js`. The controls panel (`.controls`) is a column of `.panel-section` grids sharing one label column; its colors are custom properties on `.controls`, set again for the light theme. Its width is `--controls-width` on `.app`, set by the divider beside it (`modules/panel-resizer.js`, localStorage key `gaussian-periods-panel-width`) and clamped in `styles.css` to the limits in `PANEL_WIDTH`. `#status` holds messages about the inputs, `#plotSummary` the plot's summary (rows from `modules/plot-info.js`).
- **Embedded plots**: `modules/embed/embed.js` (`createEmbed`) is the visualizer cut down to its plot: a worker (`createWorkerManager`), a state (`createState`) and a points layer of its own per plot, drawn by `canvas-renderer.js`'s `drawPlot`, laid out as the gallery's tiles (`viewport.plotRadius`, `viewport.bigPointSize`). `animate` draws it point by point when it comes on screen; otherwise it is shown whole until Play is pressed (`modules/embed/player.js`; the Play / Pause and Stop buttons are on unless `controls` is off). `embed.js` at the root makes a plot of every `.gp-embed[data-n]` on a page as it nears the screen (attributes in `modules/embed/options.js`); `embed.css` styles them and sets their canvas colors, which `test/embed-options.test.js` keeps equal to the visualizer's.
- **Examples**: `examples.js` lists every example plot (home tiles, live tile, preset gallery); `large: true` marks a large home tile. Images are in `images/thumbs/`, drawn by `npm run thumbnails`, which also draws the math pages' listing images.
- **Painting points**: `modules/pixel-painter.js` writes points straight into an image's pixels and `modules/points-layer.js` keeps that image between frames, painting only the points added since the last one (anything else repaints from nothing). The plots of more than `BIG_PLOT_POINTS` points (the visualizer's and the embedded ones), the previews in the visualizer's color strip (`modules/color-filter.js`) and `scripts/render-thumbnails.mjs` all paint this way; the last two are laid out by `tileLayout` (`modules/home/tile-plot.js`); smaller plots draw circles. The live tile draws every example. While the visualizer's animation plays, the view is locked (`viewLocked` in `modules/state.js`): no zoom or pan.
- **Computation**: `compute/` holds all the mathematics and imports nothing outside itself (`test/compute.test.js` enforces it); `compute/README.md` explains the method. `gaussian-periods.js` computes one period per orbit of multiplication by ω and returns `{ orbitOf, reals, imags, order }` (point k is `reals[orbitOf[k]] + i·imags[orbitOf[k]]`); `MAX_N` is there. `distinct-points.js` counts distinct points and numbers them (`pointOf`, one entry per orbit; the worker returns it), `number-theory.js` has gcd, inverses and factorization, `worker.js` runs them off the main thread. A whole redraw paints one point per orbit (`modules/draw-order.js`).
- **Shared by the hand-written pages**: `site.css` (reset, base colors and type), then `navbar.css`, then the page's own stylesheet (the home page loads `embed.css` before its own).
- **Navbar**: the same markup on every page (links, GitHub icon, theme switch), styled only in `navbar.css`. The Gallery link is a split button: its arrow (`.nav-menu-toggle`) shows only where a script marks `.nav-split` with `has-menu` (the visualizer: `modules/preset-gallery.js` opens the examples panel under it). A new button goes into `index.html`, `visualizer.html` and `_pages/navbar.html`; `test/pages.test.js` compares them. Links are written relative to the site's root; a Quarto page names its own link in `nav-current` (below).
- **Theme**: `theme.js` (classic script in `<head>`; localStorage key `gaussian-periods-theme`, default dark, sets `data-theme` on `<html>`, fires `themechange`). The switch is drawn by `navbar.css` from `data-theme`.
- **Quarto pages**: `_quarto.yml` (website project, `output-dir: .`, pages listed under `render`), `about.qmd` → `about.html`, `math/*.qmd` → `math/*.html`, `references.bib`.
  - `math/`: one short page per topic (a definition or theorem, stated in terms of roots of unity, with its source cited) and `index.qmd`, the listing behind the navbar's Math link. The listing names its pages in order under `listing.contents` and is drawn by `_pages/listing.ejs` as a grid of cards. A card's image is the page's `image` (front matter): the image in `images/thumbs/` of one of the page's own `periods` plots (`scripts/page-images.mjs` reads them; `test/pages.test.js` checks them). `math/_metadata.yml` sets `nav-current` for the folder.
  - `_pages/chrome.lua` (a Lua filter in `_quarto.yml`) puts `_pages/head.html` into each page's `<head>` and `_pages/navbar.html` at the top of its `<body>`, marks the link named by the page's `nav-current` metadata (the link's `href` as written in `navbar.html`) with `aria-current="page"`, and prefixes local `href`/`src` with `../` for a page in a subfolder. A page with no `nav-current` fails to render.
  - `_pages/page-nav.lua` (a filter run after `references.lua`) ends each page that a folder's `index.qmd` lists under `listing.contents` with links to the previous page, the listing and the next page, in the listing's order (`.page-nav`, below the references).
  - `_pages/sections.lua` (`require`d by `references.lua` and `page-nav.lua`) makes the page's `<section>`s before they append raw HTML, so that the References section and `.page-nav` follow the last section instead of landing inside it; it keeps Quarto's hidden top-level "vault" block out of the sections.
  - `_pages/periods.lua` (listed under `shortcodes` in `_quarto.yml`) is the `periods` shortcode: `{{< periods n=157339 w=21823 c=1 >}}` puts an embedded plot in a page, with optional `width`, `height` (pixels; default a square of 420), `animate`, `controls`, `caption`, `axes`, `grid` (true/false). It checks n, w and c at render time as `inputError` (`modules/validation.js`) does, with its own copy of `MAX_N` (`test/pages.test.js` compares them), writes the `.gp-embed` element and loads `embed.css` and `embed.js` in the page's `<head>`.
  - A figure of several plots is a `::: {#fig-name .plots}` block around `periods` shortcodes, its last paragraph the caption: Quarto numbers it, and `.plots` in `_pages/_page.scss` lays the plots out in a CSS grid (two columns, one on a narrow page; an odd last plot is centered) and moves each plot's own caption under it.
  - `_pages/references.lua` (a filter run after Quarto's own, `at: post-quarto`) formats the citations in place of Pandoc's pass (`citeproc: false`), writes the References section at the end of the page in place of Quarto's appendix (`appendix-style: none`; a page with its own `#refs` block, as `about.qmd`, keeps the list there) and adds an `arXiv:` link to each reference that has a DOI and an arXiv `url` in `references.bib`.
  - `_pages/`: `chrome.lua`, `page-nav.lua`, `periods.lua`, `references.lua`, `sections.lua`, `listing.ejs`, `navbar.html`, `head.html` (loads `theme.js` and `navbar.css`; sets Quarto's `quarto-color-scheme` flag from `theme.js`, where "alternate" is dark, and toggles Quarto's stylesheets on `themechange`), `theme-dark.scss` / `theme-light.scss` / `_page.scss` (site colors over the mathviz theme, content offset below the fixed navbar, the listing's `.page-grid`).
  - `_extensions/apurvanakade/mathviz`: used for its Quarto theme and fonts only (`css: false`, `plotly: false`). Its filter still loads `mathviz.min.js` on every page.
  - `site_libs/`, `about.html`, `math/*.html`, `listings.json`: Quarto's output, committed, never edited by hand. Stylesheet hashes differ between macOS and Linux, so CI only checks that the render succeeds.
  - Quarto puts `_pages/navbar.html` inside `<main>`; it is `position: fixed`, so this only matters to the skip link.
  - `.nojekyll`: Pages serves the files as they are.

## Math / input rules

For each k in [0, n), the period is Σ over r in ⟨ω⟩ ⊂ (Z/nZ)^× of e^{2πi·k·r/n}. Inputs: `n ≥ 2`, `ω ≥ 1` with gcd(n, ω) = 1, and `colors` must divide n (points colored by residue class of k mod colors). Validation is in `modules/validation.js`.

## TODO

- `math/`: the pages were generated with AI and are being verified one at a time. A page not yet verified, new pages included, starts with a `.callout-warning` saying so (right after its front matter); delete the callout once the page is checked.
- `math/`: the pages hold the definition or theorem and example plots; proofs are still to write. `math/formulas.qmd` collects the cases with a formula but no geometric description, and `math/open-questions.qmd` what no page explains, with the example plots concerned.
- Figures in the math pages: the references' figures of Gaussian periods are embedded, and examples that are in no reference (their n and ω written out in the caption) where a result had none. Not embedded: the references' drawings of the hypocycloids and of the boundaries of their sums, and a plot of the bound of `math/hypocycloids.qmd`'s "Any n" (an embedded plot can't draw a curve over its points). An embedded plot keeps its points in memory while its page is open (`math/open-questions.qmd` has 14).

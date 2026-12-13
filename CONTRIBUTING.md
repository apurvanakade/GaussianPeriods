# Contributing

The site is plain HTML, CSS and ES modules. GitHub Pages serves the repository root as it is, so nothing is built when the site is deployed. The gallery and the visualizer are hand-written; the prose pages (About, Math) are written in [Quarto](https://quarto.org) and their rendered HTML is committed (see [Prose pages](#prose-pages-quarto)).

## How to contribute

Direct pushes to `main` are not accepted. Instead:

1. Fork the repository.
2. Make your change on a branch in your fork.
3. Run the [checks](#checks).
4. Open a pull request into `main`.

We highly recommend writing code with an AI assistant that follows the project's specifications in [CLAUDE.md](CLAUDE.md).

## Layout

The [README](README.md#how-the-code-fits-together) has a diagram of how the parts connect.

| Path                                                                       | What is there                                             |
| -------------------------------------------------------------------------- | --------------------------------------------------------- |
| `examples.js`                                                              | The example plots                                         |
| `index.html`, `home.js`, `home.css`                                        | Home page: a mosaic of example plots, led by a live tile  |
| `visualizer.html`, `visualizer.js`, `styles.css`                           | The visualizer; `visualizer.js` only connects the modules |
| `embed.js`, `embed.css`, `modules/embed/`                                  | Embedded plots: the plot alone, in any page               |
| `embed.html`, `embed-page.js`                                              | One plot filling the window, for another site's iframe    |
| `play-controls.css`                                                        | The animation's buttons, on the visualizer and the embeds |
| `site.css`, `navbar.css`, `theme.js`                                       | Shared styling and the light/dark theme                   |
| `compute/`                                                                 | The mathematics ([compute/README.md](compute/README.md))  |
| `modules/`                                                                 | The pages' code; see each file's opening comment          |
| `about.qmd`, `math/*.qmd`, `_quarto.yml`, `_pages/`, `references.bib`      | Sources of the [prose pages](#prose-pages-quarto)         |
| `about.html`, `math/*.html`, `listings.json`, `site_libs/`, `_extensions/` | Rendered or installed by Quarto                           |
| `images/`                                                                  | Plot images (`thumbs/`), favicon and UI assets            |
| `scripts/render-thumbnails.mjs`                                            | Draws the home tiles' and the math listing's images       |
| `test/`                                                                    | Unit tests                                                |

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

- Importing a module must not touch the page: `visualizer.js`, `home.js` and `embed.js` find the elements and pass them in.
- Code that can run without a page (input checks, plot metadata, layout) gets its own module and unit tests.

### Navbar and styles

- Every page but `embed.html` (a plot for another site's iframe, with no navbar) has the same navbar markup; only `aria-current="page"` moves (and, on a page in a subfolder, each link starts with `../`).
- To change it, edit every hand-written page and `_pages/navbar.html`.
- The arrow beside Gallery (`.nav-menu-toggle`) is in every page's markup and hidden until a script marks its `.nav-split` with `has-menu`; only the visualizer does, to open its examples.
- The visualizer's controls panel is a column of `.panel-section` grids with one shared label column; its colors are custom properties on `.controls`, so a new control needs no light-theme rules.
- The panel's width is `--controls-width` on `.app`, set by the divider (`modules/panel-resizer.js`) and kept in localStorage. Its limits are in `PANEL_WIDTH` there and in the `clamp()` on `.controls`; `test/panel-resizer.test.js` checks that they agree.
- Stylesheets load in this order: `site.css`, `navbar.css`, the page's own. The home page loads `embed.css` before its own, for its live tile; `embed.html` loads `site.css` and `embed.css` only.
- The animation's Play / Pause and Stop buttons are the same on the visualizer and on an embedded plot: `modules/play-controls.js` makes them, `play-controls.css` styles them, and they sit over the plot's top left corner. The visualizer loads `play-controls.css` before `styles.css`; `embed.css` imports it.
- The visualizer's URL holds everything on screen, so any state can be linked to. A new piece of state gets a parameter in `modules/url-state.js` (left out at its default), is read from the state in `modules/history.js` and shown in `modules/plotting.js`'s `showUrlState`. Only n, ω, colors and the selected colors make a history entry; anything else rewrites the current one.
- `theme.js` stays a classic script in `<head>`, so the saved theme applies before the page renders.

### Colors

- Canvas colors are CSS custom properties in `styles.css`, read by `modules/canvas-theme.js`. An embedded plot reads the same properties from `embed.css`; keep the two files' values equal (`npm test` checks).
- Point colors come from `buildPalette` in `modules/color-utils.js`.
- The light PNG download uses the `--canvas-export-light-*` properties and darker point colors (`LIGHT_EXPORT_PALETTE_VALUE`).

### Presets

- The example plots are in `examples.js`, whose opening comment says how to add one.
- Defaults are in `modules/config.js`; the largest `n` (`MAX_N`) is in `compute/gaussian-periods.js`.
- Every example also appears in the home page's live tile.

## Embedded plots

An embedded plot is the visualizer's plot alone: no inputs, zoom or tooltip. `embed.js` turns every element like this one into a plot, when it comes near the screen:

```html
<div class="gp-embed" data-n="157339" data-w="21823" data-c="1"></div>
```

The page loads `embed.css` and `<script type="module" src="embed.js"></script>`. In a Quarto page, write the shortcode instead, which does all of it:

```
{{< periods n=157339 w=21823 c=1 >}}
{{< periods n=157339 w=21823 c=1 width=300 animate=true >}}
```

| Option            | What it does                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `n`, `w`, `c`     | N, ω and colors, as in the visualizer (`c` is 1 if left out)                                 |
| `width`, `height` | Size in pixels; one alone gives a square, neither a square of 420. Never wider than the text |
| `animate`         | `true`: drawn point by point when it comes on screen; otherwise whole until Play is pressed  |
| `controls`        | The Play / Pause and Stop buttons: on unless `false`                                         |
| `caption`         | N, ω and colors, linked to the visualizer: on unless `false`                                 |
| `axes`, `grid`    | The axes and grid lines: off unless `true`                                                   |

- On an element the options are `data-` attributes (`data-animate="true"`); `modules/embed/options.js` reads them. The size is the element's own, set with CSS (`--gp-embed-width`, `--gp-embed-ratio`).
- The shortcode fails the render if `n`, `w` and `c` can't be plotted: it checks what the visualizer checks (`n` from 2 to `MAX_N`, `w` at least 1 and a safe integer, `n` and `w` coprime, `c` a divisor of `n` less than `n`).
- With reduced motion an animated plot is shown whole; its Play button still works.
- The home page's live tile is an embedded plot; `modules/home/live-plot.js` shows one example after another in it.

On another site, put `embed.html` in an iframe instead, with the options in its query under the names in the table above:

```html
<iframe
  src="https://www.gaussianperiods.com/embed.html?n=157339&w=21823&c=1&animate=true"
  width="420"
  height="420"
></iframe>
```

The plot fills the frame, and its caption's link opens the visualizer in a new tab. A page on another site can't load `embed.js` itself: a browser won't start `compute/worker.js` from another origin's page.

## Prose pages (Quarto)

The pages that are mostly text and mathematics are Quarto documents: `about.qmd` becomes `about.html` beside it, and each `math/<name>.qmd` becomes `math/<name>.html`. `_quarto.yml` lists them under `render`.

You need Quarto 1.11.9, the version CI uses. After editing a `.qmd` file, `references.bib`, `_quarto.yml` or anything in `_pages/`, run:

```sh
npm run pages
```

It empties `site_libs/` and runs `quarto render`. Commit the changed sources together with what the render wrote: the `.html` pages, `listings.json` and `site_libs/`. Quarto names its stylesheets by a hash that differs between platforms, so a render on another machine may rename two files in `site_libs/bootstrap/`; commit that too.

CI checks that the pages render, and `npm test` checks that every `site_libs/` file a committed page loads is committed.

- `_pages/` holds what the Quarto pages share: `navbar.html` (the site's navbar), `head.html` (names the text's author and its license, CC BY 4.0, loads `theme.js` and `navbar.css`, and keeps Quarto's light and dark stylesheets in step with `theme.js`), `chrome.lua` (the filter that puts those two into every page), `page-nav.lua` (the filter that ends each page of a listing with links to the previous page, the listing and the next page), `references.lua` (the filter that formats citations and adds the arXiv links), `sections.lua` (used by those two filters, so that what they add at the end of a page follows its last section instead of landing inside it), `periods.lua` (the `periods` shortcode, for [embedded plots](#embedded-plots)), `listing.ejs` (how a listing page draws its pages: a grid of cards), and `theme-dark.scss` / `theme-light.scss` with `_page.scss` (the site's colors and the page layout).
- `navbar.html` and `head.html` are written as for a page at the site's root. `chrome.lua` puts `../` before their local addresses for a page in a subfolder, and marks as current the navbar link the page names in its `nav-current` metadata: the link's `href` as written in `navbar.html`, e.g. `nav-current: about.html`. `math/_metadata.yml` sets it for every page in `math/`.
- The look comes from the [mathviz](https://github.com/apurvanakade/mathviz) Quarto theme, installed in `_extensions/`. Update it with `quarto update extension apurvanakade/mathviz`, then `npm run pages`.
- `.nojekyll` tells GitHub Pages to serve the files as they are. Without it Pages runs Jekyll, which would read a `.qmd` file's front matter and try to process the page.
- Never edit a rendered `.html` page, `site_libs/` or `_extensions/` by hand.
- A new math page: add `math/<name>.qmd` with a `title`, a one-line `description` and an `image` (the listing shows it on the page's card: `../images/thumbs/gaussian-period-n<n>-w<w>-c<c>.png` for one of the page's own `periods` plots, with `c` 1 if the plot has no colors; `npm run thumbnails` draws it), add it to `listing.contents` in `math/index.qmd` (the listing shows the pages in that order, and each page's Previous and Next links follow it) and to `QUARTO_PAGES` in `test/pages.test.js`. State results in terms of roots of unity, and cite the source from `references.bib`. Until it has been checked, start the page, right after its front matter, with the same `.callout-warning` as the other pages that are not yet verified.
- Any other new page: add `<name>.qmd` with a `nav-current`, list it under `render` in `_quarto.yml` and in `QUARTO_PAGES` in `test/pages.test.js`.
- `references.bib` is the bibliography. The About page lists every entry in it. Give an entry with a DOI its arXiv page as `url` (`https://arxiv.org/abs/<id>`): `_pages/references.lua` then adds an `arXiv:` link beside the DOI, since a journal's page is often not open access.
- A page shows an example plot with the `periods` shortcode, or links it as `../visualizer.html?n=<n>&w=<ω>&c=<colors>`.
- Several plots make a figure: a `::: {#fig-<name> .plots}` block around the shortcodes, each on a line of its own, with the caption as the block's last paragraph. The plots share the text column in a CSS grid of two columns (one on a narrow page; an odd last plot is centered), and each plot's N, ω and colors are written under it (`_pages/_page.scss`). In the caption, name the plots by their order (first, then, last), not by where they sit, say what each shows and cite the figure it is taken from (`[@Key, Fig. 3]`); a plot that is in no reference gets its n and ω written out.

  ```markdown
  ::: {#fig-ellipses .plots}

  {{< periods n=685 w=273 c=5 >}}

  {{< periods n=4573 w=1613 c=17 >}}

  Colored by $k$ modulo $p$ [@Lutz2019GraphicalModuli, Fig. 7].

  :::
  ```

## Git blame

The commit that first formatted the repository with Prettier is listed in `.git-blame-ignore-revs`. GitHub's blame view skips it. To skip it locally too:

```sh
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

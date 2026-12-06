# Contributing

The site is plain HTML, CSS and ES modules with no build step. GitHub Pages serves the repository root as it is.

## Run it locally

Serve the folder with any static server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/> (landing page) or <http://localhost:8000/visualizer.html>.

Opening the HTML files straight from disk (`file://`) does not work: browsers refuse to load ES modules and module workers from `file://` URLs.

## Checks

You need Node 24. Install the development tools once:

```sh
npm ci
```

| Command                | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `npm test`             | Unit tests (`node --test`, files in `test/`)      |
| `npm run lint`         | ESLint, including `no-unused-vars`                |
| `npm run format:check` | Checks that every file is formatted with Prettier |
| `npm run format`       | Formats every file with Prettier                  |

CI runs `lint`, `format:check` and `test` on every push and pull request. Run them before you open a pull request.

`npm test` needs no installed packages, so it works without `npm ci`.

## Conventions

- Code that can run without a page (the computation, the math helpers, input checks, plot metadata) lives in its own module under `modules/` and has unit tests.
- No module touches the page when it is imported. `visualizer.js`, `landing.js` and `topic-page.js` find the page's elements and hand them to the modules.
- Limits, defaults and the gallery presets live in `modules/config.js`. The landing page's gallery is built from those presets.
- Canvas colors are CSS custom properties in `styles.css`, read by `modules/canvas-theme.js`.

## Git blame

The commit that first formatted the repository with Prettier is listed in `.git-blame-ignore-revs`. GitHub's blame view skips it. To skip it locally too:

```sh
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

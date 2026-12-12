# Gaussian Periods Visualizer

Plot Gaussian periods in the complex plane, at **[www.gaussianperiods.com](http://www.gaussianperiods.com/)**.

<p>
  <a href="http://www.gaussianperiods.com/visualizer.html?n=91205&w=39626&c=145"><img src="images/thumbs/gaussian-period-n91205-w39626-c145.png" width="32%" alt="Plot for n = 91205, ω = 39626: interlocking ellipses"></a>
  <a href="http://www.gaussianperiods.com/visualizer.html?n=52059&w=766&c=7"><img src="images/thumbs/gaussian-period-n52059-w766-c7.png" width="32%" alt="Plot for n = 52059, ω = 766: a three-pointed shape"></a>
  <a href="http://www.gaussianperiods.com/visualizer.html?n=255255&w=254&c=1001"><img src="images/thumbs/gaussian-period-n255255-w254-c1001.png" width="32%" alt="Plot for n = 255255, ω = 254: a ringed disc with rays"></a>
</p>

## The math

Pick integers `n` and `ω` with no common factor. For each `k` from `0` to `n - 1`, plot

$$\eta(k) = \sum_{r \in \langle \omega \rangle} e^{2\pi i k r / n}$$

where the sum runs over the powers of `ω` mod `n`. The point is colored by `k` mod `colors`.

## Using the visualizer

Enter `n`, `ω` and `colors`, then press **Plot**.

| Input    | Allowed values              |
| -------- | --------------------------- |
| `n`      | 2 to 20,000,000             |
| `ω`      | at least 1, coprime to `n`  |
| `colors` | a divisor of `n`, below `n` |

| To                  | Do this                                  |
| ------------------- | ---------------------------------------- |
| Plot                | Enter in `n`, `ω` or `colors`            |
| Load an example     | the arrow beside Gallery in the navbar   |
| Resize the panel    | drag its left edge; double-click resets  |
| Pan                 | drag                                     |
| Zoom                | scroll or pinch                          |
| Zoom into a box     | the toolbar's box-zoom button, then drag |
| Zoom out            | right-click                              |
| Reset the view      | double-click                             |
| Inspect a point     | hover                                    |
| Step through colors | left and right arrows                    |

You can also:

- follow the point of one `k`
- animate the plot in order of `k`: 8 seconds, or 0.5 to 64 with the speed buttons beside Play; play, pause, stop or scrub (zoom and pan are off while it plays)
- show only some colors
- see the factorizations of `n`, `ω`, `ω - 1` and `colors`, the order and inverse of `ω`, and the number of distinct points
- download the plot (PNG, optionally on white) or the data (CSV)
- share what is on screen by copying its URL: it holds the plot, the selected colors, the points shown, the animation's speed, the tracked `k`, the axes and grid lines, and the zoom and pan; a URL with `play=1` starts the animation (a plot opened from the gallery does)

## Run it locally

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. Opening the HTML files from disk does not work.

## How the code fits together

```mermaid
flowchart TD
  subgraph pages["Pages"]
    home["Home page<br>index.html, home.js"]
    vis["Visualizer<br>visualizer.html, visualizer.js"]
    prose["Math pages<br>Quarto, periods shortcode"]
  end

  subgraph ui["modules/"]
    tiles["home/<br>mosaic and live tile"]
    embed["embed/<br>the plot alone,<br>still or animated"]
    controls["Controls<br>zoom, colors, animation,<br>k tracking, keyboard"]
    plotting["plotting.js<br>input to plot"]
    draw["canvas-renderer.js<br>drawing"]
    paint["points-layer.js, pixel-painter.js<br>painting points as pixels"]
    state["state.js<br>current plot"]
    wm["worker-manager.js"]
  end

  subgraph compute["compute/ (web worker)"]
    worker["worker.js"]
    math["Periods, distinct points,<br>number theory"]
  end

  home --> tiles
  vis --> plotting
  vis --> controls
  vis --> draw
  draw --> paint
  tiles --> embed
  prose --> embed
  embed --> draw
  controls --> state
  plotting --> state
  draw -. reads .-> state
  plotting --> wm
  embed --> wm
  wm <-->|messages| worker
  worker --> math
```

## License

- Code: [MIT License](LICENSE), © 2026 Joshua Dayal and Apurva Nakade.
- Text of the site's prose pages (`about.qmd`, `math/*.qmd` and the HTML rendered from them): © 2026 Apurva Nakade, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## More

- [How the periods are computed](compute/README.md)
- [Contributing](CONTRIBUTING.md): files, tests, conventions

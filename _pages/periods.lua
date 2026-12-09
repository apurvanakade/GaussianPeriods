-- The `periods` shortcode: a plot of Gaussian periods in a page.
--
--   {{< periods n=157339 w=21823 c=1 >}}
--   {{< periods n=157339 w=21823 c=1 width=300 animate=true >}}
--
-- n, w, c: N, ω and colors, as in the visualizer. c is 1 if left out.
-- width, height: the plot's size in pixels. One alone gives a square; neither,
--   a square of 420. The plot is never wider than the text column: it narrows
--   with it and keeps its shape.
-- animate=true: draw the plot point by point, in order of k, when it comes on
--   screen. Without it the plot is shown whole, until Play is pressed.
-- controls=false: no Play / Pause and Stop buttons.
-- caption=false: no caption (N, ω and colors, linked to the visualizer).
-- axes=true, grid=true: the axes and the grid lines.
--   modules/embed/options.js reads these.
--
-- It writes the element that embed.js (at the site's root) turns into a plot,
-- and loads embed.js and embed.css in the page's <head>. Until the script
-- runs, the element holds a link to the plot in the visualizer.

-- The way from the page being rendered to the site's root: "" or "../".
local function to_root()
  local offset = quarto.project.offset
  if offset == nil or offset == '' or offset == '.' then
    return ''
  end
  return offset .. '/'
end

-- The largest n: MAX_N in compute/gaussian-periods.js (test/pages.test.js
-- checks that the two agree).
local MAX_N = 20000000

-- The largest ω handled exactly: JavaScript's Number.MAX_SAFE_INTEGER.
local MAX_SAFE_INTEGER = 9007199254740991

-- A whole number from `least` to `most` from the shortcode's `name`, or
-- `default` if the shortcode leaves it out.
local function whole(kwargs, name, least, most, default)
  local text = pandoc.utils.stringify(kwargs[name])
  if text == '' then
    assert(default ~= nil, 'periods shortcode: ' .. name .. ' is missing')
    return default
  end
  local value = text:match('^%d+$') and math.tointeger(tonumber(text))
  assert(
    value and value >= least and value <= most,
    'periods shortcode: ' .. name .. ' must be a whole number from ' .. least .. ' to ' .. most
      .. ', not "' .. text .. '"'
  )
  return value
end

local function gcd(a, b)
  while b ~= 0 do
    a, b = b, a % b
  end
  return a
end

local FLAGS = { 'animate', 'controls', 'caption', 'axes', 'grid' }

-- The stylesheet and the script are added once per page.
local loaded = false

return {
  ['periods'] = function(_, kwargs)
    if not quarto.doc.is_format('html') then
      return pandoc.Null()
    end

    local n = whole(kwargs, 'n', 2, MAX_N)
    local w = whole(kwargs, 'w', 1, MAX_SAFE_INTEGER)
    local c = whole(kwargs, 'c', 1, n, 1)
    local where = 'periods shortcode (n=' .. n .. ', w=' .. w .. ', c=' .. c .. '): '
    assert(gcd(n, w) == 1, where .. 'n and w must be coprime')
    assert(n % c == 0 and c < n, where .. 'c must divide n and be less than n')

    local width = whole(kwargs, 'width', 1, MAX_SAFE_INTEGER, 0)
    local height = whole(kwargs, 'height', 1, MAX_SAFE_INTEGER, 0)
    if width == 0 and height == 0 then
      width, height = 420, 420
    elseif width == 0 then
      width = height
    elseif height == 0 then
      height = width
    end

    local attributes = { 'data-n="' .. n .. '"', 'data-w="' .. w .. '"', 'data-c="' .. c .. '"' }
    for _, name in ipairs(FLAGS) do
      local value = pandoc.utils.stringify(kwargs[name])
      if value ~= '' then
        assert(
          value == 'true' or value == 'false',
          where .. name .. ' must be true or false, not "' .. value .. '"'
        )
        table.insert(attributes, 'data-' .. name .. '="' .. value .. '"')
      end
    end

    local root = to_root()
    if not loaded then
      loaded = true
      quarto.doc.include_text(
        'in-header',
        '<link rel="stylesheet" href="' .. root .. 'embed.css" />\n'
          .. '<script type="module" src="' .. root .. 'embed.js"></script>'
      )
    end

    local label = 'N = ' .. n .. ', ω = ' .. w .. ', colors = ' .. c
    local link = root .. 'visualizer.html?n=' .. n .. '&amp;w=' .. w .. '&amp;c=' .. c
    return pandoc.RawBlock(
      'html',
      '<div class="gp-embed" '
        .. table.concat(attributes, ' ')
        .. ' style="--gp-embed-width: ' .. width .. 'px; --gp-embed-ratio: ' .. width .. ' / ' .. height .. '">'
        .. '<a href="' .. link .. '">Plot of the Gaussian periods for ' .. label .. '</a>'
        .. '</div>'
    )
  end
}

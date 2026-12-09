-- Puts what every page of the site shares into a Quarto page: the lines of
-- _pages/head.html into its <head>, and the navbar (_pages/navbar.html) at the
-- top of its <body>.
--
-- Both files are written as for a page at the root of the site. For a page in
-- a subfolder (math/), every local `href` and `src` gets the way back to the
-- root in front ("../"), so the site works from any address.
--
-- A page names its navbar link in its metadata: `nav-current`, the link's
-- `href` as it is written in _pages/navbar.html. That link gets
-- aria-current="page". A folder's _metadata.yml can set it for all its pages.

local function read(name)
  local path = pandoc.path.join({ quarto.project.directory, '_pages', name })
  local file = assert(io.open(path, 'r'), 'cannot read ' .. path)
  local text = file:read('a')
  file:close()
  return text
end

-- `nav` with aria-current="page" on the link to `href`.
local function mark_current(nav, href)
  local link = '<a href="' .. href .. '" class="nav-link"'
  local from, to = nav:find(link, 1, true)
  assert(from, 'nav-current: _pages/navbar.html has no nav-link to "' .. href .. '"')
  return nav:sub(1, to) .. ' aria-current="page"' .. nav:sub(to + 1)
end

-- `html` with its local addresses made relative to the page being rendered.
local function from_page(html)
  local offset = quarto.project.offset
  if offset == nil or offset == '' or offset == '.' then
    return html
  end
  local function localize(attribute, url)
    if url:match('^%a[%w+.-]*:') or url:match('^[/#]') then
      return attribute .. url
    end
    return attribute .. offset .. '/' .. url
  end
  html = html:gsub('( href=")([^"]*)', localize)
  html = html:gsub('( src=")([^"]*)', localize)
  return html
end

function Meta(meta)
  if not quarto.doc.is_format('html') then
    return nil
  end
  local current = meta['nav-current']
  assert(current, 'the page sets no nav-current (see _pages/chrome.lua)')
  local nav = mark_current(read('navbar.html'), pandoc.utils.stringify(current))
  quarto.doc.include_text('in-header', from_page(read('head.html')))
  quarto.doc.include_text('before-body', from_page(nav))
  return nil
end

-- Puts links to the previous page, the listing and the next page at the bottom
-- of every page that a listing page names, below its references.
--
-- A folder's index.qmd lists its pages in order under `listing.contents`
-- (math/index.qmd). A page of that list gets, after its content:
--
--   <nav class="page-nav">  ← Previous title | listing's title | Next title →
--
-- The first page has no previous link and the last no next one. A page that is
-- in no list (the listing itself, about.qmd) gets nothing. Styled in
-- _pages/_page.scss.

local close_sections = require('sections')

local function read(path)
  local file = io.open(path, 'r')
  if not file then
    return nil
  end
  local text = file:read('a')
  file:close()
  return text
end

-- The `title` in a .qmd file's front matter.
local function title_of(path)
  local text = assert(read(path), 'page-nav: cannot read ' .. path)
  local title = text:match('\ntitle:%s*([^\n]+)') or text:match('^%-%-%-\ntitle:%s*([^\n]+)')
  assert(title, 'page-nav: ' .. path .. ' has no title')
  return (title:gsub('^["\'](.*)["\']$', '%1'))
end

-- The .qmd files under `contents:` in a listing page's front matter, in order.
local function listed(index_text)
  local pages = {}
  local inside = false
  for line in index_text:gmatch('[^\n]+') do
    if line:match('^%s*contents:%s*$') then
      inside = true
    elseif inside then
      local page = line:match('^%s*%-%s*(%S+%.qmd)%s*$')
      if not page then
        break
      end
      table.insert(pages, page)
    end
  end
  return pages
end

local function escape(text)
  return (text:gsub('&', '&amp;'):gsub('<', '&lt;'):gsub('>', '&gt;'):gsub('"', '&quot;'))
end

local function link(class, rel, label, folder, page)
  if not page then
    return '<span class="' .. class .. '"></span>'
  end
  local title = title_of(pandoc.path.join({ folder, page }))
  return '<a class="' .. class .. '" href="' .. page:gsub('%.qmd$', '.html') .. '"'
    .. (rel and ' rel="' .. rel .. '"' or '') .. '>'
    .. '<span class="page-nav-label">' .. label .. '</span>'
    .. '<span class="page-nav-title">' .. escape(title) .. '</span></a>'
end

function Pandoc(doc)
  if not quarto.doc.is_format('html') then
    return nil
  end
  local folder = pandoc.path.directory(quarto.doc.input_file)
  local name = pandoc.path.filename(quarto.doc.input_file)
  local index_text = read(pandoc.path.join({ folder, 'index.qmd' }))
  if not index_text then
    return nil
  end
  local pages = listed(index_text)
  for i, page in ipairs(pages) do
    if page == name then
      -- The end of the page: this filter runs after _pages/references.lua,
      -- which ends the page with the references. (Anything included
      -- "after-body" lands below the site's footer.) After the page's last
      -- section, not inside it (_pages/sections.lua).
      doc = close_sections(doc)
      doc.blocks:insert(pandoc.RawBlock(
        'html',
        '<nav class="page-nav" aria-label="Pages of this section">'
          .. link('page-nav-prev', 'prev', 'Previous', folder, pages[i - 1])
          .. link('page-nav-up', nil, 'All pages', folder, 'index.qmd')
          .. link('page-nav-next', 'next', 'Next', folder, pages[i + 1])
          .. '</nav>'
      ))
      return doc
    end
  end
  return nil
end

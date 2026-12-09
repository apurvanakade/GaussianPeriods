-- Formats the citations and the list of references (so `citeproc: false` in
-- _quarto.yml: Pandoc's own pass is not needed), then adds a link to the arXiv
-- copy to each reference that has one besides a DOI. The citation style links
-- the DOI alone, and a journal's page is often not open access.
--
-- The arXiv copy is the entry's `url` in references.bib.
--
-- It also writes the "References" section around the list, at the end of the
-- page, with the markup of Quarto's appendix (which is off: `appendix-style:
-- none` in _quarto.yml), so that a filter after this one can add to the page
-- below the references (_pages/page-nav.lua). It follows the page's sections,
-- not inside the last one (_pages/sections.lua). A page that places the list
-- itself, in a `#refs` block (about.qmd), keeps it there as it is.

local close_sections = require('sections')

local SECTION_OPEN = '<div id="quarto-appendix" class="default">'
  .. '<section class="quarto-appendix-contents" role="doc-bibliography" id="quarto-bibliography">'
  .. '<h2 class="anchored quarto-appendix-heading">References</h2>'
local SECTION_CLOSE = '</section></div>'

function Pandoc(doc)
  if not quarto.doc.is_format('html') then
    return nil
  end

  local arxiv = {}
  for _, ref in ipairs(pandoc.utils.references(doc)) do
    local url = ref.url and pandoc.utils.stringify(ref.url)
    local id = url and url:match('^https://arxiv%.org/abs/(.+)$')
    if ref.doi and id then
      arxiv[ref.id] = { url = url, id = id }
    end
  end

  local placed = false -- the page has its own #refs block
  doc:walk({
    Div = function(div)
      placed = placed or div.identifier == 'refs'
    end,
  })

  doc = pandoc.utils.citeproc(doc)
  doc = doc:walk({
    Div = function(div)
      local key = div.identifier:match('^ref%-(.+)$')
      local copy = key and arxiv[key]
      local last = div.content[#div.content]
      if not copy or not div.classes:includes('csl-entry') or not last or not last.content then
        return nil
      end
      last.content:extend({
        pandoc.Space(),
        pandoc.Link('arXiv:' .. copy.id, copy.url),
        pandoc.Str('.'),
      })
      return div
    end,
  })

  -- citeproc put the list last. Nothing cited: an empty list, and no section.
  local list = doc.blocks[#doc.blocks]
  if not placed and list and list.t == 'Div' and list.identifier == 'refs' then
    doc.blocks:remove()
    if #list.content > 0 then
      doc = close_sections(doc)
      doc.blocks:extend({
        pandoc.RawBlock('html', SECTION_OPEN),
        list,
        pandoc.RawBlock('html', SECTION_CLOSE),
      })
    end
  end
  return doc
end

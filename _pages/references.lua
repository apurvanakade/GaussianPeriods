-- Formats the citations and the list of references (so `citeproc: false` in
-- _quarto.yml: Pandoc's own pass is not needed), then adds a link to the arXiv
-- copy to each reference that has one besides a DOI. The citation style links
-- the DOI alone, and a journal's page is often not open access.
--
-- The arXiv copy is the entry's `url` in references.bib.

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

  doc = pandoc.utils.citeproc(doc)
  return doc:walk({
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
end

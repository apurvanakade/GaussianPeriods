-- Shared by references.lua and page-nav.lua, which add raw HTML after the
-- page's content. Pandoc makes the page's <section>s only when it writes the
-- HTML, and raw HTML after the last heading would land inside that heading's
-- section. close_sections(doc) makes the sections first, so that what is added
-- after them stays outside; sections already made are left as they are.
--
-- Quarto keeps a hidden block of its own at the top level of the page (its
-- "vault"), which it removes before writing; it is kept out of the sections.

local function is_vault(block)
  local vault = _quarto and _quarto.ast and _quarto.ast.vault
  return vault ~= nil and block.t == 'Div' and block.identifier == vault._uuid
end

return function(doc)
  local body = pandoc.Blocks({})
  local kept = pandoc.Blocks({})
  for _, block in ipairs(doc.blocks) do
    if is_vault(block) then
      kept:insert(block)
    else
      body:insert(block)
    end
  end
  doc.blocks = pandoc.structure.make_sections(body)
  doc.blocks:extend(kept)
  return doc
end

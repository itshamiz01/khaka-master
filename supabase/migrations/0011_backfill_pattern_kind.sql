-- 0011 — mark the khaka patterns that were recorded as photographs
--
-- Every non-cover image in the catalogue today is a khaka pattern (they live
-- under catalogue/patterns/ and carry a label + reference). The `kind` column is
-- the only thing that was wrong, so this is a data fix, not a new structure.
--
-- Guarded: only rows that are not the cover AND sit in a patterns/ folder are
-- touched, so a future genuine second photograph is never mislabelled.

update public.design_media
   set kind = 'pattern'
 where is_cover = false
   and kind = 'photo'
   and storage_path like '%/patterns/%';

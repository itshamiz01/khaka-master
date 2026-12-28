-- 0006_pattern_metadata.sql
-- Individual patterns used inside a design.
--
-- A design is not one photo. A bridal blouse back is a neckline motif, two sleeve
-- vines, a border repeat and a buti scatter; customers need to see the parts, not
-- just the finished garment. The parts are already design_media rows — they only
-- lacked names, references and a description.
--
-- Convention: is_cover = true is the hero image; is_cover = false is a pattern,
-- ordered by `sort`. One cover per design is enforced by uq_design_cover (0001).

alter table public.design_media
  add column if not exists label     text,   -- "Neckline scallop", "Peacock motif"
  add column if not exists reference text,   -- "KM-KHK-1013-P01"
  add column if not exists note      text;   -- one line of context for the customer

create index if not exists design_media_patterns_idx
  on public.design_media (design_id, sort)
  where not is_cover;

-- Guard against a hidden pattern silently losing its place in the gallery.
alter table public.design_media drop constraint if exists design_media_sort_check;
alter table public.design_media add constraint design_media_sort_check check (sort >= 0);

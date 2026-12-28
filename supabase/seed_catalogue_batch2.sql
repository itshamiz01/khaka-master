-- Batch 2 of the catalogue: khaka tracing sheets + finished zari/zardozi work.
-- Idempotent — safe to re-run. Mirrors what demo.ts serves in the offline preview.

-- A khaka is its own work type: the drawing, sold as a digital file.
insert into public.categories (kind, slug, name_en, sort)
values ('work', 'khaka', 'Khaka Design', 5)
on conflict (kind, slug) do nothing;

insert into public.designs
  (artisan_id, code, title, slug, description, garment_type, motif_style, placement, work_type,
   size_inches, width_in, height_in, lead_time_days, price_min_paise, price_max_paise,
   is_premium, is_trending, is_published, published_at,
   service_scope, pricing_mode, fixed_price_paise, complexity, file_formats)
select a.id, v.code, v.title, v.slug, v.description, v.garment_type, v.motif_style, v.placement, v.work_type,
       v.size_inches, v.width_in, v.height_in, v.lead_time_days, v.price_min_paise, v.price_max_paise,
       v.is_premium, v.is_trending, true, now(),
       v.service_scope::public.service_scope, v.pricing_mode::public.pricing_mode,
       v.fixed_price_paise, v.complexity::public.complexity_level, v.file_formats::text[]
from public.artisans a
cross join (values
  ('KM-KHK-1013', 'Bridal Blouse Back Khaka', 'bridal-blouse-back-khaka',
   'Hand-drawn blouse back khaka with climbing rose vines and a scalloped hem border. Supplied as a print-ready PDF plus a JPG for phone reference, drawn to your neckline depth.',
   'blouse', 'floral', 'back', 'khaka',
   14.0, 12.0, 13.0, 3, 59900, 59900, true, true, 'digital', 'fixed', 59900, 'intricate', '{pdf,jpg}'),
  ('KM-KHK-1014', 'Saree Pallu Peacock Khaka', 'saree-pallu-peacock-khaka',
   'Full pallu composition: central peacock, jaal lattice, paisley corners and a double-line border. Drawn at 30 inches and supplied with repeat marks so it tiles to any pallu width.',
   'saree', 'peacock', 'pallu', 'khaka',
   30.0, 26.0, 30.0, 4, 89900, 89900, true, false, 'digital', 'fixed', 89900, 'intricate', '{pdf,jpg}'),
  ('KM-KHK-1015', 'Sleeve Buti Khaka Sheet', 'sleeve-buti-khaka-sheet',
   'A repeat sheet of small floral butis with diamond dots, laid out in an even grid. The cheapest way to get handwork onto sleeves, cuffs and small panels.',
   'blouse', 'floral', 'sleeve', 'khaka',
   10.0, 6.0, 9.0, 2, 39900, 39900, false, true, 'digital', 'fixed', 39900, 'simple', '{pdf,png}'),
  ('KM-ZAR-1016', 'Emerald Zari Blouse Back', 'emerald-zari-blouse-back',
   'Dense gold zari floral vines on emerald silk, with kundan stones, sequins and a scalloped neckline border. Worked on your blouse; quoted once we see the fabric and size.',
   'blouse', 'floral', 'back', 'zari',
   14.0, 12.0, 13.0, 12, 280000, 420000, true, true, 'physical', 'quote', null, 'intricate', '{}'),
  ('KM-ZRD-1017', 'Zardozi Sherwani Yoke', 'zardozi-sherwani-yoke',
   'Antique gold dabka and zari jaal on ivory raw silk, raised metal work with bead highlights and a buti placket border. Traditional density, built to sit under a jacket.',
   'sherwani', 'mughal', 'yoke', 'mixed',
   20.0, 18.0, 12.0, 18, 450000, 720000, true, false, 'physical', 'quote', null, 'bridal', '{}'),
  ('KM-SAR-1018', 'Wine Zari Jaal Saree Border', 'wine-zari-jaal-saree-border',
   'Fine gold jaal lattice with floral repeats along a wine silk border, finished with double-line piping. Worked to the length you need, priced per metre after a fabric check.',
   'saree', 'geometric', 'border', 'zari',
   36.0, 4.0, 36.0, 14, 260000, 380000, false, false, 'physical', 'quote', null, 'intricate', '{}')
) as v(code, title, slug, description, garment_type, motif_style, placement, work_type,
       size_inches, width_in, height_in, lead_time_days, price_min_paise, price_max_paise,
       is_premium, is_trending, service_scope, pricing_mode, fixed_price_paise, complexity, file_formats)
where a.is_active
on conflict (code) do nothing;

-- Facet links (garment + placement + work + motif).
insert into public.design_categories (design_id, category_id)
select d.id, c.id
from public.designs d
join public.categories c
  on (c.kind = 'garment'   and c.slug = d.garment_type)
  or (c.kind = 'placement' and c.slug = d.placement)
  or (c.kind = 'work'      and c.slug = d.work_type)
  or (c.kind = 'motif'     and c.slug = d.motif_style)
where d.code in ('KM-KHK-1013','KM-KHK-1014','KM-KHK-1015','KM-ZAR-1016','KM-ZRD-1017','KM-SAR-1018')
on conflict do nothing;

-- Cover photography.
insert into public.design_media (design_id, kind, storage_path, width, height, dominant_color, alt_text, is_cover, sort)
select d.id, 'photo', v.path, 900, 1125, v.color, v.alt, true, 0
from public.designs d
join (values
  ('KM-KHK-1013', '/catalogue/khk-1013.jpg', '#EFE9DC', 'Bridal blouse back khaka drawn in blue ink on tracing paper with rose vines'),
  ('KM-KHK-1014', '/catalogue/khk-1014.jpg', '#EDE7DA', 'Saree pallu khaka tracing with peacock, jaal lattice and paisley corners'),
  ('KM-KHK-1015', '/catalogue/khk-1015.jpg', '#EFEAE0', 'Sleeve buti khaka sheet with a repeating grid of small floral motifs'),
  ('KM-ZAR-1016', '/catalogue/zar-1016.jpg', '#1C4A38', 'Emerald silk blouse back with dense gold zari florals, kundan and sequins'),
  ('KM-ZRD-1017', '/catalogue/zrd-1017.jpg', '#E6DCC9', 'Ivory sherwani yoke with antique gold dabka zardozi jaal and bead work'),
  ('KM-SAR-1018', '/catalogue/sar-1018.jpg', '#5E1A2C', 'Wine silk saree border with fine gold zari jaal lattice and floral repeats')
) as v(code, path, color, alt) on v.code = d.code
where not exists (
  select 1 from public.design_media m where m.design_id = d.id and m.is_cover
);

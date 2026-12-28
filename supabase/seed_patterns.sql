-- Individual pattern rows for the catalogue (design_media with is_cover = false).
-- Mirrors what the admin form writes. Idempotent: skips a row whose storage_path
-- already exists for that design. Source of truth for labels/references/notes.

insert into public.design_media (design_id, kind, storage_path, alt_text, width, height, is_cover, sort, label, reference, note)
select d.id, 'photo', v.storage_path, v.label || ' — ' || v.reference, 640, 640, false, v.sort, v.label, v.reference, v.note
from (values
  ('KM-KHK-1013', '/catalogue/patterns/khk-1013-p1.jpg', 'Rose and buds', 'KM-KHK-1013-P01', 'Rose with bud tips, drawn where the neckline meets the shoulder.', 1),
  ('KM-KHK-1013', '/catalogue/patterns/khk-1013-p2.jpg', 'Climbing vine', 'KM-KHK-1013-P02', 'The vine that carries the roses up the back panel.', 2),
  ('KM-KHK-1013', '/catalogue/patterns/khk-1013-p3.jpg', 'Centre rose cluster', 'KM-KHK-1013-P03', 'Focal cluster sitting above the hem scallop.', 3),
  ('KM-KHK-1013', '/catalogue/patterns/khk-1013-p4.jpg', 'Scalloped hem border', 'KM-KHK-1013-P04', 'Repeating scallop with a small flower in each arch.', 4),
  ('KM-KHK-1013', '/catalogue/patterns/khk-1013-p5.jpg', 'Side vine', 'KM-KHK-1013-P05', 'Edge vine that turns the corner onto the side panel.', 5),
  ('KM-KHK-1014', '/catalogue/patterns/khk-1014-p1.jpg', 'Peacock pair', 'KM-KHK-1014-P01', 'Twin peacocks framing the central urn, tails held in jaal.', 1),
  ('KM-KHK-1014', '/catalogue/patterns/khk-1014-p2.jpg', 'Jaal lattice', 'KM-KHK-1014-P02', 'Background lattice — scale it to the pallu width.', 2),
  ('KM-KHK-1014', '/catalogue/patterns/khk-1014-p3.jpg', 'Paisley corner', 'KM-KHK-1014-P03', 'Paisley corner that closes the composition.', 3),
  ('KM-KHK-1014', '/catalogue/patterns/khk-1014-p4.jpg', 'Floral edge band', 'KM-KHK-1014-P04', 'Border band with a flower repeat along the pallu edge.', 4),
  ('KM-ZAR-1016', '/catalogue/patterns/zar-1016-p1.jpg', 'Neckline scallop', 'KM-ZAR-1016-P01', 'Gold scallop with a kundan stone set in each arch.', 1),
  ('KM-ZAR-1016', '/catalogue/patterns/zar-1016-p2.jpg', 'Floral vine', 'KM-ZAR-1016-P02', 'Raised zari vine running across the back panel.', 2),
  ('KM-ZAR-1016', '/catalogue/patterns/zar-1016-p3.jpg', 'Shoulder spray', 'KM-ZAR-1016-P03', 'Floral spray worked onto the shoulder and sleeve head.', 3)
) as v(code, storage_path, label, reference, note, sort)
join public.designs d on d.code = v.code
where not exists (
  select 1 from public.design_media m
  where m.design_id = d.id and m.storage_path = v.storage_path
);

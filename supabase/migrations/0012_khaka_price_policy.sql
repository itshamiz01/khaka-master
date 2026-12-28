-- 0012 — catalogue pricing under the khaka price policy (₹200–₹500)
--
-- Why this changes `pricing_mode` too: several rows carried a *fixed* price and a
-- completely different min/max range at the same time (KM-SUT-1009 showed ₹499 on
-- the card and ₹750–₹1,300 further down the page). A khaka design file has one
-- price; physical handwork is quoted separately by the quote builder, which is
-- what the product page already says. So every design gets one price, inside the
-- band for its complexity.
--
-- The price is derived, not invented. score = patterns + size + lead time, each
-- 0–3 (see docs/CATALOG-AUDIT.md):
--     patterns  0 → 0 | 1–2 → 1 | 3–4 → 2 | 5+ → 3
--     size       <12in → 0 | 12–20 → 1 | 21–30 → 2 | >30 → 3
--     lead time  ≤4d → 0 | 5–9 → 1 | 10–15 → 2 | >15 → 3
--     price = band_low + (band_high - band_low) × score/9, rounded to ₹5
--
-- Bands: simple ₹200–250 · medium (normal/medium detail) ₹250–400 ·
--        intricate (heavy) ₹400–450 · bridal (very heavy) ₹450–500
--
-- Orders and quotations are untouched: they store their own totals at the moment
-- they are raised, so re-pricing the catalogue never rewrites history.


update public.designs set pricing_mode = 'fixed', fixed_price_paise = 20000, price_min_paise = 20000, price_max_paise = 20000 where code = 'KM-KHK-1015';  -- was ₹399 → ₹200
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 21000, price_min_paise = 21000, price_max_paise = 21000 where code = 'KM-KUR-1010';  -- was ₹600 → ₹210
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 20500, price_min_paise = 20500, price_max_paise = 20500 where code = 'KM-SUT-1009';  -- was ₹499 → ₹205
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 26500, price_min_paise = 26500, price_max_paise = 26500 where code = 'KM-BLO-1006';  -- was ₹450–750 → ₹265
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 28500, price_min_paise = 28500, price_max_paise = 28500 where code = 'KM-DUP-1008';  -- was ₹900 → ₹285
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 31500, price_min_paise = 31500, price_max_paise = 31500 where code = 'KM-SAR-1004';  -- was ₹1200 → ₹315
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 41500, price_min_paise = 41500, price_max_paise = 41500 where code = 'KM-BLO-1005';  -- was ₹1500–2600 → ₹415
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 41000, price_min_paise = 41000, price_max_paise = 41000 where code = 'KM-BOU-1012';  -- was ₹2400–4000 → ₹410
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 42000, price_min_paise = 42000, price_max_paise = 42000 where code = 'KM-FAN-1011';  -- was ₹1650–2800 → ₹420
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 42000, price_min_paise = 42000, price_max_paise = 42000 where code = 'KM-KHK-1013';  -- was ₹599 → ₹420
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 42000, price_min_paise = 42000, price_max_paise = 42000 where code = 'KM-KHK-1014';  -- was ₹899 → ₹420
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 42000, price_min_paise = 42000, price_max_paise = 42000 where code = 'KM-SAR-1003';  -- was ₹2200–3800 → ₹420
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 43000, price_min_paise = 43000, price_max_paise = 43000 where code = 'KM-SAR-1018';  -- was ₹2600–3800 → ₹430
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 42000, price_min_paise = 42000, price_max_paise = 42000 where code = 'KM-SHR-1007';  -- was ₹2800–4500 → ₹420
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 43000, price_min_paise = 43000, price_max_paise = 43000 where code = 'KM-ZAR-1016';  -- was ₹2800–4200 → ₹430
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 48500, price_min_paise = 48500, price_max_paise = 48500 where code = 'KM-BRD-1001';  -- was ₹4500–7800 → ₹485
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 46500, price_min_paise = 46500, price_max_paise = 46500 where code = 'KM-BRD-1002';  -- was ₹1800–3200 → ₹465
update public.designs set pricing_mode = 'fixed', fixed_price_paise = 47000, price_min_paise = 47000, price_max_paise = 47000 where code = 'KM-ZRD-1017';  -- was ₹4500–7200 → ₹470

-- To undo a single line, use the previous values recorded beside it.
-- Every previous value, in one block, so a full revert is a copy-paste:
-- update public.designs set fixed_price_paise = 39900, price_min_paise = 39900, price_max_paise = 39900 where code = 'KM-KHK-1015';
-- update public.designs set fixed_price_paise = 60000, price_min_paise = 60000, price_max_paise = 100000 where code = 'KM-KUR-1010';
-- update public.designs set fixed_price_paise = 49900, price_min_paise = 75000, price_max_paise = 130000 where code = 'KM-SUT-1009';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 45000, price_max_paise = 75000 where code = 'KM-BLO-1006';
-- update public.designs set fixed_price_paise = 90000, price_min_paise = 110000, price_max_paise = 190000 where code = 'KM-DUP-1008';
-- update public.designs set fixed_price_paise = 120000, price_min_paise = 90000, price_max_paise = 160000 where code = 'KM-SAR-1004';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 150000, price_max_paise = 260000 where code = 'KM-BLO-1005';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 240000, price_max_paise = 400000 where code = 'KM-BOU-1012';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 165000, price_max_paise = 280000 where code = 'KM-FAN-1011';
-- update public.designs set fixed_price_paise = 59900, price_min_paise = 59900, price_max_paise = 59900 where code = 'KM-KHK-1013';
-- update public.designs set fixed_price_paise = 89900, price_min_paise = 89900, price_max_paise = 89900 where code = 'KM-KHK-1014';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 220000, price_max_paise = 380000 where code = 'KM-SAR-1003';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 260000, price_max_paise = 380000 where code = 'KM-SAR-1018';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 280000, price_max_paise = 450000 where code = 'KM-SHR-1007';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 280000, price_max_paise = 420000 where code = 'KM-ZAR-1016';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 450000, price_max_paise = 780000 where code = 'KM-BRD-1001';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 180000, price_max_paise = 320000 where code = 'KM-BRD-1002';
-- update public.designs set pricing_mode = 'quote', fixed_price_paise = null, price_min_paise = 450000, price_max_paise = 720000 where code = 'KM-ZRD-1017';

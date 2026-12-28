-- seed.sql — idempotent reference + demo data.
-- ⚠️  All price bands are PLACEHOLDERS pending confirmation from the artisan.

-- ── settings ─────────────────────────────────────────────────────────
insert into public.site_settings (key, value) values
  ('brand',            '{"name":"Khaka Master","tagline":"Custom Khaka & Hand Embroidery Designs, Delivered Nationwide.","phone":"+910000000000","whatsapp":"+910000000000","email":"hello@khakamaster.in"}'::jsonb),
  ('shipping',         '{"free_above_paise":200000,"default_paise":8000,"cod":false}'::jsonb),
  ('order_rules',      '{"advance_percent":50,"quote_valid_days":7,"cancel_window_hours":24}'::jsonb),
  ('announcement',     '{"enabled":false,"text":""}'::jsonb),
  ('languages',        '{"enabled":["en"],"planned":["hi","ur","gu","mr","pa","ta","te","bn","kn","ml"]}'::jsonb)
on conflict (key) do update set value = excluded.value, updated_at = now();

-- ── the one artisan ──────────────────────────────────────────────────
-- owner_user_id is claimed once the admin account exists (see docs/PLAN.md §8).
insert into public.artisans
  (slug, display_name, phone, whatsapp, city, state, about, advance_percent)
values
  ('khaka-master', 'Khaka Master', '+910000000000', '+910000000000',
   'Surat', 'Gujarat',
   'Hand-drawn khaka tracing and zari-aari embroidery work for bridal and boutique collections. Pan-India delivery.',
   50)
on conflict (slug) do nothing;

-- ── taxonomy ─────────────────────────────────────────────────────────
insert into public.categories (slug, kind, name_en, name_hi, sort) values
  -- garments
  ('saree','garment','Saree','साड़ी',10),
  ('lehenga','garment','Lehenga','लहंगा',20),
  ('suit','garment','Suit','सूट',30),
  ('sherwani','garment','Sherwani','शेरवानी',40),
  ('blouse','garment','Blouse','ब्लाउज़',50),
  ('dupatta','garment','Dupatta','दुपट्टा',60),
  ('bridal-set','garment','Bridal Set','ब्राइडल सेट',70),
  ('kurta','garment','Kurta','कुर्ता',80),
  ('fancy-dress','garment','Fancy Dress','फैंसी ड्रेस',90),
  ('boutique-collection','garment','Boutique Collection','बुटीक कलेक्शन',100),
  -- motifs
  ('floral','motif','Floral','फ्लोरल',10),
  ('arabic','motif','Arabic','अरबी',20),
  ('mughal','motif','Mughal','मुग़ल',30),
  ('geometric','motif','Geometric','ज्यामितीय',40),
  ('paisley','motif','Paisley','पैस्ले',50),
  ('peacock','motif','Peacock','मोर',60),
  ('cutwork','motif','Cutwork','कटवर्क',70),
  ('traditional','motif','Traditional','पारंपरिक',80),
  ('modern','motif','Modern','मॉडर्न',90),
  ('calligraphy','motif','Calligraphy','कैलिग्राफी',100),
  -- placements
  ('neck','placement','Neck Design','गले का डिज़ाइन',10),
  ('sleeve','placement','Sleeve Design','आस्तीन डिज़ाइन',20),
  ('border','placement','Border Design','बॉर्डर डिज़ाइन',30),
  ('pallu','placement','Pallu Design','पल्लू डिज़ाइन',40),
  ('back','placement','Back Design','पीठ का डिज़ाइन',50),
  ('yoke','placement','Yoke Design','योक डिज़ाइन',60),
  ('full-dress','placement','Full Dress','पूरा ड्रेस',70),
  ('dupatta-corner','placement','Dupatta Corner','दुपट्टा कोना',80),
  -- work types
  ('zari','work','Zari Work','ज़री वर्क',10),
  ('aari','work','Aari Work','आरी वर्क',20),
  ('thread','work','Thread Work','थ्रेड वर्क',30),
  ('sequins','work','Sequins','सिक्विन',40),
  ('beads','work','Beads','बीड्स',50),
  ('stone','work','Stone Work','स्टोन वर्क',60),
  ('mirror','work','Mirror Work','शीशा वर्क',70),
  ('mixed','work','Mixed Work','मिक्स्ड वर्क',80),
  ('machine','work','Machine Embroidery','मशीन कढ़ाई',90),
  -- occasions
  ('bridal','occasion','Bridal','ब्राइडल',10),
  ('festival','occasion','Festival','त्योहार',20),
  ('party','occasion','Party','पार्टी',30),
  ('casual','occasion','Casual','कैज़ुअल',40),
  ('seasonal','occasion','Seasonal','सीज़नल',50)
on conflict (kind, slug) do update set name_en = excluded.name_en, name_hi = excluded.name_hi, sort = excluded.sort;

-- ── status machine (shared by app + DB trigger) ───────────────────────
insert into public.order_status_transitions (from_status, to_status) values
  ('received','design_started'), ('received','on_hold'), ('received','cancelled'),
  ('design_started','khaka_ready'), ('design_started','on_hold'), ('design_started','cancelled'),
  ('khaka_ready','work_in_progress'), ('khaka_ready','on_hold'), ('khaka_ready','cancelled'),
  ('work_in_progress','completed'), ('work_in_progress','revision_requested'),
  ('work_in_progress','on_hold'), ('work_in_progress','cancelled'),
  ('revision_requested','work_in_progress'), ('revision_requested','cancelled'),
  ('completed','packed'), ('completed','on_hold'), ('completed','cancelled'),
  ('packed','shipped'), ('packed','cancelled'),
  ('shipped','delivered'), ('shipped','returned'),
  ('delivered','returned'),
  ('on_hold','received'), ('on_hold','design_started'), ('on_hold','khaka_ready'),
  ('on_hold','work_in_progress'), ('on_hold','completed'), ('on_hold','packed'),
  ('on_hold','cancelled')
on conflict do nothing;

-- ── demo catalogue (12 designs, replaced by the real catalogue at M1) ──
-- facet columns store category *slugs*, so filters and joins stay consistent.
insert into public.designs
  (artisan_id, code, title, slug, description, garment_type, motif_style, placement, work_type,
   size_inches, width_in, height_in, lead_time_days, price_min_paise, price_max_paise,
   is_premium, is_trending, is_published, published_at)
select a.id, v.code, v.title, v.slug, v.descr, v.garment, v.motif, v.placement, v.work,
       v.size, v.w, v.h, v.lead, v.pmin, v.pmax, v.premium, v.trending, true, now()
from public.artisans a,
(values
  ('KM-BRD-1001','Bridal Lehenga Full Set','bridal-lehenga-full-set',
   'Full lehenga khaka set: blouse back, sleeve, kali borders and dupatta corner. Hand-drawn on khaka paper.',
   'lehenga','mughal','full-dress','zari', 42, 42, 38, 21, 450000, 780000, true, true),
  ('KM-BRD-1002','Heavy Bridal Neckline','heavy-bridal-neckline',
   'Deep U neckline with zari and stone work, matching sleeve buti included.',
   'bridal-set','traditional','neck','stone', 12, 10, 8, 14, 180000, 320000, true, true),
  ('KM-SAR-1003','Saree Pallu Peacock','saree-pallu-peacock',
   'Peacock motif pallu with zari outline and sequins fill. Ideal for silk sarees.',
   'saree','peacock','pallu','sequins', 30, 26, 30, 12, 220000, 380000, false, true),
  ('KM-SAR-1004','Saree Border Floral','saree-border-floral',
   'Running floral border, repeatable to any length. Supplied as a tracing with repeat markers.',
   'saree','floral','border','zari', 36, 4, 36, 7, 90000, 160000, false, false),
  ('KM-BLO-1005','Aari Blouse Back','aari-blouse-back',
   'Aari work blouse back with mango motifs and bead highlights.',
   'blouse','traditional','back','aari', 14, 12, 13, 10, 150000, 260000, false, true),
  ('KM-BLO-1006','Simple Sleeve Buti','simple-sleeve-buti',
   'Light sleeve buti set, quick turnaround, good for daily-wear blouses.',
   'blouse','floral','sleeve','thread', 10, 6, 9, 5, 45000, 75000, false, false),
  ('KM-SHR-1007','Sherwani Yoke Mughal','sherwani-yoke-mughal',
   'Mughal jaal yoke with zari and dabka, front placket border included.',
   'sherwani','mughal','yoke','zari', 20, 18, 12, 18, 280000, 450000, true, false),
  ('KM-DUP-1008','Dupatta Corner Paisley','dupatta-corner-paisley',
   'Single-corner paisley with cutwork edge, mirrored for both corners.',
   'dupatta','paisley','dupatta-corner','cutwork', 16, 14, 14, 9, 110000, 190000, false, false),
  ('KM-SUT-1009','Suit Neck Arabic','suit-neck-arabic',
   'Arabic-style neckline with fine zari, works on georgette and chiffon.',
   'suit','arabic','neck','sequins', 9, 8, 6, 6, 75000, 130000, false, true),
  ('KM-KUR-1010','Kurta Yoke Geometric','kurta-yoke-geometric',
   'Modern geometric yoke in thread and mirror work for kurtas.',
   'kurta','geometric','yoke','mirror', 15, 14, 9, 8, 60000, 100000, false, false),
  ('KM-FAN-1011','Fancy Dress Calligraphy','fancy-dress-calligraphy',
   'Calligraphy-inspired centre panel, customisable text, bead outline.',
   'fancy-dress','calligraphy','full-dress','beads', 24, 20, 22, 15, 165000, 280000, true, false),
  ('KM-BOU-1012','Boutique Collection Mix','boutique-collection-mix',
   'Six-design sampler pack for boutique collections — mix of border, buti and neck designs.',
   'boutique-collection','mixed','border','mixed', 8, 8, 6, 10, 240000, 400000, false, false)
) as v(code,title,slug,descr,garment,motif,placement,work,size,w,h,lead,pmin,pmax,premium,trending)
where a.slug = 'khaka-master'
on conflict (code) do nothing;

-- link facets into the join table
insert into public.design_categories (design_id, category_id)
select d.id, c.id
from public.designs d
join public.categories c
  on c.slug in (d.garment_type, d.motif_style, d.placement, d.work_type)
on conflict do nothing;

-- occasions: bridal garments get bridal+festival, boutique gets seasonal
insert into public.design_categories (design_id, category_id)
select d.id, c.id
from public.designs d
join public.categories c on c.kind = 'occasion'
where (c.slug = 'bridal' and d.garment_type in ('lehenga','bridal-set','sherwani'))
   or (c.slug = 'festival' and d.garment_type in ('saree','suit','dupatta'))
   or (c.slug = 'party' and d.garment_type in ('blouse','fancy-dress'))
   or (c.slug = 'seasonal' and d.garment_type = 'boutique-collection')
on conflict do nothing;

-- ── service model (mirrors migration 0005) ────────────────────────────────
-- Digital khaka is the file; physical handwork is labour. Some designs are both.
update public.designs set service_scope = 'both',     pricing_mode = 'fixed', fixed_price_paise = 120000,
       complexity = 'medium',    file_formats = '{pdf,jpg}' where code = 'KM-SAR-1004';
update public.designs set service_scope = 'digital',  pricing_mode = 'fixed', fixed_price_paise = 49900,
       complexity = 'simple',    file_formats = '{pdf,png}' where code = 'KM-SUT-1009';
update public.designs set service_scope = 'both',     pricing_mode = 'fixed', fixed_price_paise = 90000,
       complexity = 'medium',    file_formats = '{pdf,jpg}' where code = 'KM-DUP-1008';
update public.designs set service_scope = 'both',     pricing_mode = 'fixed', fixed_price_paise = 60000,
       complexity = 'simple',    file_formats = '{pdf}'     where code = 'KM-KUR-1010';
update public.designs set service_scope = 'both',     pricing_mode = 'quote',  complexity = 'bridal'
 where code in ('KM-BRD-1001', 'KM-BRD-1002');
update public.designs set service_scope = 'physical', pricing_mode = 'quote',  complexity = 'intricate'
 where code in ('KM-SAR-1003', 'KM-BLO-1005', 'KM-SHR-1007', 'KM-FAN-1011', 'KM-BOU-1012');
update public.designs set service_scope = 'both',     pricing_mode = 'quote',  complexity = 'medium'
 where code = 'KM-BLO-1006';

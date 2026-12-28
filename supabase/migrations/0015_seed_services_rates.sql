-- 0015 — seed the studio's four services and its reference rate card
--
-- Idempotent by design: services keyed on slug, rate rows on (kind, code), and
-- features only when a service has none yet. Re-running never duplicates and never
-- overwrites a price the atelier has already set.
--
-- The rates below are *reference* numbers carried over from how this trade prices
-- work, seeded with needs_review = true. Until an admin clears them, the calculator
-- says so on screen and in the WhatsApp message.

insert into public.services
  (slug, name_en, name_hi, category_en, category_hi, tagline_en, description_en, description_hi, sort, is_published)
values
  ('vector-cad-khaka',
   'Computer Vector CAD Khaka',
   'कम्प्यूटर कैड वेक्टर ख़ाका',
   'Digital CAD design',
   'डिजिटल कैड डिज़ाइन',
   'Precision first. Built to be produced, not just admired.',
   'High-precision digital vector embroidery designs created in professional CAD. Accurate measurements, true left-right symmetry and production-ready layouts for studios that cannot afford a misfit.',
   'सटीक माप, बेहतरीन समरूपता और प्रोफेशनल एम्ब्रॉयडरी वर्क के लिए डिजिटल CAD तकनीक से तैयार किए गए ख़ाके।',
   1, true),
  ('artisan-hand-drawn',
   'Artisan Hand-Drawn Khaka',
   'हाथ का बारीक दस्तकारी ख़ाका',
   'Traditional handcrafted design',
   'पारंपरिक हस्तशिल्प डिज़ाइन',
   'Drawn by hand, the way it has always been taught.',
   'Traditional hand-drawn embroidery patterns created by skilled karigars. Heritage motifs and detailed compositions, drawn at full scale on paper you can pin and trace.',
   'पारंपरिक कला और अनुभवी कारीगरी से तैयार किए गए बारीक ख़ाके, जिनमें शाही मुगल और लखनऊवी डिज़ाइनों की खूबसूरती दिखाई देती है।',
   2, true),
  ('master-pinning',
   'Micro-Perforated Master Pinning',
   'सुई छेदाई (पिनिंग)',
   'Pattern transfer & pinning',
   'पैटर्न ट्रांसफर और पिनिंग',
   'The step that decides whether the transfer is clean.',
   'Precision micro-perforation of your original khaka so the design can be transferred onto fabric with traditional powders. Perforated evenly, so the rubbing does not tear the paper or blur the line.',
   'ख़ाके पर समान दूरी और सटीकता के साथ छेद करके उसे कपड़े पर ट्रांसफर करने योग्य बनाया जाता है।',
   3, true),
  ('butter-canvas-paper',
   'Heavy Butter & Canvas Papers',
   'सुपर ड्यूरेबल बटर पेपर',
   'Khaka paper & material options',
   'ख़ाका पेपर और सामग्री',
   'Paper is not an afterthought — it decides how many times you can use a khaka.',
   'Paper options for studios and production karkhanas: single, double and three-layer heavy canvas. Chosen per order, priced openly, listed on your quotation.',
   'एम्ब्रॉयडरी और ख़ाका ट्रांसफर के लिए अलग-अलग मोटाई और मजबूती वाले पेपर विकल्प।',
   4, true)
on conflict (slug) do nothing;

update public.services set starting_price_paise = 5000 where slug = 'master-pinning' and starting_price_paise is null;

-- Features: seed only where a service has none, so admin edits are never trampled.
insert into public.service_features (service_id, label_en, label_hi, sort, is_claim, note)
select s.id, f.label_en, f.label_hi, f.sort, f.is_claim, f.note
from public.services s
join (values
  ('vector-cad-khaka', 'Perfect left and right neckline symmetry', 'बाएँ-दाएँ नेकलाइन में सटीक समरूपता', 1, false, null),
  ('vector-cad-khaka', 'Accurate kali calculations', 'कली की सटीक गणना', 2, false, null),
  ('vector-cad-khaka', '16, 24 and 32 kali lehenga layouts', '16, 24 और 32 कली लहंगा लेआउट', 3, false, null),
  ('vector-cad-khaka', 'Scales XS to 5XL without distortion', 'XS से 5XL तक बिना विकृति के स्केल', 4, false, null),
  ('vector-cad-khaka', 'Measurements in exact centimetres', 'सटीक सेंटीमीटर में माप', 5, false, null),
  ('vector-cad-khaka', 'Production-ready vector output', 'प्रोडक्शन-रेडी वेक्टर फ़ाइल', 6, false, null),
  ('artisan-hand-drawn', 'Traditional Mughal motifs', 'पारंपरिक मुगल मोटिफ़', 1, false, null),
  ('artisan-hand-drawn', 'Lucknowi-inspired compositions', 'लखनऊवी शैली की रचनाएँ', 2, false, null),
  ('artisan-hand-drawn', 'Custom calligraphy', 'कस्टम कैलिग्राफ़ी', 3, false, null),
  ('artisan-hand-drawn', 'Monogram integration', 'मोनोग्राम', 4, false, null),
  ('artisan-hand-drawn', 'Floral and peacock buta', 'फ्लोरल और मोर बूटा', 5, false, null),
  ('artisan-hand-drawn', 'Zardozi, aari, mukaish and dabka layouts', 'ज़रदोज़ी, आरी, मुकेश और डबका लेआउट', 6, false, null),
  ('artisan-hand-drawn', 'Cutwork patterns', 'कटवर्क पैटर्न', 7, false, null),
  ('master-pinning', 'Uniform perforation along every line', 'हर लाइन पर समान छेद', 1, false, null),
  ('master-pinning', 'Less paper tearing during rubbing', 'रगड़ते समय कागज़ कम फटता है', 2, false, null),
  ('master-pinning', 'Clear transfer, no broken outlines', 'साफ़ ट्रांसफर, टूटी लाइन नहीं', 3, false, null),
  ('master-pinning', 'Workflow matched to your fabric', 'आपके कपड़े के अनुसार तरीका', 4, false, null),
  ('master-pinning', 'Chalk powder, kerosene and indigo transfer', 'चॉक पाउडर, केरोसिन और नील ट्रांसफर', 5, false, null),
  ('master-pinning', '0.4 mm micro-needle aperture', '0.4 मिमी सुई छेद', 6, true, 'Confirmed for your order before production.'),
  ('butter-canvas-paper', 'Single layer butter paper — standard tracing', 'सिंगल लेयर बटर पेपर', 1, false, null),
  ('butter-canvas-paper', 'Double layer butter paper — reinforced', 'डबल लेयर बटर पेपर', 2, false, null),
  ('butter-canvas-paper', 'Three layer heavy canvas — karkhana grade', 'थ्री लेयर हेवी कैनवास', 3, false, null),
  ('butter-canvas-paper', 'Handles repeated pinning and rubbing', 'बार-बार पिनिंग और रगड़ सहता है', 4, false, null),
  ('butter-canvas-paper', 'Stores flat without cracking', 'चपटा रखने पर नहीं टूटता', 5, false, null),
  ('butter-canvas-paper', '90–180 GSM range', '90–180 GSM', 6, true, 'Confirmed per paper grade on your quotation.'),
  ('butter-canvas-paper', 'Moisture and oil resistance', 'नमी और तेल से सुरक्षा', 7, true, 'Only claimed where the supplied grade has been tested.')
) as f(slug, label_en, label_hi, sort, is_claim, note)
  on f.slug = s.slug
where not exists (select 1 from public.service_features x where x.service_id = s.id);

insert into public.rate_card
  (kind, code, label_en, label_hi, price_paise, min_paise, max_paise, sort)
values
  ('garment', 'lehenga',  'Bridal Lehenga / Kali',       'ब्राइडल लहंगा / कली',        45000, 45000, 180000, 1),
  ('garment', 'saree',    'Saree Border & Pallu',        'साड़ी बॉर्डर और पल्लू',       35000, 35000, 140000, 2),
  ('garment', 'suit',     'Suit / Kurti Gala & Daman',   'सूट / कुर्ती गला और दामन',   22000, 22000,  90000, 3),
  ('garment', 'sherwani', 'Royal Sherwani Placket',      'रॉयल शेरवानी प्लैकेट',        42000, 42000, 160000, 4),
  ('garment', 'dupatta',  'Heavy Dupatta 4-Side Jaal',   'हेवी दुपट्टा चारों तरफ जाल', 38000, 38000, 150000, 5),
  ('garment', 'sleeves',  'Designer Sleeves / Bazu Pair','डिज़ाइनर बाजू जोड़ी',        18000, 18000,  80000, 6),
  ('paper',   'single',   'Single Butter Paper',         'सिंगल बटर पेपर',                 0,  null,   null, 1),
  ('paper',   'double',   'Double Layer Paper',          'डबल लेयर पेपर',                 5000,  null,   null, 2),
  ('paper',   'canvas',   'Three Layer Heavy Canvas',    'थ्री लेयर हेवी कैनवास',        10000,  null,   null, 3),
  ('pinning', 'master',   'Master pinning (micro-perforated)', 'मास्टर पिनिंग',           5000,  null,   null, 1),
  ('pinning', 'tracing',  'Only tracing — no pinning',   'सिर्फ़ ट्रेसिंग',                 0,  null,   null, 2),
  ('artwork', 'fresh-cad','Royal custom artwork / fresh CAD concept','रॉयल कस्टम आर्टवर्क', 12000, null, null, 1)
on conflict (kind, code) do nothing;

update public.rate_card set description_en =
  'Micro-perforated khaka, ready to rub onto fabric.'
 where kind = 'pinning' and code = 'master' and description_en is null;
update public.rate_card set description_en =
  'Solid-line tracing on paper, no perforation. Cheaper, needs carbon or direct tracing.'
 where kind = 'pinning' and code = 'tracing' and description_en is null;
update public.rate_card set description_en = 'Standard tracing paper. The base option.'
 where kind = 'paper' and code = 'single' and description_en is null;
update public.rate_card set description_en = 'Two bonded layers — survives repeated pinning.'
 where kind = 'paper' and code = 'double' and description_en is null;
update public.rate_card set description_en = 'Three layers of heavy canvas for karkhana use.'
 where kind = 'paper' and code = 'canvas' and description_en is null;
update public.rate_card set description_en =
  'A new concept drawn from scratch: motifs, neckline layout and monograms to your brief.'
 where kind = 'artwork' and code = 'fresh-cad' and description_en is null;

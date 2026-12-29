/**
 * Draws the khaka sheets and writes the catalogue SQL.
 *
 * Every sheet is generated from the design's own spec (colour, motif, technique,
 * component list), so a peacock blouse gets peacock sheets and a geometric
 * sherwani gets geometric sheets. The drawings are CONCEPT artwork — clean vector
 * khaka diagrams, not the atelier's production originals — and every row written
 * here is flagged accordingly (designs.patterns_concept = true,
 * designs.patterns_verified = false). Nothing in this file claims otherwise.
 *
 *   node scripts/catalogue/build.mjs
 *
 * Outputs: public/catalogue/v2/<slug>/<slug>-khaka-NN-<component>.png
 *          supabase/migrations/0016_catalogue_50.sql
 */
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { SPECS, TEMPLATES, EXTRA, DROP, COLLECTIONS } from "./specs.mjs";
import { sheetSvg, sheetSize, sheetNote } from "./sheets.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "public/catalogue/v2");
const INK = "#2A3170";
const INK_SOFT = "#5860A8";
const GOLD = "#A67C2E";
const PAPER = "#F8F4EC";

const slugify = (s) =>
  s.toLowerCase().replace(/[’'.,()]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* ── primitive motifs ───────────────────────────────────────────────────── */

const r2 = (n) => Math.round(n * 100) / 100;

/** A rose: concentric arcs with petal ticks. */
/* ── component resolution ───────────────────────────────────────────────── */

function componentsFor(spec) {
  const base = TEMPLATES[spec.c] ?? TEMPLATES.A;
  const dropped = new Set((spec.drop ?? []).map((key) => DROP[key] ?? key));
  let list = base.filter((c) => !dropped.has(c.t));
  const seen = new Set(list.map((c) => c.label));
  for (const key of spec.add ?? []) {
    const extra = EXTRA[key];
    if (extra && !seen.has(extra.label)) {
      list = [...list, extra];
      seen.add(extra.label);
    }
  }
  return list;
}

function priceFor(spec, count) {
  const rupees = spec.priceRs;
  const paise = rupees * 100;
  return { rupees, paise };
}

/* ── run ────────────────────────────────────────────────────────────────── */

const sqlEsc = (s) => String(s).replace(/'/g, "''");
const rows = [];

for (const spec of SPECS) {
  const slug = slugify(spec.title);
  const dir = path.join(OUT, slug);
  await mkdir(dir, { recursive: true });

  const components = componentsFor(spec);
  const media = [];
  const wideTypes = ["cuff", "sleeve-border", "daman", "hem-band", "border", "border-left", "border-right", "border-top", "border-bottom", "waistband"];

  // Sheets drawn by hand (or generated as drawings) are listed in
  // `drawn.json`; the renderer must never overwrite them.
  let drawn = new Set();
  try {
    drawn = new Set(JSON.parse(await readFile(path.join(dir, "drawn.json"), "utf8")));
  } catch {
    drawn = new Set();
  }

  for (const [i, component] of components.entries()) {
    const { w: W, h: H } = sheetSize(component.t);
    const file = `${slug}-khaka-${String(i + 1).padStart(2, "0")}-${component.t}.png`;
    if (!drawn.has(component.t)) {
      await sharp(Buffer.from(sheetSvg(spec, component)))
        .png({ compressionLevel: 9 })
        .toFile(path.join(dir, file));
    }
    media.push({
      kind: "pattern",
      path: `/catalogue/v2/${slug}/${file}`,
      width: W,
      height: H,
      sort: i + 1,
      label: component.label,
      reference: `${spec.code}-P${String(i + 1).padStart(2, "0")}`,
      note: sheetNote(spec, component),
    });
  }

  media.unshift({
    kind: "photo",
    path: `/catalogue/v2/${slug}/${slug}-hero.jpg`,
    width: 1024,
    height: 1280,
    sort: 0,
    isCover: true,
    alt: `${spec.title} — ${spec.colour} ${spec.silhouette} with ${spec.work} embroidery`,
  });

  const heroFile = path.join(dir, `${slug}-hero.jpg`);
  const hasHero = await access(heroFile).then(() => true, () => false);

  rows.push({ spec, slug, components, media, rupees: spec.priceRs, hasHero });
}

const jesc = (v) => JSON.stringify(v);

/* the six component templates, as data, so the media rows can be derived in SQL
   instead of shipping 432 hand-written INSERT tuples. */
const TEMPLATE_ROWS = Object.entries(TEMPLATES).flatMap(([collection, list]) =>
  list.map((c, i) => jesc({ collection, ord: i + 1, type: c.t, label: c.label })).join(","),
);
const EXTRA_ROWS = Object.entries(EXTRA)
  .map(([key, c]) => jesc({ key, type: c.t, label: c.label }))
  .join(",");

/* Positional arrays instead of objects: the same 50 rows, about a third of the
   bytes, because key names repeated 50 times are pure overhead. The column order
   is fixed by the reader below and by docs/CATALOGUE-V2.md. */
const DESIGN_COLUMNS = [
  "code", "title", "slug", "description", "garment_type", "motif_style", "placement", "work_type",
  "price_paise", "complexity", "spec_colour", "collection", "seo_title", "tags", "add", "drop",
];

const designJson = rows
  .map(({ spec, slug, rupees }) =>
    jesc([
      spec.code,
      spec.title,
      slug,
      spec.desc,
      spec.garment,
      spec.motif,
      spec.placement,
      spec.work,
      rupees * 100,
      spec.complexity,
      spec.colour,
      COLLECTIONS[spec.c].name,
      `${spec.title} — complete khaka set of ${componentsFor(spec).length} patterns`,
      spec.tags,
      spec.add ?? [],
      Array.from(new Set((spec.drop ?? []).map((k) => DROP[k] ?? k))),
    ]),
  )
  .join(",");

const codes = SPECS.map((s) => `'${s.code}'`).join(",");

const sql = `-- 0016 — the v2 catalogue: 50 listings, every one with its own hero image and its
-- own complete set of khaka sheets. Generated by scripts/catalogue/build.mjs from
-- scripts/catalogue/specs.mjs; re-run it, do not hand-edit.
--
-- The sheets are CONCEPT artwork: clean vector khaka diagrams drawn from each
-- design's own specification. They carry patterns_concept = true and are never
-- marked patterns_verified, so no customer is told they are atelier originals.
--
-- The previous catalogue is ARCHIVED (is_published = false), never deleted.

alter table designs add column if not exists patterns_concept boolean not null default false;
alter table designs add column if not exists spec_colour text;
alter table designs add column if not exists collection text;
alter table designs add column if not exists seo_title text;
alter table designs add column if not exists tags text[] not null default '{}';
alter table designs add column if not exists parts_add text[] not null default '{}';
alter table designs add column if not exists parts_drop text[] not null default '{}';

create table if not exists catalogue_component (
  collection text not null,
  ord int not null,
  type text not null,
  label text not null,
  primary key (collection, ord)
);
create table if not exists catalogue_extra (
  key text primary key,
  type text not null,
  label text not null
);

delete from catalogue_component;
insert into catalogue_component (collection, ord, type, label) select
  r.collection, r.ord, r.type, r.label
from jsonb_to_recordset($catalogue$[${TEMPLATE_ROWS}]$catalogue$::jsonb)
  as r(collection text, ord int, type text, label text);

delete from catalogue_extra;
insert into catalogue_extra (key, type, label) select r.key, r.type, r.label
from jsonb_to_recordset($catalogue$[${EXTRA_ROWS}]$catalogue$::jsonb) as r(key text, type text, label text);

-- 1. archive everything that is not part of the new catalogue
update designs set is_published = false where code not in (${codes});

-- 2. the 50 listings
insert into designs (
  artisan_id, code, title, slug, description,
  garment_type, motif_style, placement, work_type,
  lead_time_days, price_min_paise, price_max_paise, fixed_price_paise,
  is_premium, is_trending, is_available,
  service_scope, pricing_mode, complexity,
  spec_colour, collection, seo_title, tags, parts_add, parts_drop,
  file_formats, published_at, patterns_concept
)
select
  (select artisan_id from designs limit 1),
  e->>0, e->>1, e->>2, e->>3,
  e->>4, e->>5, e->>6, e->>7,
  21, (e->>8)::bigint, (e->>8)::bigint, (e->>8)::bigint,
  (e->>8)::bigint >= 43000, false, true,
  'digital', 'fixed', (e->>9)::complexity_level,
  e->>10, e->>11, e->>12,
  array(select jsonb_array_elements_text(e->13)),
  array(select jsonb_array_elements_text(e->14)),
  array(select jsonb_array_elements_text(e->15)),
  '{"PDF","PNG"}', now(), true
from jsonb_array_elements($catalogue$[${designJson}]$catalogue$::jsonb) as e
on conflict (code) do nothing;

-- 3. one hero photograph per listing, taken from its own folder
insert into design_media (design_id, kind, storage_path, width, height, sort, is_cover, alt_text)
select d.id, 'photo'::media_kind,
       '/catalogue/v2/' || d.slug || '/' || d.slug || '-hero.jpg',
       1024, 1280, 0, true,
       d.title || ' — complete finished piece, shown uncropped'
from designs d
where d.code in (${codes})
  and not exists (select 1 from design_media m where m.design_id = d.id and m.is_cover);

-- 4. every khaka sheet of every listing, numbered in the design's own order
with base as (
  select d.id as design_id, d.code, d.slug, c.ord, c.type, c.label
  from designs d
  join catalogue_component c on c.collection = d.collection
  where d.code in (${codes})
    and not (c.type = any (coalesce(d.parts_drop, '{}')))
), extras as (
  select d.id, d.code, d.slug, 100 + u.idx as ord, e.type, e.label
  from designs d
  cross join lateral unnest(coalesce(d.parts_add, '{}'::text[])) with ordinality as u(key, idx)
  join catalogue_extra e on e.key = u.key
  where d.code in (${codes})
    and not exists (select 1 from base b where b.design_id = d.id and b.type = e.type)
), numbered as (
  select design_id, code, slug, type, label,
         row_number() over (partition by design_id order by ord) as n
  from (select * from base union all select * from extras) all_parts
)
insert into design_media (design_id, kind, storage_path, width, height, sort, is_cover, label, reference, note)
select
  n.design_id, 'pattern'::media_kind,
  '/catalogue/v2/' || n.slug || '/' || n.slug || '-khaka-' || lpad(n.n::text, 2, '0') || '-' || n.type || '.png',
  case when n.type in ('cuff','sleeve-border','daman','hem-band','border','border-left','border-right','border-top','border-bottom','waistband') then 1400 else 1000 end,
  case when n.type in ('cuff','sleeve-border','daman','hem-band','border','border-left','border-right','border-top','border-bottom','waistband') then 620 else 1400 end,
  n.n, false, n.label,
  n.code || '-P' || lpad(n.n::text, 2, '0'),
  'Concept Khaka — ' || n.label || ' drawn from the design specification; repeat and placement confirmed by the atelier before release'
from numbered n
where not exists (
  select 1 from design_media m
   where m.design_id = n.design_id and m.kind = 'pattern' and m.sort = n.n
);

-- 5. a listing goes live only when its hero image exists (PART 13 of the brief)
update designs d set is_published = exists (
  select 1 from (values ${rows.map((r) => `('${r.spec.code}', ${r.hasHero})`).join(",")})
    as v(code, live) where v.code = d.code and v.live
) where d.code in (${codes});
`;

await writeFile(path.join(ROOT, "supabase/migrations/0016_catalogue_50.sql"), sql);

const total = rows.reduce((n, r) => n + r.media.filter((m) => m.kind === "pattern").length, 0);
const counts = rows.map((r) => r.media.length - 1);
console.log(`designs: ${rows.length}, with hero: ${rows.filter((r) => r.hasHero).length}`);
console.log(`pattern sheets: ${total} (per design ${Math.min(...counts)}–${Math.max(...counts)})`);
console.log(`prices: Rs ${Math.min(...rows.map((r) => r.rupees))}-${Math.max(...rows.map((r) => r.rupees))}`);
console.log(`sql: supabase/migrations/0016_catalogue_50.sql`);

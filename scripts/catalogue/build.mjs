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
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { SPECS, TEMPLATES, EXTRA, DROP, COLLECTIONS } from "./specs.mjs";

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
function rose(x, y, r, accent) {
  let s = `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r * 0.22)}" fill="none" stroke="${accent}" stroke-width="2.2"/>`;
  for (let i = 0; i < 3; i++) {
    const rr = r * (0.42 + i * 0.19);
    s += `<path d="M ${r2(x - rr)} ${r2(y)} a ${r2(rr)} ${r2(rr)} 0 1 1 ${r2(rr * 2)} 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x1 = x + Math.cos(a) * r * 0.82;
    const y1 = y + Math.sin(a) * r * 0.82;
    const x2 = x + Math.cos(a) * r * 1.02;
    const y2 = y + Math.sin(a) * r * 1.02;
    s += `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${INK_SOFT}" stroke-width="1.6"/>`;
  }
  return s;
}

/** A paisley (buta) drawn from two arcs and a hooked tail. */
function paisley(x, y, s, flip = 1) {
  const g = `translate(${x} ${y}) scale(${flip} 1)`;
  let out = `<g transform="${g}">`;
  out += `<path d="M 0 ${s} C ${-s * 0.75} ${s * 0.15}, ${-s * 0.55} ${-s * 0.85}, ${s * 0.12} ${-s * 0.8} C ${s * 0.8} ${-s * 0.75}, ${s * 0.72} ${s * 0.1}, ${s * 0.1} ${s * 0.2} C ${-s * 0.25} ${s * 0.26}, ${-s * 0.2} ${s * 0.55}, 0 ${s}" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
  out += `<path d="M ${s * 0.06} ${-s * 0.42} C ${-s * 0.25} ${-s * 0.3}, ${-s * 0.22} ${s * 0.05}, ${s * 0.08} ${-s * 0.02}" fill="none" stroke="${INK_SOFT}" stroke-width="1.8"/>`;
  for (let i = 0; i < 3; i++) {
    out += `<circle cx="${r2(-s * 0.08 + i * s * 0.14)}" cy="${r2(-s * 0.18 + i * s * 0.1)}" r="${r2(s * 0.045)}" fill="${GOLD}" opacity="0.8"/>`;
  }
  out += `</g>`;
  return out;
}

/** Lotus / generic petal rosette. */
function lotus(x, y, r) {
  let s = "";
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = x + Math.cos(a) * r * 0.55;
    const py = y + Math.sin(a) * r * 0.55;
    s += `<path d="M ${r2(px)} ${r2(py)} q ${r2(Math.cos(a - 0.6) * r * 0.5)} ${r2(Math.sin(a - 0.6) * r * 0.5)} ${r2(Math.cos(a) * r * 0.5)} ${r2(Math.sin(a) * r * 0.5)} q ${r2(Math.cos(a + 0.6) * r * 0.5 - Math.cos(a) * r * 0.5)} ${r2(Math.sin(a + 0.6) * r * 0.5 - Math.sin(a) * r * 0.5)} 0 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
  }
  s += `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r * 0.18)}" fill="${GOLD}" opacity="0.85"/>`;
  return s;
}

/** Simplified peacock: body, fan of tail feathers with eyes. */
function peacock(x, y, s) {
  let out = `<g transform="translate(${x} ${y})">`;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.9 + (i / 6) * Math.PI * 0.8;
    const ex = Math.cos(a) * s * 1.15;
    const ey = Math.sin(a) * s * 1.15;
    out += `<line x1="0" y1="0" x2="${r2(ex)}" y2="${r2(ey)}" stroke="${INK}" stroke-width="1.8"/>`;
    out += `<circle cx="${r2(ex)}" cy="${r2(ey)}" r="${r2(s * 0.11)}" fill="none" stroke="${GOLD}" stroke-width="2"/>`;
    out += `<circle cx="${r2(ex)}" cy="${r2(ey)}" r="${r2(s * 0.04)}" fill="${INK_SOFT}"/>`;
  }
  out += `<path d="M 0 ${r2(s * 0.1)} q ${r2(s * 0.12)} ${r2(s * 0.5)} ${r2(s * 0.42)} ${r2(s * 0.55)} q ${r2(-s * 0.2)} ${r2(s * 0.22)} ${r2(-s * 0.5)} ${r2(s * 0.06)} z" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
  out += `<circle cx="${r2(-s * 0.16)}" cy="${r2(-s * 0.02)}" r="${r2(s * 0.14)}" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
  out += `<path d="M ${r2(-s * 0.3)} ${r2(-s * 0.04)} l ${r2(-s * 0.16)} ${r2(s * 0.03)} l ${r2(s * 0.14)} ${r2(s * 0.07)}" fill="none" stroke="${GOLD}" stroke-width="2.2"/>`;
  out += `</g>`;
  return out;
}

/** Scalloped edge along a horizontal run. */
function scallops(x, y, w, n, h, accent = INK) {
  let s = "";
  const step = w / n;
  for (let i = 0; i < n; i++) {
    s += `<path d="M ${r2(x + i * step)} ${r2(y)} a ${r2(step / 2)} ${r2(h)} 0 0 0 ${r2(step)} 0" fill="none" stroke="${accent}" stroke-width="2"/>`;
  }
  return s;
}

/** Leaf-and-vine meander used inside panels and sleeves. */
function vine(x, y, w, h, turns, accent = INK) {
  let s = "";
  const dx = w / turns;
  for (let i = 0; i < turns; i++) {
    const px = x + i * dx;
    s += `<path d="M ${r2(px)} ${r2(y + h)} C ${r2(px + dx * 0.2)} ${r2(y + h * 0.55)}, ${r2(px + dx * 0.8)} ${r2(y + h * 0.45)}, ${r2(px + dx)} ${r2(y)}" fill="none" stroke="${accent}" stroke-width="2.2"/>`;
    s += `<path d="M ${r2(px + dx * 0.35)} ${r2(y + h * 0.68)} q ${r2(dx * 0.12)} ${r2(-h * 0.14)} ${r2(dx * 0.26)} ${r2(-h * 0.02)} q ${r2(-dx * 0.1)} ${r2(h * 0.12)} ${r2(-dx * 0.26)} ${r2(h * 0.02)}" fill="none" stroke="${accent}" stroke-width="1.6"/>`;
    s += `<path d="M ${r2(px + dx * 0.62)} ${r2(y + h * 0.38)} q ${r2(dx * 0.12)} ${r2(-h * 0.14)} ${r2(dx * 0.26)} ${r2(-h * 0.02)} q ${r2(-dx * 0.1)} ${r2(h * 0.12)} ${r2(-dx * 0.26)} ${r2(h * 0.02)}" fill="none" stroke="${accent}" stroke-width="1.6"/>`;
  }
  return s;
}

/** Lattice ("jaal") with a flower at each node. */
function jaal(x, y, w, h, cols, rows) {
  let s = "";
  const dx = w / cols;
  const dy = h / rows;
  for (let i = 0; i <= cols; i++) s += `<line x1="${r2(x + i * dx)}" y1="${y}" x2="${r2(x + i * dx + dx * 0.5)}" y2="${r2(y + h)}" stroke="${INK_SOFT}" stroke-width="1.3"/>`;
  for (let j = 0; j <= rows; j++) s += `<line x1="${x}" y1="${r2(y + j * dy)}" x2="${r2(x + w)}" y2="${r2(y + j * dy)}" stroke="${INK_SOFT}" stroke-width="1.3"/>`;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      if ((i + j) % 2) continue;
      s += lotus(x + (i + 0.5) * dx, y + (j + 0.5) * dy, Math.min(dx, dy) * 0.3);
    }
  }
  return s;
}

/* ── per-component sheet drawings ───────────────────────────────────────── */

const motifFor = (spec) => {
  const m = spec.motif;
  if (m === "peacock") return (x, y, r) => peacock(x, y, r);
  if (m === "paisley" || m === "mughal" || m === "traditional") return (x, y, r) => paisley(x, y, r * 1.5);
  if (m === "geometric" || m === "cutwork") return (x, y, r) => lotus(x, y, r * 0.9);
  return (x, y, r) => rose(x, y, r);
};

/** The outline of the garment piece, so a sheet reads as a working drawing. */
function garmentOutline(type, W, H) {
  const m = 60;
  switch (type) {
    case "front-panel":
      return `<path d="M ${m} ${m} L ${W - m} ${m} L ${W - m} ${H - m} L ${m} ${H - m} Z" fill="none" stroke="${INK}" stroke-width="3"/><path d="M ${W / 2} ${m} L ${W / 2} ${H - m}" stroke="${INK_SOFT}" stroke-width="1.6" stroke-dasharray="10 10"/>`;
    case "left-front":
      return `<path d="M ${m} ${m} L ${W - m} ${m} L ${W - m} ${H - m} L ${m} ${H - m} Z" fill="none" stroke="${INK}" stroke-width="3"/><path d="M ${W - m} ${m} L ${W - m} ${H - m}" stroke="${GOLD}" stroke-width="2.4"/>`;
    case "right-front":
      return `<path d="M ${m} ${m} L ${W - m} ${m} L ${W - m} ${H - m} L ${m} ${H - m} Z" fill="none" stroke="${INK}" stroke-width="3"/><path d="M ${m} ${m} L ${m} ${H - m}" stroke="${GOLD}" stroke-width="2.4"/>`;
    case "back-panel":
      return `<path d="M ${m} ${m} L ${W - m} ${m} L ${W - m} ${H - m} L ${m} ${H - m} Z" fill="none" stroke="${INK}" stroke-width="3"/>`;
    case "neckline":
    case "back-neckline":
      return `<path d="M ${m} ${H * 0.22} Q ${W / 2} ${type === "neckline" ? H * 0.72 : H * 0.84} ${W - m} ${H * 0.22}" fill="none" stroke="${INK}" stroke-width="3.4"/><path d="M ${m} ${H * 0.22 - 26} Q ${W / 2} ${(type === "neckline" ? H * 0.72 : H * 0.84) - 26} ${W - m} ${H * 0.22 - 26}" fill="none" stroke="${GOLD}" stroke-width="2.2"/>`;
    case "sleeve-left":
    case "sleeve-right":
      return `<path d="M ${W * 0.16} ${m} L ${W * 0.84} ${m} L ${W * 0.92} ${H - m} L ${W * 0.08} ${H - m} Z" fill="none" stroke="${INK}" stroke-width="3"/>`;
    case "cuff":
    case "sleeve-border":
    case "hem-band":
    case "border":
    case "border-left":
    case "border-right":
    case "border-top":
    case "border-bottom":
    case "waistband":
    case "daman":
      return `<rect x="${m}" y="${H * 0.3}" width="${W - m * 2}" height="${H * 0.4}" fill="none" stroke="${INK}" stroke-width="3"/>`;
    case "collar":
      return `<path d="M ${m} ${H * 0.62} Q ${W / 2} ${H * 0.2} ${W - m} ${H * 0.62}" fill="none" stroke="${INK}" stroke-width="3.4"/><path d="M ${m} ${H * 0.62 + 40} Q ${W / 2} ${H * 0.2 + 40} ${W - m} ${H * 0.62 + 40}" fill="none" stroke="${INK}" stroke-width="3.4"/>`;
    case "button-panel":
      return `<rect x="${W * 0.36}" y="${m}" width="${W * 0.28}" height="${H - m * 2}" fill="none" stroke="${INK}" stroke-width="3"/>`;
    case "kali-a":
    case "kali-b":
      return `<path d="M ${W * 0.34} ${m} L ${W * 0.66} ${m} L ${W - m} ${H - m} L ${m} ${H - m} Z" fill="none" stroke="${INK}" stroke-width="3"/>`;
    case "central":
    case "pallu":
    case "jaal":
    case "yoke":
    case "back-yoke":
      return `<rect x="${m}" y="${m}" width="${W - m * 2}" height="${H - m * 2}" fill="none" stroke="${INK}" stroke-width="3"/>`;
    default:
      return `<circle cx="${W / 2}" cy="${H / 2}" r="${Math.min(W, H) * 0.38}" fill="none" stroke="${INK_SOFT}" stroke-width="2" stroke-dasharray="12 12"/>`;
  }
}

function sheetSvg(spec, component, W, H) {
  const draw = motifFor(spec);
  const accent = spec.work === "sequins" || spec.work === "beads" ? GOLD : INK;
  let body = garmentOutline(component.t, W, H);

  const band = (y, h, n, small = 0.55) => {
    body += scallops(70, y + h, W - 140, n, h * 0.42);
    for (let i = 0; i < n; i++) {
      const cx = 70 + (W - 140) * ((i + 0.5) / n);
      body += draw(cx, y + h * 0.55, Math.min(h * small, (W - 140) / n) * 0.5);
    }
  };

  switch (component.t) {
    case "front-panel":
    case "left-front":
    case "right-front":
    case "back-panel":
    case "kali-a":
    case "kali-b":
    case "back-yoke":
    case "yoke": {
      const cols = component.t === "kali-a" ? 3 : component.t === "kali-b" ? 4 : 3;
      const rows = 5;
      body += vine(120, 140, W - 240, H - 320, 4);
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const cx = 150 + i * ((W - 300) / (cols - 1 || 1));
          const cy = 190 + j * ((H - 380) / (rows - 1));
          body += draw(cx, cy, component.t.startsWith("kali") ? 34 : 42);
        }
      }
      body += scallops(70, H - 110, W - 140, 12, 34, GOLD);
      break;
    }
    case "neckline":
    case "back-neckline": {
      body += scallops(70, H * 0.2, W - 140, 14, 40, GOLD);
      for (let i = 0; i < 7; i++) {
        body += draw(110 + i * ((W - 220) / 6), H * (component.t === "neckline" ? 0.46 : 0.55) + Math.sin(i) * 26, 30);
      }
      break;
    }
    case "sleeve-left":
    case "sleeve-right": {
      body += vine(140, 140, W - 280, H - 300, 3);
      for (let i = 0; i < 4; i++) body += draw(220 + (i % 2) * (W - 440), 200 + i * ((H - 380) / 3), 34);
      band(H - 190, 90, 8, 0.8);
      break;
    }
    case "cuff":
    case "sleeve-border":
    case "daman":
    case "hem-band":
    case "border":
    case "border-left":
    case "border-right":
    case "border-top":
    case "border-bottom":
    case "waistband": {
      band(H * 0.3, H * 0.4, component.t === "waistband" ? 12 : 10, 0.62);
      if (component.t === "waistband") {
        for (let i = 0; i < 24; i++) body += `<line x1="${r2(80 + i * ((W - 160) / 23))}" y1="${H * 0.3}" x2="${r2(80 + i * ((W - 160) / 23))}" y2="${r2(H * 0.7)}" stroke="${INK_SOFT}" stroke-width="1"/>`;
      }
      break;
    }
    case "collar": {
      for (let i = 0; i < 6; i++) body += paisley(150 + i * ((W - 300) / 5), H * 0.44, 26);
      break;
    }
    case "button-panel": {
      for (let i = 0; i < 6; i++) body += draw(W / 2, 150 + i * ((H - 300) / 5), 30);
      break;
    }
    case "central":
    case "pallu": {
      body += draw(W / 2, H / 2, 120);
      body += jaal(120, 120, W - 240, H - 240, 6, 6);
      body += scallops(70, H - 90, W - 140, 16, 34, GOLD);
      break;
    }
    case "jaal": {
      body += jaal(110, 110, W - 220, H - 220, 7, 7);
      break;
    }
    case "motif":
    case "buta": {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        body += draw(W / 2 + Math.cos(a) * 190, H / 2 + Math.sin(a) * 190, 34);
      }
      body += draw(W / 2, H / 2, 90);
      break;
    }
    default:
      body += draw(W / 2, H / 2, 80);
  }

  const wide = ["cuff", "sleeve-border", "daman", "hem-band", "border", "border-left", "border-right", "border-top", "border-bottom", "waistband"].includes(component.t);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="${PAPER}"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" fill="none" stroke="${GOLD}" stroke-width="1.2" opacity="0.55"/>
  <g stroke-linecap="round" stroke-linejoin="round">${body}</g>
  <text x="${W / 2}" y="${H - 22}" text-anchor="middle" font-family="Georgia, serif" font-size="18" fill="${INK_SOFT}">${spec.code} · ${component.label.toUpperCase()}</text>
  <text x="24" y="40" font-family="Georgia, serif" font-size="15" fill="${GOLD}">${wide ? "BORDER SHEET" : "KHAKA SHEET"}</text>
</svg>`;
}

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

  for (const [i, component] of components.entries()) {
    const wide = wideTypes.includes(component.t);
    const W = wide ? 1400 : 1000;
    const H = wide ? 620 : 1000;
    const file = `${slug}-khaka-${String(i + 1).padStart(2, "0")}-${component.t}.png`;
    await sharp(Buffer.from(sheetSvg(spec, component, W, H)))
      .png({ compressionLevel: 9 })
      .toFile(path.join(dir, file));
    media.push({
      kind: "pattern",
      path: `/catalogue/v2/${slug}/${file}`,
      width: W,
      height: H,
      sort: i + 1,
      label: component.label,
      reference: `${spec.code}-P${String(i + 1).padStart(2, "0")}`,
      note: "Concept khaka sheet — awaiting atelier verification",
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
  case when n.type in ('cuff','sleeve-border','daman','hem-band','border','border-left','border-right','border-top','border-bottom','waistband') then 620 else 1000 end,
  n.n, false, n.label,
  n.code || '-P' || lpad(n.n::text, 2, '0'),
  'Concept khaka sheet — awaiting atelier verification'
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

/**
 * Offline snapshot of the seeded catalogue.
 *
 * Why this exists: this preview sandbox has no outbound access to Supabase, so
 * server-rendered queries can't reach the live database *from here*. Deployed on
 * Vercel they can, and the live data is used automatically. When the live read
 * fails we fall back to this snapshot and the UI shows an honest banner — a
 * broken page would be worse, but silently faking live data would be dishonest.
 *
 * Source of truth is still supabase/seed.sql. Keep this in step with it.
 */
import type { Artisan, Category, Design } from "./types";

export const P = {
  brd: "/catalogue/brd-1001.jpg",
  sar3: "/catalogue/sar-1003.jpg",
  sar4: "/catalogue/sar-1004.jpg",
  blo: "/catalogue/blo-1005.jpg",
  shr: "/catalogue/shr-1007.jpg",
  sut: "/catalogue/sut-1009.jpg",
};

const media = (id: string, path: string, color: string, alt: string) => ({
  id,
  kind: "photo" as const,
  storage_path: path,
  dominant_color: color,
  alt_text: alt,
  width: 900,
  height: 1125,
  is_cover: true,
  sort: 0,
});


/** Non-cover pattern rows — a mirror of the live design_media rows (label/reference/note). */
const pattern = (
  id: string,
  path: string,
  label: string,
  reference: string,
  note: string,
  sort: number,
) => ({
  id,
  kind: "pattern" as const,
  storage_path: path,
  dominant_color: null,
  alt_text: `${label} — ${reference}`,
  width: 640,
  height: 640,
  is_cover: false,
  sort,
  label,
  reference,
  note,
});

const patternsFor = (slug: string, rows: [string, string, string][]) =>
  rows.map(([label, reference, note], index) =>
    pattern(`p-${slug}-${index + 1}`, `/catalogue/patterns/${slug}-p${index + 1}.jpg`, label, reference, note, index + 1),
  );

export const demoDesigns: Design[] = [
  {
    id: "demo-1001",
    code: "KM-BRD-1001",
    title: "Bridal Lehenga Full Set",
    slug: "bridal-lehenga-full-set",
    description:
      "Full lehenga khaka set: blouse back, sleeve, kali borders and dupatta corner. Hand-drawn on khaka paper.",
    garment_type: "lehenga",
    motif_style: "mughal",
    placement: "full-dress",
    work_type: "zari",
    size_inches: 42,
    width_in: 42,
    height_in: 38,
    lead_time_days: 21,
    price_min_paise: 48500,
    price_max_paise: 48500,
    is_premium: true,
    is_trending: true,
    is_published: true,
    view_count: 1840,
    like_count: 214,
    published_at: "2026-12-20T10:00:00Z",
    design_media: [media("m1", P.brd, "#7A2333", "Bridal lehenga with dense gold zari and stone embroidery")],
  },
  {
    id: "demo-1002",
    code: "KM-BRD-1002",
    title: "Heavy Bridal Neckline",
    slug: "heavy-bridal-neckline",
    description: "Deep U neckline with zari and stone work, matching sleeve buti included.",
    garment_type: "bridal-set",
    motif_style: "traditional",
    placement: "neck",
    work_type: "stone",
    size_inches: 12,
    width_in: 10,
    height_in: 8,
    lead_time_days: 14,
    price_min_paise: 46500,
    price_max_paise: 46500,
    is_premium: true,
    is_trending: true,
    is_published: true,
    view_count: 1420,
    like_count: 180,
    published_at: "2026-12-19T10:00:00Z",
    design_media: [],
  },
  {
    id: "demo-1003",
    code: "KM-SAR-1003",
    title: "Saree Pallu Peacock",
    slug: "saree-pallu-peacock",
    description: "Peacock motif pallu with zari outline and sequins fill. Ideal for silk sarees.",
    garment_type: "saree",
    motif_style: "peacock",
    placement: "pallu",
    work_type: "sequins",
    size_inches: 30,
    width_in: 26,
    height_in: 30,
    lead_time_days: 12,
    price_min_paise: 42000,
    price_max_paise: 42000,
    is_premium: false,
    is_trending: true,
    is_published: true,
    view_count: 1290,
    like_count: 164,
    published_at: "2026-12-18T10:00:00Z",
    design_media: [media("m2", P.sar3, "#1F5C5A", "Peacock motif saree pallu in gold zari and sequins")],
  },
  {
    id: "demo-1004",
    code: "KM-SAR-1004",
    title: "Saree Border Floral",
    slug: "saree-border-floral",
    description:
      "Running floral border, repeatable to any length. Supplied as a tracing with repeat markers.",
    garment_type: "saree",
    motif_style: "floral",
    placement: "border",
    work_type: "zari",
    size_inches: 36,
    width_in: 4,
    height_in: 36,
    lead_time_days: 7,
    price_min_paise: 31500,
    price_max_paise: 31500,
    is_premium: false,
    is_trending: false,
    is_published: true,
    view_count: 640,
    like_count: 52,
    published_at: "2026-12-17T10:00:00Z",
    design_media: [media("m3", P.sar4, "#8C2A4A", "Running floral saree border in gold zari on magenta silk")],
  },
  {
    id: "demo-1005",
    code: "KM-BLO-1005",
    title: "Aari Blouse Back",
    slug: "aari-blouse-back",
    description: "Aari work blouse back with mango motifs and bead highlights.",
    garment_type: "blouse",
    motif_style: "traditional",
    placement: "back",
    work_type: "aari",
    size_inches: 14,
    width_in: 12,
    height_in: 13,
    lead_time_days: 10,
    price_min_paise: 41500,
    price_max_paise: 41500,
    is_premium: false,
    is_trending: true,
    is_published: true,
    view_count: 980,
    like_count: 121,
    published_at: "2026-12-16T10:00:00Z",
    design_media: [media("m4", P.blo, "#1F5137", "Aari blouse back with mango motifs, beads and kundan")],
  },
  {
    id: "demo-1006",
    code: "KM-BLO-1006",
    title: "Simple Sleeve Buti",
    slug: "simple-sleeve-buti",
    description: "Light sleeve buti set, quick turnaround, good for daily-wear blouses.",
    garment_type: "blouse",
    motif_style: "floral",
    placement: "sleeve",
    work_type: "thread",
    size_inches: 10,
    width_in: 6,
    height_in: 9,
    lead_time_days: 5,
    price_min_paise: 26500,
    price_max_paise: 26500,
    is_premium: false,
    is_trending: false,
    is_published: true,
    view_count: 410,
    like_count: 38,
    published_at: "2026-12-15T10:00:00Z",
    design_media: [],
  },
  {
    id: "demo-1007",
    code: "KM-SHR-1007",
    title: "Sherwani Yoke Mughal",
    slug: "sherwani-yoke-mughal",
    description: "Mughal jaal yoke with zari and dabka, front placket border included.",
    garment_type: "sherwani",
    motif_style: "mughal",
    placement: "yoke",
    work_type: "zari",
    size_inches: 20,
    width_in: 18,
    height_in: 12,
    lead_time_days: 18,
    price_min_paise: 42000,
    price_max_paise: 42000,
    is_premium: true,
    is_trending: false,
    is_published: true,
    view_count: 760,
    like_count: 96,
    published_at: "2026-12-14T10:00:00Z",
    design_media: [media("m5", P.shr, "#E8DCC8", "Ivory sherwani yoke with antique gold Mughal jaal")],
  },
  {
    id: "demo-1008",
    code: "KM-DUP-1008",
    title: "Dupatta Corner Paisley",
    slug: "dupatta-corner-paisley",
    description: "Single-corner paisley with cutwork edge, mirrored for both corners.",
    garment_type: "dupatta",
    motif_style: "paisley",
    placement: "dupatta-corner",
    work_type: "cutwork",
    size_inches: 16,
    width_in: 14,
    height_in: 14,
    lead_time_days: 9,
    price_min_paise: 28500,
    price_max_paise: 28500,
    is_premium: false,
    is_trending: false,
    is_published: true,
    view_count: 520,
    like_count: 44,
    published_at: "2026-12-13T10:00:00Z",
    design_media: [],
  },
  {
    id: "demo-1009",
    code: "KM-SUT-1009",
    title: "Suit Neck Arabic",
    slug: "suit-neck-arabic",
    description: "Arabic-style neckline with fine zari, works on georgette and chiffon.",
    garment_type: "suit",
    motif_style: "arabic",
    placement: "neck",
    work_type: "sequins",
    size_inches: 9,
    width_in: 8,
    height_in: 6,
    lead_time_days: 6,
    price_min_paise: 20500,
    price_max_paise: 20500,
    is_premium: false,
    is_trending: true,
    is_published: true,
    view_count: 1130,
    like_count: 142,
    published_at: "2026-12-12T10:00:00Z",
    design_media: [media("m6", P.sut, "#E9D8D0", "Georgette suit neckline with fine gold sequin arabic work")],
  },
  {
    id: "demo-1010",
    code: "KM-KUR-1010",
    title: "Kurta Yoke Geometric",
    slug: "kurta-yoke-geometric",
    description: "Modern geometric yoke in thread and mirror work for kurtas.",
    garment_type: "kurta",
    motif_style: "geometric",
    placement: "yoke",
    work_type: "mirror",
    size_inches: 15,
    width_in: 14,
    height_in: 9,
    lead_time_days: 8,
    price_min_paise: 21000,
    price_max_paise: 21000,
    is_premium: false,
    is_trending: false,
    is_published: true,
    view_count: 380,
    like_count: 27,
    published_at: "2026-12-11T10:00:00Z",
    design_media: [],
  },
  {
    id: "demo-1011",
    code: "KM-FAN-1011",
    title: "Fancy Dress Calligraphy",
    slug: "fancy-dress-calligraphy",
    description: "Calligraphy-inspired centre panel, customisable text, bead outline.",
    garment_type: "fancy-dress",
    motif_style: "calligraphy",
    placement: "full-dress",
    work_type: "beads",
    size_inches: 24,
    width_in: 20,
    height_in: 22,
    lead_time_days: 15,
    price_min_paise: 42000,
    price_max_paise: 42000,
    is_premium: true,
    is_trending: false,
    is_published: true,
    view_count: 450,
    like_count: 51,
    published_at: "2026-12-10T10:00:00Z",
    design_media: [],
  },
  {
    id: "demo-1012",
    code: "KM-BOU-1012",
    title: "Boutique Collection Mix",
    slug: "boutique-collection-mix",
    description:
      "Six-design sampler pack for boutique collections — mix of border, buti and neck designs.",
    garment_type: "boutique-collection",
    motif_style: "mixed",
    placement: "border",
    work_type: "mixed",
    size_inches: 8,
    width_in: 8,
    height_in: 6,
    lead_time_days: 10,
    price_min_paise: 41000,
    price_max_paise: 41000,
    is_premium: false,
    is_trending: false,
    is_published: true,
    view_count: 290,
    like_count: 19,
    published_at: "2026-12-09T10:00:00Z",
    design_media: [],
  },
];

const TAXONOMY: [string, Category["kind"], string, number][] = [
  ["saree", "garment", "Saree", 10],
  ["lehenga", "garment", "Lehenga", 20],
  ["suit", "garment", "Suit", 30],
  ["sherwani", "garment", "Sherwani", 40],
  ["blouse", "garment", "Blouse", 50],
  ["dupatta", "garment", "Dupatta", 60],
  ["bridal-set", "garment", "Bridal Set", 70],
  ["kurta", "garment", "Kurta", 80],
  ["fancy-dress", "garment", "Fancy Dress", 90],
  ["boutique-collection", "garment", "Boutique Collection", 100],
  ["floral", "motif", "Floral", 10],
  ["arabic", "motif", "Arabic", 20],
  ["mughal", "motif", "Mughal", 30],
  ["geometric", "motif", "Geometric", 40],
  ["paisley", "motif", "Paisley", 50],
  ["peacock", "motif", "Peacock", 60],
  ["cutwork", "motif", "Cutwork", 70],
  ["traditional", "motif", "Traditional", 80],
  ["modern", "motif", "Modern", 90],
  ["calligraphy", "motif", "Calligraphy", 100],
  ["neck", "placement", "Neck Design", 10],
  ["sleeve", "placement", "Sleeve Design", 20],
  ["border", "placement", "Border Design", 30],
  ["pallu", "placement", "Pallu Design", 40],
  ["back", "placement", "Back Design", 50],
  ["yoke", "placement", "Yoke Design", 60],
  ["full-dress", "placement", "Full Dress", 70],
  ["dupatta-corner", "placement", "Dupatta Corner", 80],
  ["zari", "work", "Zari Work", 10],
  ["aari", "work", "Aari Work", 20],
  ["thread", "work", "Thread Work", 30],
  ["sequins", "work", "Sequins", 40],
  ["beads", "work", "Beads", 50],
  ["stone", "work", "Stone Work", 60],
  ["mirror", "work", "Mirror Work", 70],
  ["mixed", "work", "Mixed Work", 80],
  ["machine", "work", "Machine Embroidery", 90],
  ["bridal", "occasion", "Bridal", 10],
  ["festival", "occasion", "Festival", 20],
  ["party", "occasion", "Party", 30],
  ["casual", "occasion", "Casual", 40],
  ["seasonal", "occasion", "Seasonal", 50],
];

export const demoCategories: Category[] = TAXONOMY.map(([slug, kind, name, sort]) => ({
  id: `${kind}-${slug}`,
  slug,
  kind,
  name_en: name,
  name_hi: null,
  sort,
}));

export const demoArtisan: Artisan = {
  id: "demo-artisan",
  slug: "khaka-master",
  display_name: "Khaka Master",
  city: "Surat",
  state: "Gujarat",
  about:
    "Hand-drawn khaka tracing and zari-aari embroidery work for bridal and boutique collections. Pan-India delivery.",
  whatsapp: "919068397010",
  phone: "919068397010",
  advance_percent: 50,
  accepting_orders: true,
  rating_avg: 4.9,
  rating_count: 38,
};

/** Occasion membership used by the demo filter (mirrors the seed's join inserts). */
export const demoOccasions: Record<string, string[]> = {
  "demo-1001": ["bridal"],
  "demo-1002": ["bridal"],
  "demo-1007": ["bridal"],
  "demo-1003": ["festival"],
  "demo-1009": ["festival"],
  "demo-1008": ["festival"],
  "demo-1005": ["party"],
  "demo-1011": ["party"],
  "demo-1012": ["seasonal"],
};

/* ── service model (mirrors migration 0005's backfill) ───────────────────── */
const SERVICE_META: Record<string, Partial<Design>> = {
  "KM-BRD-1001": { service_scope: "both", pricing_mode: "fixed", fixed_price_paise: 48500, complexity: "bridal" },
  "KM-BRD-1002": { service_scope: "both", pricing_mode: "fixed", fixed_price_paise: 46500, complexity: "bridal" },
  "KM-SAR-1003": { service_scope: "physical", pricing_mode: "fixed", fixed_price_paise: 42000, complexity: "intricate" },
  "KM-SAR-1004": { service_scope: "both", pricing_mode: "fixed", fixed_price_paise: 31500, complexity: "medium", file_formats: ["pdf", "jpg"] },
  "KM-BLO-1005": { service_scope: "physical", pricing_mode: "fixed", fixed_price_paise: 41500, complexity: "intricate" },
  "KM-BLO-1006": { service_scope: "both", pricing_mode: "fixed", fixed_price_paise: 26500, complexity: "medium" },
  "KM-SHR-1007": { service_scope: "physical", pricing_mode: "fixed", fixed_price_paise: 42000, complexity: "intricate" },
  "KM-DUP-1008": { service_scope: "both", pricing_mode: "fixed", fixed_price_paise: 28500, complexity: "medium", file_formats: ["pdf", "jpg"] },
  "KM-SUT-1009": { service_scope: "digital", pricing_mode: "fixed", fixed_price_paise: 20500, complexity: "simple", file_formats: ["pdf", "png"] },
  "KM-KUR-1010": { service_scope: "both", pricing_mode: "fixed", fixed_price_paise: 21000, complexity: "simple", file_formats: ["pdf"] },
  "KM-FAN-1011": { service_scope: "physical", pricing_mode: "fixed", fixed_price_paise: 42000, complexity: "intricate" },
  "KM-BOU-1012": { service_scope: "physical", pricing_mode: "fixed", fixed_price_paise: 41000, complexity: "intricate" },
};

for (const design of demoDesigns) {
  Object.assign(design, { is_available: true, file_formats: [], ...SERVICE_META[design.code] });
}

/* ── admin console sample data (only ever shown behind the Preview banner) ── */
const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString();

export const demoCustomers = [
  { id: "demo-c1", full_name: "Ayesha Khan", email: "ayesha@example.com", phone: "+91 98110 22114", created_at: ago(96) },
  { id: "demo-c2", full_name: "Ritu Mehra", email: "ritu@example.com", phone: "+91 90045 88210", created_at: ago(64) },
  { id: "demo-c3", full_name: "Farah Siddiqui", email: "farah@example.com", phone: "+91 99303 71220", created_at: ago(28) },
  { id: "demo-c4", full_name: "Neha Agarwal", email: "neha@example.com", phone: "+91 88267 40019", created_at: ago(9) },
];

export const demoOrders = [
  {
    id: "demo-o1", order_no: "KM-O-1042", status: "work_in_progress", service_kind: "physical" as const,
    delivery_method: "courier" as const, total_paise: 4800000, paid_paise: 2400000, advance_paise: 2400000,
    created_at: ago(21), expected_delivery: ago(-9).slice(0, 10), tracking_no: null,
    customer_id: "demo-c1", customer_name: "Ayesha Khan", customer_phone: "+91 98110 22114",
    design_code: "KM-BRD-1001", design_title: "Bridal Lehenga Full Set",
  },
  {
    id: "demo-o2", order_no: "KM-O-1043", status: "shipped", service_kind: "physical" as const,
    delivery_method: "courier" as const, total_paise: 2200000, paid_paise: 2200000, advance_paise: 1100000,
    created_at: ago(35), expected_delivery: ago(-2).slice(0, 10), tracking_no: "DELH2844190221",
    customer_id: "demo-c2", customer_name: "Ritu Mehra", customer_phone: "+91 90045 88210",
    design_code: "KM-SAR-1003", design_title: "Saree Pallu Peacock",
  },
  {
    id: "demo-o3", order_no: "KM-O-1044", status: "delivered", service_kind: "digital" as const,
    delivery_method: "digital" as const, total_paise: 49900, paid_paise: 49900, advance_paise: 49900,
    created_at: ago(6), expected_delivery: ago(4).slice(0, 10), tracking_no: null,
    customer_id: "demo-c3", customer_name: "Farah Siddiqui", customer_phone: "+91 99303 71220",
    design_code: "KM-SUT-1009", design_title: "Suit Neck Arabic",
  },
];

export const demoQuotes = [
  {
    id: "demo-q1", version: 2, status: "sent", amount_paise: 6150000, advance_paise: 3000000,
    valid_until: ago(-6).slice(0, 10), created_at: ago(2),
    request_title: "Bridal lehenga — full set with dupatta", customer_name: "Ayesha Khan",
  },
  {
    id: "demo-q2", version: 1, status: "accepted", amount_paise: 2200000, advance_paise: 1100000,
    valid_until: ago(-12).slice(0, 10), created_at: ago(30),
    request_title: "Peacock pallu on Kanjivaram silk", customer_name: "Ritu Mehra",
  },
];

export const demoRequests = [
  { id: "demo-r1", title: "Bridal lehenga — full set with dupatta", customer_name: "Ayesha Khan", status: "submitted", created_at: ago(2) },
  { id: "demo-r2", title: "Blouse back — aari mango motifs", customer_name: "Neha Agarwal", status: "quoted", created_at: ago(5) },
  { id: "demo-r3", title: "Saree border repeat, 9 yards", customer_name: "Farah Siddiqui", status: "submitted", created_at: ago(8) },
];

export const demoMonthlyRevenue = [
  { label: "Jan", paise: 14500000 }, { label: "Feb", paise: 18200000 },
  { label: "Mar", paise: 16800000 }, { label: "Apr", paise: 22400000 },
  { label: "May", paise: 19800000 }, { label: "Jun", paise: 25600000 },
  { label: "Jul", paise: 21100000 }, { label: "Aug", paise: 28400000 },
  { label: "Sep", paise: 26200000 }, { label: "Oct", paise: 31800000 },
  { label: "Nov", paise: 29600000 }, { label: "Dec", paise: 24600000 },
];

/* ── batch 2: khaka tracing sheets + finished zari/zardozi work ───────────── */
type Batch2 = {
  code: string;
  title: string;
  description: string;
  garment_type: string;
  motif_style: string;
  placement: string;
  work_type: string;
  size_inches: number;
  width_in: number;
  height_in: number;
  lead_time_days: number;
  price_min_paise: number;
  price_max_paise: number;
  is_premium: boolean;
  is_trending: boolean;
  published_at: string;
  path: string;
  color: string;
  alt: string;
  service_scope: "digital" | "physical" | "both";
  pricing_mode: "fixed" | "quote";
  fixed_price_paise: number | null;
  complexity: "simple" | "medium" | "intricate" | "bridal";
  file_formats: string[];
};

const BATCH2: Batch2[] = [
  {
    code: "KM-KHK-1013", title: "Bridal Blouse Back Khaka",
    description:
      "Hand-drawn blouse back khaka with climbing rose vines and a scalloped hem border. Supplied as a print-ready PDF plus a JPG for phone reference, drawn to your neckline depth.",
    garment_type: "blouse", motif_style: "floral", placement: "back", work_type: "khaka",
    size_inches: 14, width_in: 12, height_in: 13, lead_time_days: 3,
    price_min_paise: 42000, price_max_paise: 42000, is_premium: true, is_trending: true,
    published_at: "2026-12-27T10:00:00Z", path: "/catalogue/khk-1013.jpg", color: "#EFE9DC",
    alt: "Bridal blouse back khaka drawn in blue ink on tracing paper with rose vines",
    service_scope: "digital", pricing_mode: "fixed", fixed_price_paise: 42000,
    complexity: "intricate", file_formats: ["pdf", "jpg"],
  },
  {
    code: "KM-KHK-1014", title: "Saree Pallu Peacock Khaka",
    description:
      "Full pallu composition: central peacock, jaal lattice, paisley corners and a double-line border. Drawn at 30 inches and supplied with repeat marks so it tiles to any pallu width.",
    garment_type: "saree", motif_style: "peacock", placement: "pallu", work_type: "khaka",
    size_inches: 30, width_in: 26, height_in: 30, lead_time_days: 4,
    price_min_paise: 42000, price_max_paise: 42000, is_premium: true, is_trending: false,
    published_at: "2026-12-27T09:00:00Z", path: "/catalogue/khk-1014.jpg", color: "#EDE7DA",
    alt: "Saree pallu khaka tracing with peacock, jaal lattice and paisley corners",
    service_scope: "digital", pricing_mode: "fixed", fixed_price_paise: 42000,
    complexity: "intricate", file_formats: ["pdf", "jpg"],
  },
  {
    code: "KM-KHK-1015", title: "Sleeve Buti Khaka Sheet",
    description:
      "A repeat sheet of small floral butis with diamond dots, laid out in an even grid. The cheapest way to get handwork onto sleeves, cuffs and small panels.",
    garment_type: "blouse", motif_style: "floral", placement: "sleeve", work_type: "khaka",
    size_inches: 10, width_in: 6, height_in: 9, lead_time_days: 2,
    price_min_paise: 20000, price_max_paise: 20000, is_premium: false, is_trending: true,
    published_at: "2026-12-27T08:00:00Z", path: "/catalogue/khk-1015.jpg", color: "#EFEAE0",
    alt: "Sleeve buti khaka sheet with a repeating grid of small floral motifs",
    service_scope: "digital", pricing_mode: "fixed", fixed_price_paise: 20000,
    complexity: "simple", file_formats: ["pdf", "png"],
  },
  {
    code: "KM-ZAR-1016", title: "Emerald Zari Blouse Back",
    description:
      "Dense gold zari floral vines on emerald silk, with kundan stones, sequins and a scalloped neckline border. Worked on your blouse; quoted once we see the fabric and size.",
    garment_type: "blouse", motif_style: "floral", placement: "back", work_type: "zari",
    size_inches: 14, width_in: 12, height_in: 13, lead_time_days: 12,
    price_min_paise: 43000, price_max_paise: 420000, is_premium: true, is_trending: true,
    published_at: "2026-12-26T10:00:00Z", path: "/catalogue/zar-1016.jpg", color: "#1C4A38",
    alt: "Emerald silk blouse back with dense gold zari florals, kundan and sequins",
    service_scope: "physical", pricing_mode: "quote", fixed_price_paise: null,
    complexity: "intricate", file_formats: [],
  },
  {
    code: "KM-ZRD-1017", title: "Zardozi Sherwani Yoke",
    description:
      "Antique gold dabka and zari jaal on ivory raw silk, raised metal work with bead highlights and a buti placket border. Traditional density, built to sit under a jacket.",
    garment_type: "sherwani", motif_style: "mughal", placement: "yoke", work_type: "mixed",
    size_inches: 20, width_in: 18, height_in: 12, lead_time_days: 18,
    price_min_paise: 47000, price_max_paise: 720000, is_premium: true, is_trending: false,
    published_at: "2026-12-26T09:00:00Z", path: "/catalogue/zrd-1017.jpg", color: "#E6DCC9",
    alt: "Ivory sherwani yoke with antique gold dabka zardozi jaal and bead work",
    service_scope: "physical", pricing_mode: "quote", fixed_price_paise: null,
    complexity: "bridal", file_formats: [],
  },
  {
    code: "KM-SAR-1018", title: "Wine Zari Jaal Saree Border",
    description:
      "Fine gold jaal lattice with floral repeats along a wine silk border, finished with double-line piping. Worked to the length you need, priced per metre after a fabric check.",
    garment_type: "saree", motif_style: "geometric", placement: "border", work_type: "zari",
    size_inches: 36, width_in: 4, height_in: 36, lead_time_days: 14,
    price_min_paise: 43000, price_max_paise: 380000, is_premium: false, is_trending: false,
    published_at: "2026-12-25T10:00:00Z", path: "/catalogue/sar-1018.jpg", color: "#5E1A2C",
    alt: "Wine silk saree border with fine gold zari jaal lattice and floral repeats",
    service_scope: "physical", pricing_mode: "quote", fixed_price_paise: null,
    complexity: "intricate", file_formats: [],
  },
];

demoDesigns.push(
  ...BATCH2.map((item, index) => ({
    id: `demo-20${13 + index}`,
    code: item.code,
    title: item.title,
    slug: item.code.toLowerCase(),
    description: item.description,
    garment_type: item.garment_type,
    motif_style: item.motif_style,
    placement: item.placement,
    work_type: item.work_type,
    size_inches: item.size_inches,
    width_in: item.width_in,
    height_in: item.height_in,
    lead_time_days: item.lead_time_days,
    price_min_paise: item.price_min_paise,
    price_max_paise: item.price_max_paise,
    is_premium: item.is_premium,
    is_trending: item.is_trending,
    is_published: true,
    view_count: 120 + index * 37,
    like_count: 14 + index * 5,
    published_at: item.published_at,
    service_scope: item.service_scope,
    pricing_mode: item.pricing_mode,
    fixed_price_paise: item.fixed_price_paise,
    complexity: item.complexity,
    file_formats: item.file_formats,
    is_available: true,
    // Demo mirror only: these three are the designs whose real pattern files ship
    // in public/catalogue/patterns, so the offline preview can show a verified set.
    patterns_verified: ["KM-KHK-1013", "KM-KHK-1014", "KM-ZAR-1016"].includes(item.code),
    design_media: [
      media(`b2-${index}`, item.path, item.color, item.alt),
      ...(item.code === "KM-KHK-1013"
        ? patternsFor("khk-1013", [
            ["Rose and buds", "KM-KHK-1013-P01", "Rose with bud tips, drawn where the neckline meets the shoulder."],
            ["Climbing vine", "KM-KHK-1013-P02", "The vine that carries the roses up the back panel."],
            ["Centre rose cluster", "KM-KHK-1013-P03", "Focal cluster sitting above the hem scallop."],
            ["Scalloped hem border", "KM-KHK-1013-P04", "Repeating scallop with a small flower in each arch."],
            ["Side vine", "KM-KHK-1013-P05", "Edge vine that turns the corner onto the side panel."],
          ])
        : []),
      ...(item.code === "KM-KHK-1014"
        ? patternsFor("khk-1014", [
            ["Peacock pair", "KM-KHK-1014-P01", "Twin peacocks framing the central urn, tails held in jaal."],
            ["Jaal lattice", "KM-KHK-1014-P02", "Background lattice — scale it to the pallu width."],
            ["Paisley corner", "KM-KHK-1014-P03", "Paisley corner that closes the composition."],
            ["Floral edge band", "KM-KHK-1014-P04", "Border band with a flower repeat along the pallu edge."],
          ])
        : []),
      ...(item.code === "KM-ZAR-1016"
        ? patternsFor("zar-1016", [
            ["Neckline scallop", "KM-ZAR-1016-P01", "Gold scallop with a kundan stone set in each arch."],
            ["Floral vine", "KM-ZAR-1016-P02", "Raised zari vine running across the back panel."],
            ["Shoulder spray", "KM-ZAR-1016-P03", "Floral spray worked onto the shoulder and sleeve head."],
          ])
        : []),
    ],
  })),
);

demoCategories.push({
  id: "work-khaka",
  slug: "khaka",
  kind: "work",
  name_en: "Khaka Design",
  name_hi: null,
  sort: 5,
});

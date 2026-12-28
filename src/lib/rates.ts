/**
 * The rate card — Model B pricing.
 *
 * Khaka Master sells two different things and they must never blur:
 *
 *   Model A — a ready-made design page: one price (₹200–₹500) for the finished
 *             design plus its complete khaka set. Lives in /designs. No calculator,
 *             no per-pattern charge.
 *   Model B — custom work for studios and boutiques: fresh CAD, hand-drawn khaka,
 *             a chosen paper grade, micro-pinning, artwork. Priced here, per piece,
 *             as an estimate that the atelier then confirms in writing.
 *
 * This module is pure: the database supplies the numbers, this decides what they
 * add up to. Nothing here reads the network, so the arithmetic the customer sees is
 * the arithmetic the tests cover.
 */

export type RateKind = "garment" | "paper" | "pinning" | "artwork";

export type RateRow = {
  id: string;
  kind: RateKind;
  code: string;
  label_en: string;
  label_hi: string | null;
  description_en: string | null;
  price_paise: number;
  min_paise: number | null;
  max_paise: number | null;
  sort: number;
  is_active: boolean;
  /** Seeded from the reference list and not yet approved by the atelier. */
  needs_review: boolean;
};

export type RateCard = {
  garments: RateRow[];
  papers: RateRow[];
  pinning: RateRow[];
  artwork: RateRow[];
  /** False until an admin has reviewed the seeded reference prices. */
  reviewed: boolean;
};

export type EstimateInput = {
  garmentCode: string;
  paperCode: string;
  pinningCode: string;
  artwork: boolean;
  quantity: number;
};

export type EstimateLine = {
  kind: RateKind;
  code: string;
  label: string;
  paise: number;
};

export type Estimate = {
  ok: boolean;
  error?: string;
  garment: RateRow | null;
  paper: RateRow | null;
  pinning: RateRow | null;
  artworkRow: RateRow | null;
  lines: EstimateLine[];
  quantity: number;
  perPiecePaise: number;
  totalPaise: number;
  /** Does the per-piece figure sit inside the admin's service floor/ceiling? */
  range: "ok" | "below-min" | "above-max";
  /** True when any chosen line still carries a reference price. */
  needsReview: boolean;
  whatsappMessage: string;
};

const MAX_QUANTITY = 500;

function pick(rows: RateRow[], code: string): RateRow | null {
  return rows.find((row) => row.code === code && row.is_active) ?? null;
}

/**
 * Add the chosen lines and multiply by quantity.
 *
 * Per piece = garment + paper + pinning + artwork. Total = per piece × quantity.
 * A garment's min/max bound the *per piece* figure, so a floor ("our minimum ticket
 * for a lehenga") and a ceiling ("above this we quote individually") both survive
 * without silently changing the number the customer was shown.
 */
export function estimate(card: RateCard, input: EstimateInput): Estimate {
  const quantity = Math.floor(Number(input.quantity) || 0);
  const empty: Estimate = {
    ok: false,
    garment: null,
    paper: null,
    pinning: null,
    artworkRow: null,
    lines: [],
    quantity,
    perPiecePaise: 0,
    totalPaise: 0,
    range: "ok",
    needsReview: false,
    whatsappMessage: "",
  };

  const garment = pick(card.garments, input.garmentCode);
  if (!garment) return { ...empty, error: "Choose a garment type to see an estimate." };

  if (quantity < 1 || quantity > MAX_QUANTITY) {
    return { ...empty, garment, error: `Quantity must be between 1 and ${MAX_QUANTITY}.` };
  }

  const paper = pick(card.papers, input.paperCode);
  if (!paper) return { ...empty, garment, error: "Choose a paper grade." };

  const pinning = pick(card.pinning, input.pinningCode);
  if (!pinning) return { ...empty, garment, error: "Choose a pinning option." };

  const artworkRow = input.artwork ? (card.artwork[0] ?? null) : null;
  if (input.artwork && !artworkRow) {
    return { ...empty, garment, paper, pinning, error: "Custom artwork is not available right now." };
  }

  const lines: EstimateLine[] = [
    { kind: "garment", code: garment.code, label: garment.label_en, paise: garment.price_paise },
    { kind: "paper", code: paper.code, label: paper.label_en, paise: paper.price_paise },
    { kind: "pinning", code: pinning.code, label: pinning.label_en, paise: pinning.price_paise },
  ];
  if (artworkRow) {
    lines.push({ kind: "artwork", code: artworkRow.code, label: artworkRow.label_en, paise: artworkRow.price_paise });
  }

  const perPiecePaise = lines.reduce((sum, line) => sum + Math.max(0, Math.round(line.paise)), 0);
  const totalPaise = perPiecePaise * quantity;

  const floor = garment.min_paise ?? null;
  const ceiling = garment.max_paise ?? null;
  const range: Estimate["range"] =
    floor !== null && perPiecePaise < floor
      ? "below-min"
      : ceiling !== null && perPiecePaise > ceiling
        ? "above-max"
        : "ok";

  const needsReview =
    !card.reviewed || [garment, paper, pinning, artworkRow].some((row) => Boolean(row?.needs_review));

  const result: Estimate = {
    ok: true,
    garment,
    paper,
    pinning,
    artworkRow,
    lines,
    quantity,
    perPiecePaise,
    totalPaise,
    range,
    needsReview,
    whatsappMessage: "",
  };

  result.whatsappMessage = estimateMessage(result);
  return result;
}

/** Rupees, no decimals — the way this trade talks about money. */
function rupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

/**
 * The WhatsApp text. Every choice the customer made, in the order they made it, so
 * the atelier can quote without asking a single question back.
 */
export function estimateMessage(e: Estimate): string {
  if (!e.ok || !e.garment || !e.paper || !e.pinning) return "";

  const rows = [
    "Khaka Master — rate estimate",
    "",
    `Garment: ${e.garment.label_en} — ${rupees(e.garment.price_paise)}`,
    `Paper: ${e.paper.label_en}${e.paper.price_paise ? ` — +${rupees(e.paper.price_paise)}` : " — included"}`,
    `Pinning: ${e.pinning.label_en}${e.pinning.price_paise ? ` — +${rupees(e.pinning.price_paise)}` : " — no extra charge"}`,
    `Custom artwork: ${e.artworkRow ? `yes — +${rupees(e.artworkRow.price_paise)}` : "no"}`,
    `Quantity: ${e.quantity}`,
    "",
    `Per piece: ${rupees(e.perPiecePaise)}`,
    `Estimated total: ${rupees(e.totalPaise)}`,
  ];

  if (e.range === "below-min") {
    rows.push("", "Note: below our minimum ticket for this garment — the studio will confirm.");
  }
  if (e.range === "above-max") {
    rows.push("", "Note: above the listed range — this will be quoted individually.");
  }
  if (e.needsReview) {
    rows.push("", "These are introductory reference rates; the studio will confirm the final price.");
  }

  rows.push("", "Please confirm availability and delivery.");
  return rows.join("\n");
}

/**
 * Fallback card for offline/demo mode and for the first paint. Mirrors the seeded
 * reference prices; the live values always come from the database.
 */
export const FALLBACK_RATE_CARD: RateCard = {
  garments: [
    ["lehenga", "Bridal Lehenga / Kali", "ब्राइडल लहंगा / कली", 45000, 45000, 180000],
    ["saree", "Saree Border & Pallu", "साड़ी बॉर्डर और पल्लू", 35000, 35000, 140000],
    ["suit", "Suit / Kurti Gala & Daman", "सूट / कुर्ती गला और दामन", 22000, 22000, 90000],
    ["sherwani", "Royal Sherwani Placket", "रॉयल शेरवानी प्लैकेट", 42000, 42000, 160000],
    ["dupatta", "Heavy Dupatta 4-Side Jaal", "हेवी दुपट्टा चारों तरफ जाल", 38000, 38000, 150000],
    ["sleeves", "Designer Sleeves / Bazu Pair", "डिज़ाइनर बाजू जोड़ी", 18000, 18000, 80000],
  ].map(([code, en, hi, price, min, max], index) => ({
    id: `garment-${code}`,
    kind: "garment" as const,
    code: code as string,
    label_en: en as string,
    label_hi: hi as string,
    description_en: null,
    price_paise: price as number,
    min_paise: min as number,
    max_paise: max as number,
    sort: index + 1,
    is_active: true,
    needs_review: true,
  })),
  papers: [
    ["single", "Single Butter Paper", "सिंगल बटर पेपर", 0],
    ["double", "Double Layer Paper", "डबल लेयर पेपर", 5000],
    ["canvas", "Three Layer Heavy Canvas", "थ्री लेयर हेवी कैनवास", 10000],
  ].map(([code, en, hi, price], index) => ({
    id: `paper-${code}`,
    kind: "paper" as const,
    code: code as string,
    label_en: en as string,
    label_hi: hi as string,
    description_en: null,
    price_paise: price as number,
    min_paise: null,
    max_paise: null,
    sort: index + 1,
    is_active: true,
    needs_review: true,
  })),
  pinning: [
    ["master", "Master pinning (micro-perforated)", "मास्टर पिनिंग", 5000],
    ["tracing", "Only tracing — no pinning", "सिर्फ़ ट्रेसिंग", 0],
  ].map(([code, en, hi, price], index) => ({
    id: `pinning-${code}`,
    kind: "pinning" as const,
    code: code as string,
    label_en: en as string,
    label_hi: hi as string,
    description_en: null,
    price_paise: price as number,
    min_paise: null,
    max_paise: null,
    sort: index + 1,
    is_active: true,
    needs_review: true,
  })),
  artwork: [
    {
      id: "artwork-fresh",
      kind: "artwork",
      code: "fresh-cad",
      label_en: "Royal custom artwork / fresh CAD concept",
      label_hi: "रॉयल कस्टम आर्टवर्क",
      description_en: null,
      price_paise: 12000,
      min_paise: null,
      max_paise: null,
      sort: 1,
      is_active: true,
      needs_review: true,
    },
  ],
  reviewed: false,
};

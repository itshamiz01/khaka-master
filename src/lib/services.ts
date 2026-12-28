/**
 * The four services Khaka Master actually sells — Model B.
 *
 * Ready-made designs (Model A) are a product with one price and a complete khaka
 * set. These services are the custom side of the studio: fresh CAD, hand-drawn
 * khaka, master pinning and paper choices, priced through the rate calculator and
 * confirmed by a written quotation.
 *
 * Everything here is a *fallback mirror* of the `services` / `service_features`
 * tables — the database is the source of truth and the admin edits it. Keeping the
 * mirror means the site still explains itself when the database is unreachable.
 *
 * On claims: a capability is listed as available. A numeric specification
 * (0.4 mm needle, GSM range, "50+ passes", resistance to oil) is only rendered once
 * the atelier has verified it for the actual production process — `is_claim` rows
 * stay hidden until `verified_at` is set. We do not inherit a competitor's numbers.
 */

export type ServiceFeature = {
  id: string;
  label_en: string;
  label_hi: string | null;
  note: string | null;
  sort: number;
  /** A measurable specification, not a capability. Hidden until verified. */
  is_claim: boolean;
  verified_at: string | null;
};

export type Service = {
  id: string;
  slug: string;
  name_en: string;
  name_hi: string | null;
  category_en: string;
  category_hi: string | null;
  tagline_en: string | null;
  description_en: string | null;
  description_hi: string | null;
  image_path: string | null;
  starting_price_paise: number | null;
  sort: number;
  is_published: boolean;
  features: ServiceFeature[];
};

const feature = (
  id: string,
  label_en: string,
  label_hi: string | null,
  sort: number,
  options: { is_claim?: boolean; verified?: boolean; note?: string | null } = {},
): ServiceFeature => ({
  id,
  label_en,
  label_hi,
  note: options.note ?? null,
  sort,
  is_claim: Boolean(options.is_claim),
  verified_at: options.verified ? "2026-12-28T00:00:00Z" : null,
});

export const FALLBACK_SERVICES: Service[] = [
  {
    id: "svc-cad",
    slug: "vector-cad-khaka",
    name_en: "Computer Vector CAD Khaka",
    name_hi: "कम्प्यूटर कैड वेक्टर ख़ाका",
    category_en: "Digital CAD design",
    category_hi: "डिजिटल कैड डिज़ाइन",
    tagline_en: "Precision first. Built to be produced, not just admired.",
    description_en:
      "High-precision digital vector embroidery designs created in professional CAD. Accurate measurements, true left-right symmetry and production-ready layouts for studios that cannot afford a misfit.",
    description_hi:
      "सटीक माप, बेहतरीन समरूपता और प्रोफेशनल एम्ब्रॉयडरी वर्क के लिए डिजिटल CAD तकनीक से तैयार किए गए ख़ाके।",
    image_path: null,
    starting_price_paise: null,
    sort: 1,
    is_published: true,
    features: [
      feature("cad-1", "Perfect left and right neckline symmetry", "बाएँ-दाएँ नेकलाइन में सटीक समरूपता", 1),
      feature("cad-2", "Accurate kali calculations", "कली की सटीक गणना", 2),
      feature("cad-3", "16, 24 and 32 kali lehenga layouts", "16, 24 और 32 कली लहंगा लेआउट", 3),
      feature("cad-4", "Scales XS to 5XL without distortion", "XS से 5XL तक बिना विकृति के स्केल", 4),
      feature("cad-5", "Measurements in exact centimetres", "सटीक सेंटीमीटर में माप", 5),
      feature("cad-6", "Production-ready vector output", "प्रोडक्शन-रेडी वेक्टर फ़ाइल", 6),
    ],
  },
  {
    id: "svc-hand",
    slug: "artisan-hand-drawn",
    name_en: "Artisan Hand-Drawn Khaka",
    name_hi: "हाथ का बारीक दस्तकारी ख़ाका",
    category_en: "Traditional handcrafted design",
    category_hi: "पारंपरिक हस्तशिल्प डिज़ाइन",
    tagline_en: "Drawn by hand, the way it has always been taught.",
    description_en:
      "Traditional hand-drawn embroidery patterns created by skilled karigars. Heritage motifs and detailed compositions, drawn at full scale on paper you can pin and trace.",
    description_hi:
      "पारंपरिक कला और अनुभवी कारीगरी से तैयार किए गए बारीक ख़ाके, जिनमें शाही मुगल और लखनऊवी डिज़ाइनों की खूबसूरती दिखाई देती है।",
    image_path: null,
    starting_price_paise: null,
    sort: 2,
    is_published: true,
    features: [
      feature("hand-1", "Traditional Mughal motifs", "पारंपरिक मुगल मोटिफ़", 1),
      feature("hand-2", "Lucknowi-inspired compositions", "लखनऊवी शैली की रचनाएँ", 2),
      feature("hand-3", "Custom calligraphy", "कस्टम कैलिग्राफ़ी", 3),
      feature("hand-4", "Monogram integration", "मोनोग्राम", 4),
      feature("hand-5", "Floral and peacock buta", "फ्लोरल और मोर बूटा", 5),
      feature("hand-6", "Zardozi, aari, mukaish and dabka layouts", "ज़रदोज़ी, आरी, मुकेश और डबका लेआउट", 6),
      feature("hand-7", "Cutwork patterns", "कटवर्क पैटर्न", 7),
    ],
  },
  {
    id: "svc-pinning",
    slug: "master-pinning",
    name_en: "Micro-Perforated Master Pinning",
    name_hi: "सुई छेदाई (पिनिंग)",
    category_en: "Pattern transfer & pinning",
    category_hi: "पैटर्न ट्रांसफर और पिनिंग",
    tagline_en: "The step that decides whether the transfer is clean.",
    description_en:
      "Precision micro-perforation of your original khaka so the design can be transferred onto fabric with traditional powders. Perforated evenly, so the rubbing does not tear the paper or blur the line.",
    description_hi:
      "ख़ाके पर समान दूरी और सटीकता के साथ छेद करके उसे कपड़े पर ट्रांसफर करने योग्य बनाया जाता है।",
    image_path: null,
    starting_price_paise: 5000,
    sort: 3,
    is_published: true,
    features: [
      feature("pin-1", "Uniform perforation along every line", "हर लाइन पर समान छेद", 1),
      feature("pin-2", "Less paper tearing during rubbing", "रगड़ते समय कागज़ कम फटता है", 2),
      feature("pin-3", "Clear transfer, no broken outlines", "साफ़ ट्रांसफर, टूटी लाइन नहीं", 3),
      feature("pin-4", "Workflow matched to your fabric", "आपके कपड़े के अनुसार तरीका", 4),
      feature("pin-5", "Chalk powder, kerosene and indigo transfer", "चॉक पाउडर, केरोसिन और नील ट्रांसफर", 5),
      // Numeric specification — only shown once the studio has verified it.
      feature("pin-6", "0.4 mm micro-needle aperture", "0.4 मिमी सुई छेद", 6, {
        is_claim: true,
        note: "Confirmed for your order before production.",
      }),
    ],
  },
  {
    id: "svc-paper",
    slug: "butter-canvas-paper",
    name_en: "Heavy Butter & Canvas Papers",
    name_hi: "सुपर ड्यूरेबल बटर पेपर",
    category_en: "Khaka paper & material options",
    category_hi: "ख़ाका पेपर और सामग्री",
    tagline_en: "Paper is not an afterthought — it decides how many times you can use a khaka.",
    description_en:
      "Paper options for studios and production karkhanas: single, double and three-layer heavy canvas. Chosen per order, priced openly, listed on your quotation.",
    description_hi:
      "एम्ब्रॉयडरी और ख़ाका ट्रांसफर के लिए अलग-अलग मोटाई और मजबूती वाले पेपर विकल्प।",
    image_path: null,
    starting_price_paise: null,
    sort: 4,
    is_published: true,
    features: [
      feature("pap-1", "Single layer butter paper — standard tracing", "सिंगल लेयर बटर पेपर", 1),
      feature("pap-2", "Double layer butter paper — reinforced", "डबल लेयर बटर पेपर", 2),
      feature("pap-3", "Three layer heavy canvas — karkhana grade", "थ्री लेयर हेवी कैनवास", 3),
      feature("pap-4", "Handles repeated pinning and rubbing", "बार-बार पिनिंग और रगड़ सहता है", 4),
      feature("pap-5", "Stores flat without cracking", "चपटा रखने पर नहीं टूटता", 5),
      // Unverified material claims stay hidden until tested.
      feature("pap-6", "90–180 GSM range", "90–180 GSM", 6, {
        is_claim: true,
        note: "Confirmed per paper grade on your quotation.",
      }),
      feature("pap-7", "Moisture and oil resistance", "नमी और तेल से सुरक्षा", 7, {
        is_claim: true,
        note: "Only claimed where the supplied grade has been tested.",
      }),
    ],
  },
];

/** Features a customer may see: capabilities always, specifications only when verified. */
export function visibleFeatures(service: Service): ServiceFeature[] {
  return [...(service.features ?? [])]
    .filter((f) => !f.is_claim || Boolean(f.verified_at))
    .sort((a, b) => a.sort - b.sort);
}

/** How many specifications the admin still has to verify for this service. */
export function unverifiedClaimCount(service: Service): number {
  return (service.features ?? []).filter((f) => f.is_claim && !f.verified_at).length;
}

export function serviceBySlug(slug: string): Service | null {
  return FALLBACK_SERVICES.find((s) => s.slug === slug) ?? null;
}

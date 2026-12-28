export type CategoryKind = "garment" | "motif" | "placement" | "work" | "occasion";

export type Category = {
  id: string;
  slug: string;
  kind: CategoryKind;
  name_en: string;
  name_hi: string | null;
  sort: number;
};

export type DesignMedia = {
  id: string;
  kind: "photo" | "pattern" | "video" | "sketch";
  storage_path: string;
  dominant_color: string | null;
  alt_text: string | null;
  width: number | null;
  height: number | null;
  is_cover: boolean;
  sort: number;
  label?: string | null;
  reference?: string | null;
  note?: string | null;
};

export type Design = {
  id: string;
  code: string;
  title: string;
  slug: string | null;
  description: string | null;
  garment_type: string | null;
  motif_style: string | null;
  placement: string | null;
  work_type: string | null;
  size_inches: number | null;
  width_in: number | null;
  height_in: number | null;
  lead_time_days: number | null;
  price_min_paise: number;
  price_max_paise: number | null;
  is_premium: boolean;
  is_trending: boolean;
  is_published: boolean;
  view_count: number;
  like_count: number;
  published_at: string | null;
  service_scope?: ServiceScope;
  pricing_mode?: PricingMode;
  fixed_price_paise?: number | null;
  complexity?: Complexity;
  file_formats?: string[];
  is_available?: boolean;
  /** The atelier has confirmed the attached patterns are the real, complete set. */
  patterns_verified?: boolean;
  /** Concept sheets drawn from the design spec, not yet atelier-verified. */
  patterns_concept?: boolean | null;
  patterns_verified_at?: string | null;
  design_media?: DesignMedia[];
};

export type ServiceScope = "digital" | "physical" | "both";
export type PricingMode = "fixed" | "quote";
export type Complexity = "simple" | "medium" | "intricate" | "bridal";
export type ServiceKind = "digital" | "physical";
export type DeliveryMethod = "digital" | "courier" | "pickup";

export type Artisan = {
  id: string;
  slug: string;
  display_name: string;
  city: string | null;
  state: string | null;
  about: string | null;
  whatsapp: string | null;
  phone: string | null;
  advance_percent: number;
  accepting_orders: boolean;
  rating_avg: number;
  rating_count: number;
};

export type PublicProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: "customer" | "artisan" | "staff" | "admin";
  locale: string;
};

/** One pattern inside a purchased set, as recorded at the moment of purchase. */
export type KhakaManifestPattern = {
  id: string;
  label: string | null;
  reference: string | null;
  storage_path: string | null;
  sort: number;
};

/**
 * The complete khaka set an order delivered, frozen when the order was created.
 * Catalogue edits afterwards never rewrite what a customer was promised.
 */
export type KhakaManifest = {
  design_code: string;
  design_title: string;
  captured_at: string;
  patterns: KhakaManifestPattern[];
};

export type OrderRow = {
  id: string;
  order_no: string;
  status: string;
  service_kind: ServiceKind;
  delivery_method: DeliveryMethod;
  total_paise: number;
  paid_paise: number;
  advance_paise: number;
  created_at: string;
  expected_delivery: string | null;
  tracking_no: string | null;
  customer_id: string;
  customer_name: string | null;
  customer_phone: string | null;
  design_code: string | null;
  design_title: string | null;
  khaka_manifest?: KhakaManifest | null;
};

export type QuoteRow = {
  id: string;
  request_id: string | null;
  order_id: string | null;
  version: number;
  status: string;
  amount_paise: number;
  advance_paise: number;
  valid_until: string | null;
  created_at: string;
  request_title: string | null;
  customer_name: string | null;
};

/** A quotation as the customer sees it, before they answer. */
export type PendingQuote = {
  id: string;
  request_id: string;
  request_title: string | null;
  version: number;
  status: string;
  amount_paise: number;
  advance_paise: number;
  shipping_paise: number;
  production_days: number;
  delivery_date: string | null;
  notes: string | null;
  valid_until: string | null;
  created_at: string;
};

/** One row of a request's quotation history (admin builder). */
export type QuoteVersion = {
  id: string;
  version: number;
  status: string;
  amount_paise: number;
  advance_paise: number;
  shipping_paise: number;
  production_days: number;
  delivery_date: string | null;
  notes: string | null;
  valid_until: string | null;
  order_id: string | null;
  created_at: string;
};

export type CustomerRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  order_count: number;
  paid_paise: number;
  last_activity: string | null;
};

export type AdminOverview = {
  newRequests: number;
  pendingQuotes: number;
  inProgress: number;
  awaitingPayment: number;
  revenueThisMonth: number;
  revenueTotal: number;
  orderCount: number;
  repeatCustomers: number;
  customerCount: number;
  designCount: number;
  publishedCount: number;
  monthly: { label: string; paise: number }[];
  recentRequests: {
    id: string;
    title: string | null;
    customer_name: string | null;
    status: string;
    created_at: string;
  }[];
  topCustomers: CustomerRow[];
};

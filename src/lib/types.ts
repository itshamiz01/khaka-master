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
  kind: "photo" | "video" | "sketch";
  storage_path: string;
  dominant_color: string | null;
  alt_text: string | null;
  width: number | null;
  height: number | null;
  is_cover: boolean;
  sort: number;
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
  design_media?: DesignMedia[];
};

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

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Artisan, Category, Design } from "./types";
import { demoArtisan, demoCategories, demoDesigns, demoOccasions } from "./demo";

/**
 * Every read goes through `safe()`. If the live database is unreachable (as in
 * this preview sandbox, which has no egress to Supabase) we serve the seed
 * snapshot and flag demo mode so the UI can say so out loud.
 */
let demoMode = false;
export function isDemoData() {
  return demoMode;
}

async function safe<T>(label: string, run: () => Promise<T>, fallback: () => T): Promise<T> {
  if (process.env.FORCE_DEMO_DATA === "1") {
    demoMode = true;
    return fallback();
  }
  try {
    return await run();
  } catch (error) {
    demoMode = true;
    console.warn(`[data] ${label} fell back to snapshot:`, (error as Error).message);
    return fallback();
  }
}

const DESIGN_SELECT =
  "*, design_media(id,kind,storage_path,dominant_color,alt_text,width,height,is_cover,sort)";

const PAGE_SIZE = 12;

export type DesignQuery = {
  q?: string;
  garment?: string;
  motif?: string;
  placement?: string;
  work?: string;
  occasion?: string;
  sort?: "new" | "trending" | "price_asc" | "price_desc";
  page?: number;
  perPage?: number;
};

function demoList({
  q,
  garment,
  motif,
  placement,
  work,
  occasion,
  sort = "new",
  page = 1,
  perPage = PAGE_SIZE,
}: DesignQuery) {
  let rows = [...demoDesigns];

  if (garment) rows = rows.filter((d) => d.garment_type === garment);
  if (motif) rows = rows.filter((d) => d.motif_style === motif);
  if (placement) rows = rows.filter((d) => d.placement === placement);
  if (work) rows = rows.filter((d) => d.work_type === work);
  if (occasion) rows = rows.filter((d) => (demoOccasions[d.id] ?? []).includes(occasion));

  if (q?.trim()) {
    const term = q.trim().toLowerCase();
    rows = rows.filter((d) =>
      [d.title, d.code, d.description, d.motif_style, d.garment_type, d.placement, d.work_type]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(term)),
    );
  }

  switch (sort) {
    case "trending":
      rows.sort((a, b) => Number(b.is_trending) - Number(a.is_trending) || b.view_count - a.view_count);
      break;
    case "price_asc":
      rows.sort((a, b) => a.price_min_paise - b.price_min_paise);
      break;
    case "price_desc":
      rows.sort((a, b) => b.price_min_paise - a.price_min_paise);
      break;
    default:
      rows.sort((a, b) => String(b.published_at).localeCompare(String(a.published_at)));
  }

  const total = rows.length;
  const from = (page - 1) * perPage;
  return { rows: rows.slice(from, from + perPage), total, page, perPage };
}

export async function listDesigns(
  supabase: SupabaseClient,
  options: DesignQuery = {},
): Promise<{ rows: Design[]; total: number; page: number; perPage: number }> {
  const { q, garment, motif, placement, work, occasion, sort = "new", page = 1, perPage = PAGE_SIZE } = options;

  return safe(
    "listDesigns",
    async () => {
      const from = (page - 1) * perPage;
      let query = supabase
        .from("designs")
        .select(DESIGN_SELECT, { count: "exact" })
        .eq("is_published", true)
        .is("deleted_at", null);

      if (garment) query = query.eq("garment_type", garment);
      if (motif) query = query.eq("motif_style", motif);
      if (placement) query = query.eq("placement", placement);
      if (work) query = query.eq("work_type", work);

      if (occasion) {
        const { data: cat, error: catError } = await supabase
          .from("categories")
          .select("id")
          .eq("kind", "occasion")
          .eq("slug", occasion)
          .maybeSingle();
        if (catError) throw catError;

        if (cat?.id) {
          const { data: links } = await supabase
            .from("design_categories")
            .select("design_id")
            .eq("category_id", cat.id);
          const ids = (links ?? []).map((l) => l.design_id);
          query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
        }
      }

      if (q?.trim()) {
        const term = q.trim().replace(/[%,()]/g, " ");
        query = query.or(
          `title.ilike.%${term}%,code.ilike.%${term}%,description.ilike.%${term}%,motif_style.ilike.%${term}%`,
        );
      }

      switch (sort) {
        case "trending":
          query = query.order("is_trending", { ascending: false }).order("view_count", { ascending: false });
          break;
        case "price_asc":
          query = query.order("price_min_paise", { ascending: true });
          break;
        case "price_desc":
          query = query.order("price_min_paise", { ascending: false });
          break;
        default:
          query = query.order("published_at", { ascending: false });
      }

      const { data, count, error } = await query.range(from, from + perPage - 1);
      if (error) throw error;
      return { rows: (data ?? []) as Design[], total: count ?? 0, page, perPage };
    },
    () => demoList(options),
  );
}

export async function getDesignByCode(supabase: SupabaseClient, code: string): Promise<Design | null> {
  return safe(
    "getDesignByCode",
    async () => {
      const { data, error } = await supabase
        .from("designs")
        .select(DESIGN_SELECT)
        .eq("code", code)
        .eq("is_published", true)
        .maybeSingle();
      if (error) throw error;
      return (data as Design) ?? null;
    },
    () => demoDesigns.find((d) => d.code === code) ?? null,
  );
}

export async function getRelated(supabase: SupabaseClient, design: Design, limit = 4): Promise<Design[]> {
  return safe(
    "getRelated",
    async () => {
      let query = supabase
        .from("designs")
        .select(DESIGN_SELECT)
        .eq("is_published", true)
        .is("deleted_at", null)
        .neq("id", design.id)
        .limit(limit);

      if (design.garment_type) query = query.eq("garment_type", design.garment_type);
      const { data, error } = await query.order("published_at", { ascending: false });
      if (error) throw error;
      if (data && data.length > 0) return data as Design[];

      const { data: fallback } = await supabase
        .from("designs")
        .select(DESIGN_SELECT)
        .eq("is_published", true)
        .neq("id", design.id)
        .order("view_count", { ascending: false })
        .limit(limit);
      return (fallback ?? []) as Design[];
    },
    () => {
      const sameGarment = demoDesigns.filter(
        (d) => d.id !== design.id && d.garment_type === design.garment_type,
      );
      const rest = demoDesigns.filter((d) => d.id !== design.id && d.garment_type !== design.garment_type);
      return [...sameGarment, ...rest].slice(0, limit);
    },
  );
}

export async function getCategories(supabase: SupabaseClient): Promise<Category[]> {
  return safe(
    "getCategories",
    async () => {
      const { data, error } = await supabase
        .from("categories")
        .select("id,slug,kind,name_en,name_hi,sort")
        .eq("is_active", true)
        .order("sort");
      if (error) throw error;
      return (data ?? []) as Category[];
    },
    () => demoCategories,
  );
}

export async function getArtisan(supabase: SupabaseClient): Promise<Artisan | null> {
  return safe(
    "getArtisan",
    async () => {
      const { data, error } = await supabase
        .from("artisans")
        .select(
          "id,slug,display_name,city,state,about,whatsapp,phone,advance_percent,accepting_orders,rating_avg,rating_count",
        )
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data as Artisan) ?? null;
    },
    () => demoArtisan,
  );
}

export async function getPublishedCount(supabase: SupabaseClient): Promise<number> {
  return safe(
    "getPublishedCount",
    async () => {
      const { count, error } = await supabase
        .from("designs")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true);
      if (error) throw error;
      return count ?? 0;
    },
    () => demoDesigns.length,
  );
}

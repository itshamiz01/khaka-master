import { unstable_cache } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createPublicClient } from "./supabase/public";
import type {
  AdminOverview,
  PendingQuote,
  QuoteVersion,
  Artisan,
  Category,
  CustomerRow,
  Design,
  OrderRow,
  QuoteRow,
} from "./types";
import { errInfo, log } from "./log";
import { clampWindow } from "./paging";
import {
  demoArtisan,
  demoCategories,
  demoCustomers,
  demoDesigns,
  demoMonthlyRevenue,
  demoOccasions,
  demoOrders,
  demoQuotes,
  demoRequests,
} from "./demo";

/**
 * Every read goes through `safe()`. If the live database is unreachable (as in
 * this preview sandbox, which has no egress to Supabase) we serve the seed
 * snapshot and flag demo mode so the UI can say so out loud.
 */
/**
 * Marks this instance as having served the seed snapshot. It drives one UI banner
 * and nothing else — every read still attempts the database first, so a recovered
 * database serves live rows on the very next request.
 *
 * Instance-local by nature (serverless means many copies of this module exist), so
 * it is reset on every success rather than latched: a single transient failure must
 * not leave a banner up for the life of the instance. The worst a race can do is
 * show the banner for one extra request, which is the safe direction to be wrong in.
 */
let demoMode = false;

export function isDemoData() {
  return demoMode;
}

function enterDemo() {
  demoMode = true;
}

function leaveDemo() {
  if (demoMode) demoMode = false;
}

async function safe<T>(label: string, run: () => Promise<T>, fallback: () => T): Promise<T> {
  if (process.env.FORCE_DEMO_DATA === "1") {
    demoMode = true;
    return fallback();
  }
  try {
    const result = await run();
    leaveDemo();
    return result;
  } catch (error) {
    demoMode = true;
    log.warn("data.fallback", { source: label, err: errInfo(error) });
    return fallback();
  }
}

const DESIGN_SELECT =
  "*, design_media(id,kind,storage_path,dominant_color,alt_text,width,height,is_cover,sort,label,reference,note)";

const PAGE_SIZE = 12;


export type Page<T> = { rows: T[]; total: number; page: number; perPage: number };

/** Clamp untrusted pagination input so a URL cannot ask for 100k rows. */
function slicePage<T>(rows: T[], page?: number, perPage?: number): Page<T> {
  const { page: safePage, perPage: safePerPage, from } = clampWindow(page, perPage);
  return {
    rows: rows.slice(from, from + safePerPage),
    total: rows.length,
    page: safePage,
    perPage: safePerPage,
  };
}

export type DesignQuery = {
  q?: string;
  garment?: string;
  motif?: string;
  placement?: string;
  work?: string;
  occasion?: string;
  service?: "digital" | "physical";
  pricing?: "fixed" | "quote";
  complexity?: string;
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
  service,
  pricing,
  complexity,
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
  if (service)
    rows = rows.filter((d) => d.service_scope === service || d.service_scope === "both");
  if (pricing) rows = rows.filter((d) => d.pricing_mode === pricing);
  if (complexity) rows = rows.filter((d) => d.complexity === complexity);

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
  const {
    q, garment, motif, placement, work, occasion, service, pricing, complexity,
    sort = "new", page = 1,
  } = options;

  // A crafted ?perPage= URL must not be able to ask for the whole table.
  const safePage = Math.max(1, Math.trunc(Number(page) || 1));
  const perPage = Math.min(48, Math.max(1, Math.trunc(Number(options.perPage) || PAGE_SIZE)));

  return safe(
    "listDesigns",
    async () => {
      const from = (safePage - 1) * perPage;
      let query = supabase
        .from("designs")
        .select(DESIGN_SELECT, { count: "exact" })
        .eq("is_published", true)
        .is("deleted_at", null);

      if (garment) query = query.eq("garment_type", garment);
      if (motif) query = query.eq("motif_style", motif);
      if (placement) query = query.eq("placement", placement);
      if (work) query = query.eq("work_type", work);
      if (service) query = query.in("service_scope", [service, "both"]);
      if (pricing) query = query.eq("pricing_mode", pricing);
      if (complexity) query = query.eq("complexity", complexity);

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
      return { rows: (data ?? []) as Design[], total: count ?? 0, page: safePage, perPage };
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

/**
 * Categories are the same 43 rows for every visitor and appear in the header of
 * every page. Cached in the Next data cache for an hour, invalidated by tag when
 * an admin changes the catalogue — measured: removes one round trip per render.
 */
const CATEGORIES_CACHE_TAG = "catalogue-categories";

const getCategoriesCached = unstable_cache(
  async (): Promise<Category[]> => {
    const { data, error } = await createPublicClient()
      .from("categories")
      .select("id,slug,kind,name_en,name_hi,sort")
      .eq("is_active", true)
      .order("sort");
    if (error) throw error;
    return (data ?? []) as Category[];
  },
  ["categories-v1"],
  { revalidate: 3600, tags: [CATEGORIES_CACHE_TAG] },
);

export async function getCategories(_supabase?: SupabaseClient): Promise<Category[]> {
  return safe(
    "getCategories",
    async () => getCategoriesCached(),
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

/* ── admin console ───────────────────────────────────────────────────────── */

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const IN_PROGRESS = new Set([
  "design_started",
  "khaka_ready",
  "work_in_progress",
  "completed",
  "packed",
]);
const CLOSED = new Set(["cancelled", "returned"]);

function demoOverview(): AdminOverview {
  const paid = demoOrders.reduce((sum, o) => sum + o.paid_paise, 0);
  const customers: CustomerRow[] = demoCustomers.map((c) => {
    const mine = demoOrders.filter((o) => o.customer_id === c.id);
    return {
      ...c,
      order_count: mine.length,
      paid_paise: mine.reduce((sum, o) => sum + o.paid_paise, 0),
      last_activity: mine[0]?.created_at ?? c.created_at,
    };
  });

  return {
    newRequests: demoRequests.filter((r) => r.status === "submitted").length,
    pendingQuotes: demoQuotes.filter((q) => q.status === "draft" || q.status === "sent").length,
    inProgress: demoOrders.filter((o) => IN_PROGRESS.has(o.status)).length,
    awaitingPayment: demoOrders.filter((o) => o.paid_paise < o.total_paise && !CLOSED.has(o.status)).length,
    revenueThisMonth: demoMonthlyRevenue[11].paise,
    revenueTotal: paid,
    orderCount: demoOrders.length,
    repeatCustomers: customers.filter((c) => c.order_count > 1).length,
    customerCount: demoCustomers.length,
    designCount: demoDesigns.length,
    publishedCount: demoDesigns.length,
    monthly: demoMonthlyRevenue,
    recentRequests: demoRequests.map((r) => ({
      id: r.id,
      title: r.title,
      customer_name: r.customer_name,
      status: r.status,
      created_at: r.created_at,
    })),
    topCustomers: [...customers].sort((a, b) => b.paid_paise - a.paid_paise).slice(0, 4),
  };
}

export async function getAdminOverview(supabase: SupabaseClient): Promise<AdminOverview> {
  try {
    const [requests, quotes, orders, payments, designs, published, customers] = await Promise.all([
      supabase
        .from("custom_requests")
        .select("id,title,status,created_at,customer_id")
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
      supabase.from("quotes").select("id,status"),
      supabase
        .from("orders")
        .select("id,customer_id,total_paise,paid_paise,status,created_at")
        .is("deleted_at", null),
      supabase.from("payments").select("amount_paise,created_at").eq("status", "captured"),
      supabase.from("designs").select("id", { count: "exact", head: true }).is("deleted_at", null),
      supabase
        .from("designs")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true)
        .is("deleted_at", null),
      supabase.from("profiles").select("id,full_name,email,phone,created_at").eq("role", "customer"),
    ]);

    for (const result of [requests, quotes, orders, payments, designs, published, customers]) {
      if (result.error) throw result.error;
    }

    const requestRows = requests.data ?? [];
    const quoteRows = quotes.data ?? [];
    const orderRows = orders.data ?? [];
    const paymentRows = payments.data ?? [];
    const customerRows = customers.data ?? [];

    const nameById = new Map(customerRows.map((c) => [c.id as string, (c.full_name as string) ?? null]));

    const paidByCustomer = new Map<string, number>();
    const ordersByCustomer = new Map<string, number>();
    const lastByCustomer = new Map<string, string>();
    for (const order of orderRows) {
      const id = order.customer_id as string;
      paidByCustomer.set(id, (paidByCustomer.get(id) ?? 0) + Number(order.paid_paise));
      ordersByCustomer.set(id, (ordersByCustomer.get(id) ?? 0) + 1);
      const created = String(order.created_at);
      if (!lastByCustomer.has(id) || created > (lastByCustomer.get(id) as string)) {
        lastByCustomer.set(id, created);
      }
    }

    const customersOut: CustomerRow[] = customerRows.map((c) => ({
      id: c.id as string,
      full_name: (c.full_name as string) ?? null,
      email: (c.email as string) ?? null,
      phone: (c.phone as string) ?? null,
      created_at: String(c.created_at),
      order_count: ordersByCustomer.get(c.id as string) ?? 0,
      paid_paise: paidByCustomer.get(c.id as string) ?? 0,
      last_activity: lastByCustomer.get(c.id as string) ?? String(c.created_at),
    }));

    const now = new Date();
    const buckets = new Map<string, number>();
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      buckets.set(`${d.getFullYear()}-${d.getMonth()}`, 0);
    }
    let revenueTotal = 0;
    let revenueThisMonth = 0;
    for (const payment of paymentRows) {
      const amount = Number(payment.amount_paise);
      revenueTotal += amount;
      const d = new Date(String(payment.created_at));
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + amount);
      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
        revenueThisMonth += amount;
      }
    }

    const monthly = [...buckets.entries()].map(([key, paise]) => {
      const month = Number(key.split("-")[1]);
      return { label: MONTH_LABELS[month], paise };
    });

    return {
      newRequests: requestRows.filter((r) => r.status === "submitted").length,
      pendingQuotes: quoteRows.filter((q) => q.status === "draft" || q.status === "sent").length,
      inProgress: orderRows.filter((o) => IN_PROGRESS.has(String(o.status))).length,
      awaitingPayment: orderRows.filter(
        (o) => Number(o.paid_paise) < Number(o.total_paise) && !CLOSED.has(String(o.status)),
      ).length,
      revenueThisMonth,
      revenueTotal,
      orderCount: orderRows.length,
      repeatCustomers: customersOut.filter((c) => c.order_count > 1).length,
      customerCount: customerRows.length,
      designCount: designs.count ?? 0,
      publishedCount: published.count ?? 0,
      monthly,
      recentRequests: requestRows.slice(0, 5).map((r) => ({
        id: r.id as string,
        title: (r.title as string) ?? null,
        customer_name: nameById.get(r.customer_id as string) ?? null,
        status: String(r.status),
        created_at: String(r.created_at),
      })),
      topCustomers: [...customersOut].sort((a, b) => b.paid_paise - a.paid_paise).slice(0, 4),
    };
  } catch (error) {
    enterDemo();
    log.warn("data.fallback", { source: "getAdminOverview", err: errInfo(error) });
    return demoOverview();
  }
}

async function hydrateOrders(
  supabase: SupabaseClient,
  rows: Record<string, unknown>[],
): Promise<OrderRow[]> {
  const customerIds = [...new Set(rows.map((r) => r.customer_id as string))].filter(Boolean);
  const designIds = [...new Set(rows.map((r) => r.design_id as string))].filter(Boolean);

  const [people, designs] = await Promise.all([
    customerIds.length
      ? supabase.from("profiles").select("id,full_name,phone").in("id", customerIds)
      : Promise.resolve({ data: [], error: null }),
    designIds.length
      ? supabase.from("designs").select("id,code,title").in("id", designIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (people.error) throw people.error;
  if (designs.error) throw designs.error;

  const personById = new Map((people.data ?? []).map((p) => [p.id as string, p]));
  const designById = new Map((designs.data ?? []).map((d) => [d.id as string, d]));

  return rows.map((r) => {
    const person = personById.get(r.customer_id as string) as
      | { full_name: string | null; phone: string | null }
      | undefined;
    const design = designById.get(r.design_id as string) as
      | { code: string; title: string }
      | undefined;
    return {
      id: r.id as string,
      order_no: r.order_no as string,
      status: String(r.status),
      service_kind: (r.service_kind as OrderRow["service_kind"]) ?? "physical",
      delivery_method: (r.delivery_method as OrderRow["delivery_method"]) ?? "courier",
      total_paise: Number(r.total_paise),
      paid_paise: Number(r.paid_paise),
      advance_paise: Number(r.advance_paise),
      created_at: String(r.created_at),
      expected_delivery: (r.expected_delivery as string) ?? null,
      tracking_no: (r.tracking_no as string) ?? null,
      customer_id: r.customer_id as string,
      customer_name: person?.full_name ?? null,
      customer_phone: person?.phone ?? null,
      design_code: design?.code ?? null,
      design_title: design?.title ?? null,
      khaka_manifest: (r.khaka_manifest as OrderRow["khaka_manifest"]) ?? null,
    };
  });
}

export async function listOrders(
  supabase: SupabaseClient,
  options: { customerId?: string; page?: number; perPage?: number } = {},
): Promise<Page<OrderRow>> {
  const { customerId } = options;
  const window = clampWindow(options.page, options.perPage);

  try {
    let query = supabase
      .from("orders")
      .select(
        "id,order_no,status,service_kind,delivery_method,total_paise,paid_paise,advance_paise,created_at,expected_delivery,tracking_no,customer_id,design_id,khaka_manifest",
        { count: "exact" },
      )
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .range(window.from, window.to);

    if (customerId) query = query.eq("customer_id", customerId);

    const { data, error, count } = await query;
    if (error) throw error;

    return {
      rows: await hydrateOrders(supabase, data ?? []),
      total: count ?? 0,
      page: window.page,
      perPage: window.perPage,
    };
  } catch (error) {
    enterDemo();
    log.warn("data.fallback", { source: "listOrders", err: errInfo(error) });
    const all = (customerId
      ? demoOrders.filter((o) => o.customer_id === customerId)
      : demoOrders) as unknown as OrderRow[];
    return slicePage(all, options.page, options.perPage);
  }
}

export async function listQuotes(
  supabase: SupabaseClient,
  options: { page?: number; perPage?: number } = {},
): Promise<Page<QuoteRow>> {
  const window = clampWindow(options.page, options.perPage);

  try {
    const { data, error, count } = await supabase
      .from("quotes")
      .select("id,version,status,amount_paise,advance_paise,valid_until,created_at,request_id,order_id", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .range(window.from, window.to);
    if (error) throw error;

    const rows = data ?? [];
    const requestIds = [...new Set(rows.map((r) => r.request_id as string))].filter(Boolean);
    const { data: requests } = requestIds.length
      ? await supabase.from("custom_requests").select("id,title,customer_id").in("id", requestIds)
      : { data: [] as { id: string; title: string | null; customer_id: string }[] };

    const customerIds = [...new Set((requests ?? []).map((r) => r.customer_id))];
    const { data: people } = customerIds.length
      ? await supabase.from("profiles").select("id,full_name").in("id", customerIds)
      : { data: [] as { id: string; full_name: string | null }[] };

    const requestById = new Map((requests ?? []).map((r) => [r.id, r]));
    const nameById = new Map((people ?? []).map((p) => [p.id, p.full_name]));

    return {
      rows: rows.map((r) => {
        const request = requestById.get(r.request_id as string);
        return {
          id: r.id as string,
          request_id: (r.request_id as string) ?? null,
          order_id: (r.order_id as string) ?? null,
          version: Number(r.version),
        status: String(r.status),
        amount_paise: Number(r.amount_paise),
        advance_paise: Number(r.advance_paise),
        valid_until: (r.valid_until as string) ?? null,
        created_at: String(r.created_at),
          request_title: request?.title ?? null,
          customer_name: request ? (nameById.get(request.customer_id) ?? null) : null,
        };
      }),
      total: count ?? rows.length,
      page: window.page,
      perPage: window.perPage,
    };
  } catch (error) {
    enterDemo();
    log.warn("data.fallback", { source: "listQuotes", err: errInfo(error) });
    return slicePage(demoQuotes as QuoteRow[], options.page, options.perPage);
  }
}

export async function listCustomers(
  supabase: SupabaseClient,
  options: { page?: number; perPage?: number } = {},
): Promise<Page<CustomerRow> & { summary: { totalPaid: number; repeat: number } }> {
  const window = clampWindow(options.page, options.perPage);

  try {
    const { data, error, count } = await supabase
      .from("profiles")
      .select("id,full_name,email,phone,created_at", { count: "exact" })
      .eq("role", "customer")
      .order("created_at", { ascending: false })
      .range(window.from, window.to);
    if (error) throw error;

    const { data: orders, error: orderError } = await supabase
      .from("orders")
      .select("customer_id,paid_paise,created_at")
      .is("deleted_at", null);
    if (orderError) throw orderError;

    const paid = new Map<string, number>();
    const counts = new Map<string, number>();
    const last = new Map<string, string>();
    for (const order of orders ?? []) {
      const id = order.customer_id as string;
      paid.set(id, (paid.get(id) ?? 0) + Number(order.paid_paise));
      counts.set(id, (counts.get(id) ?? 0) + 1);
      const created = String(order.created_at);
      if (!last.has(id) || created > (last.get(id) as string)) last.set(id, created);
    }

    const rows = (data ?? []).map((c) => ({
      id: c.id as string,
      full_name: (c.full_name as string) ?? null,
      email: (c.email as string) ?? null,
      phone: (c.phone as string) ?? null,
      created_at: String(c.created_at),
      order_count: counts.get(c.id as string) ?? 0,
      paid_paise: paid.get(c.id as string) ?? 0,
      last_activity: last.get(c.id as string) ?? String(c.created_at),
    }));

    return {
      rows,
      total: count ?? rows.length,
      page: window.page,
      perPage: window.perPage,
      // Totals cover every customer, so the tiles above the table stay true
      // even when the table is on page 3.
      summary: {
        totalPaid: [...paid.values()].reduce((sum, value) => sum + value, 0),
        repeat: [...counts.values()].filter((value) => value > 1).length,
      },
    };
  } catch (error) {
    enterDemo();
    log.warn("data.fallback", { source: "listCustomers", err: errInfo(error) });
    const demoRows: CustomerRow[] = demoCustomers.map((c) => {
      const mine = demoOrders.filter((o) => o.customer_id === c.id);
      return {
        ...c,
        order_count: mine.length,
        paid_paise: mine.reduce((sum, o) => sum + o.paid_paise, 0),
        last_activity: mine[0]?.created_at ?? c.created_at,
      };
    });
    const page = slicePage(demoRows, options.page, options.perPage);
    return {
      ...page,
      summary: {
        totalPaid: demoRows.reduce((sum, c) => sum + c.paid_paise, 0),
        repeat: demoRows.filter((c) => c.order_count > 1).length,
      },
    };
  }
}

/* ───────────────────────────── quotations ───────────────────────────── */

/**
 * Quotations waiting on this customer's answer.
 *
 * Read in two steps on purpose: the ids come from the customer's own requests, so
 * the `in (…)` list can never widen past what they asked for, and the RLS policy on
 * `quotes` (via `can_access_request`) is a second lock on the same door. Demo mode
 * shows nothing here rather than fake buttons — a fake id would fail the reply.
 */
export async function listPendingQuotes(
  supabase: SupabaseClient,
  customerId: string,
): Promise<PendingQuote[]> {
  try {
    const { data: requests, error } = await supabase
      .from("custom_requests")
      .select("id,title")
      .eq("customer_id", customerId)
      .limit(100);
    if (error) throw error;

    const titleById = new Map((requests ?? []).map((r) => [r.id as string, (r.title as string) ?? null]));
    const ids = [...titleById.keys()];
    if (ids.length === 0) return [];

    const { data, error: quoteError } = await supabase
      .from("quotes")
      .select(
        "id,version,status,amount_paise,advance_paise,shipping_paise,production_days,delivery_date,notes,valid_until,created_at,request_id",
      )
      .in("request_id", ids)
      .eq("status", "sent")
      .order("created_at", { ascending: false })
      .limit(20);
    if (quoteError) throw quoteError;

    return (data ?? []).map((r) => ({
      id: r.id as string,
      request_id: r.request_id as string,
      request_title: titleById.get(r.request_id as string) ?? null,
      version: Number(r.version),
      status: String(r.status),
      amount_paise: Number(r.amount_paise),
      advance_paise: Number(r.advance_paise),
      shipping_paise: Number(r.shipping_paise),
      production_days: Number(r.production_days),
      delivery_date: (r.delivery_date as string) ?? null,
      notes: (r.notes as string) ?? null,
      valid_until: (r.valid_until as string) ?? null,
      created_at: String(r.created_at),
    }));
  } catch (error) {
    enterDemo();
    log.warn("data.fallback", { source: "listPendingQuotes", err: errInfo(error) });
    return [];
  }
}

/** Every version of every quotation raised for one request, newest first. */
export async function listQuotesForRequest(
  supabase: SupabaseClient,
  requestId: string,
): Promise<QuoteVersion[]> {
  try {
    const { data, error } = await supabase
      .from("quotes")
      .select(
        "id,version,status,amount_paise,advance_paise,shipping_paise,production_days,delivery_date,notes,valid_until,order_id,created_at",
      )
      .eq("request_id", requestId)
      .order("version", { ascending: false });
    if (error) throw error;

    return (data ?? []).map((r) => ({
      id: r.id as string,
      version: Number(r.version),
      status: String(r.status),
      amount_paise: Number(r.amount_paise),
      advance_paise: Number(r.advance_paise),
      shipping_paise: Number(r.shipping_paise),
      production_days: Number(r.production_days),
      delivery_date: (r.delivery_date as string) ?? null,
      notes: (r.notes as string) ?? null,
      valid_until: (r.valid_until as string) ?? null,
      order_id: (r.order_id as string) ?? null,
      created_at: String(r.created_at),
    }));
  } catch (error) {
    enterDemo();
    log.warn("data.fallback", { source: "listQuotesForRequest", err: errInfo(error) });
    return [];
  }
}

// ── services & rate card (Model B) ──────────────────────────────────────────
// The database owns these; the static mirrors in services.ts / rates.ts only stand
// in when it cannot be reached, so the pages keep explaining themselves offline.

import { FALLBACK_RATE_CARD, type RateCard, type RateRow } from "./rates";
import { FALLBACK_SERVICES, type Service, type ServiceFeature } from "./services";

type ServiceRow = {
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
  service_features?: Record<string, unknown>[] | null;
};

function mapFeature(row: Record<string, unknown>): ServiceFeature {
  return {
    id: String(row.id),
    label_en: String(row.label_en),
    label_hi: (row.label_hi as string) ?? null,
    note: (row.note as string) ?? null,
    sort: Number(row.sort ?? 0),
    is_claim: Boolean(row.is_claim),
    verified_at: (row.verified_at as string) ?? null,
  };
}

function mapService(row: ServiceRow): Service {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name_en: String(row.name_en),
    name_hi: (row.name_hi as string) ?? null,
    category_en: String(row.category_en),
    category_hi: (row.category_hi as string) ?? null,
    tagline_en: (row.tagline_en as string) ?? null,
    description_en: (row.description_en as string) ?? null,
    description_hi: (row.description_hi as string) ?? null,
    image_path: (row.image_path as string) ?? null,
    starting_price_paise: row.starting_price_paise === null ? null : Number(row.starting_price_paise),
    sort: Number(row.sort ?? 0),
    is_published: Boolean(row.is_published),
    features: (row.service_features ?? []).map(mapFeature).sort((a, b) => a.sort - b.sort),
  };
}

const SERVICE_SELECT = "*, service_features(id,label_en,label_hi,note,sort,is_claim,verified_at)";

export async function listServices(supabase: SupabaseClient): Promise<Service[]> {
  return safe(
    "listServices",
    async () => {
      const { data, error } = await supabase
        .from("services")
        .select(SERVICE_SELECT)
        .eq("is_published", true)
        .order("sort", { ascending: true });
      if (error) throw error;
      return ((data ?? []) as ServiceRow[]).map(mapService);
    },
    () => FALLBACK_SERVICES,
  );
}

export async function getService(supabase: SupabaseClient, slug: string): Promise<Service | null> {
  return safe(
    "getService",
    async () => {
      const { data, error } = await supabase
        .from("services")
        .select(SERVICE_SELECT)
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();
      if (error) throw error;
      return data ? mapService(data as ServiceRow) : null;
    },
    () => FALLBACK_SERVICES.find((s) => s.slug === slug) ?? null,
  );
}

function mapRate(row: Record<string, unknown>): RateRow {
  return {
    id: String(row.id),
    kind: row.kind as RateRow["kind"],
    code: String(row.code),
    label_en: String(row.label_en),
    label_hi: (row.label_hi as string) ?? null,
    description_en: (row.description_en as string) ?? null,
    price_paise: Number(row.price_paise ?? 0),
    min_paise: row.min_paise === null ? null : Number(row.min_paise),
    max_paise: row.max_paise === null ? null : Number(row.max_paise),
    sort: Number(row.sort ?? 0),
    is_active: Boolean(row.is_active),
    needs_review: Boolean(row.needs_review),
  };
}

/**
 * The live rate card. `reviewed` comes from site_settings, so the calculator can say
 * "these are reference rates" until the atelier approves them — one switch, no deploy.
 */
export async function getRateCard(supabase: SupabaseClient): Promise<RateCard> {
  return safe(
    "getRateCard",
    async () => {
      const [{ data, error }, reviewed] = await Promise.all([
        supabase
          .from("rate_card")
          .select("id,kind,code,label_en,label_hi,description_en,price_paise,min_paise,max_paise,sort,is_active,needs_review")
          .eq("is_active", true)
          .order("sort", { ascending: true }),
        supabase.from("site_settings").select("value").eq("key", "rates_reviewed").maybeSingle(),
      ]);
      if (error) throw error;

      const rows = ((data ?? []) as Record<string, unknown>[]).map(mapRate);
      const settings = (reviewed.data?.value ?? {}) as { reviewed?: boolean };

      return {
        garments: rows.filter((r) => r.kind === "garment"),
        papers: rows.filter((r) => r.kind === "paper"),
        pinning: rows.filter((r) => r.kind === "pinning"),
        artwork: rows.filter((r) => r.kind === "artwork"),
        reviewed: Boolean(settings.reviewed),
      };
    },
    () => FALLBACK_RATE_CARD,
  );
}

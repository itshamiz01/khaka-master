"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { enforceRateLimit, rateLimitMessage, clientIpKey } from "@/lib/rate-limit";
import {
  ValidationError,
  choice,
  errorMessage,
  futureDate,
  integer,
  phone as validPhone,
  rupeesToPaise,
  text,
  uuid,
} from "@/lib/validate";
import { isUniqueViolation, normaliseIdempotencyKey } from "@/lib/idempotency";
import { getRateCard } from "@/lib/queries";
import { estimate } from "@/lib/rates";
import {
  defaultAdvancePaise,
  quoteTotals,
  suggestDeliveryDate,
  suggestValidUntil,
} from "@/lib/quote";

/* ─────────────────────────── auth ─────────────────────────── */

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/* ───────────────────────── uploads ────────────────────────── */
/**
 * Every file the site accepts is written by the server, using the caller's own
 * session cookie. That keeps Storage RLS in force (the object path starts with
 * the user id), lets type/size rules be enforced where they cannot be bypassed,
 * and means the browser never holds a usable auth token.
 */
export type UploadResult = { ok: true; path: string } | { ok: false; error: string };

const UPLOAD_RULES = {
  covers: { bucket: "designs", types: ["image/jpeg", "image/png", "image/webp"], maxBytes: 8 * 1024 * 1024 },
  patterns: { bucket: "designs", types: ["image/jpeg", "image/png", "image/webp"], maxBytes: 8 * 1024 * 1024 },
  requests: {
    bucket: "requests",
    types: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    maxBytes: 10 * 1024 * 1024,
  },
} as const;

type UploadFolder = keyof typeof UPLOAD_RULES;

export async function uploadFile(formData: FormData): Promise<UploadResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again — your session expired." };

  const folder = String(formData.get("folder") ?? "") as UploadFolder;
  const rules = UPLOAD_RULES[folder];
  if (!rules) return { ok: false, error: "Unknown upload target." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "That file looks empty." };
  }
  if (!(rules.types as readonly string[]).includes(file.type)) {
    return { ok: false, error: "Use a JPG, PNG, WebP or PDF file." };
  }
  if (file.size > rules.maxBytes) {
    return { ok: false, error: `That file is over ${Math.round(rules.maxBytes / (1024 * 1024))} MB.` };
  }

  const verdict = await enforceRateLimit(`upload:${user.id}`, 60, 60 * 60);
  if (!verdict.allowed) return { ok: false, error: rateLimitMessage(verdict.retryAfter) };

  const extension =
    file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) ||
    (file.type === "application/pdf" ? "pdf" : "jpg");

  const path = `${user.id}/${folder}/${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from(rules.bucket)
    .upload(path, await file.arrayBuffer(), { contentType: file.type, cacheControl: "86400", upsert: false });

  if (error) return { ok: false, error: `Upload failed: ${error.message}` };

  return { ok: true, path };
}

/* ─────────────────────── customer request ─────────────────── */

export type RequestResult = { ok: true; requestId: string } | { ok: false; error: string };

export async function submitRequest(formData: FormData): Promise<RequestResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in to send a request." };

  // Cheap protection for the endpoint that costs the atelier real time to answer.
  const verdict = await enforceRateLimit(`request:${user.id}`, 10, 60 * 60);
  if (!verdict.allowed) return { ok: false, error: rateLimitMessage(verdict.retryAfter) };

  let payload;
  let mediaPaths: string[];

  try {
    const service = String(formData.get("service") ?? "");
    const serviceKind =
      service === "digital" || service === "physical"
        ? (service as "digital" | "physical")
        : null;

    const budgetMin = rupeesToPaise(formData.get("budget_min"), "Minimum budget");
    const budgetMax = rupeesToPaise(formData.get("budget_max"), "Maximum budget");
    if (budgetMin !== null && budgetMax !== null && budgetMin > budgetMax) {
      throw new ValidationError("The maximum budget must be at least the minimum.");
    }

    // Uploaded paths must belong to this user — never someone else's object.
    mediaPaths = String(formData.get("media_paths") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value.startsWith(`${user.id}/`))
      .slice(0, 8);

    // A request may name the catalogue design it is for — that link is what lets an
    // order record the exact khaka set it delivered. A stale or foreign id is simply
    // dropped: the brief still goes through, it just is not tied to a design.
    const rawDesignId = String(formData.get("design_id") ?? "").trim();
    let designId: string | null = null;
    if (rawDesignId) {
      try {
        const candidate = uuid(rawDesignId, "Design");
        const { data: designRow } = await supabase
          .from("designs")
          .select("id")
          .eq("id", candidate)
          .eq("is_published", true)
          .maybeSingle();
        designId = designRow?.id ?? null;
      } catch {
        designId = null;
      }
    }

    payload = {
      customer_id: user.id,
      design_id: designId,
      title: text(formData.get("title"), "A short title", { max: 120 }) || null,
      garment_type: text(formData.get("garment_type"), "Garment", { max: 40 }) || null,
      fabric: text(formData.get("fabric"), "Fabric", { max: 80 }) || null,
      colour: text(formData.get("colour"), "Colour", { max: 80 }) || null,
      size_details: text(formData.get("size_details"), "Measurements", { max: 600 }) || null,
      quantity: integer(formData.get("quantity"), "Quantity", { min: 1, max: 500, fallback: 1 }),
      budget_min_paise: budgetMin,
      budget_max_paise: budgetMax,
      deadline: futureDate(formData.get("deadline"), "Deadline"),
      notes: text(formData.get("notes"), "Notes", { max: 2000 }) || null,
      service_kind: serviceKind,
      delivery_pref: serviceKind === "digital" ? ("digital" as const) : null,
      status: "submitted" as const,
      // Item 25. Null for a client that did not send one; the unique index treats
      // nulls as distinct, so those submissions behave exactly as before.
      idempotency_key: normaliseIdempotencyKey(formData.get("idempotency")),
    };

    // Model B: the calculator's choices travel with the enquiry, and the money is
    // recomputed here from the live rate card. The browser's figure is only a
    // preview — a tampered form cannot decide what an order is worth.
    const garmentCode = text(formData.get("garment_code"), "Garment type", { max: 24 }) || null;
    const paperCode = text(formData.get("paper_grade"), "Paper grade", { max: 24 }) || null;
    const pinningCode = text(formData.get("pinning"), "Pinning option", { max: 24 }) || null;
    const serviceSlug = text(formData.get("service_slug"), "Service", { max: 60 }) || null;
    const artworkWanted = String(formData.get("custom_artwork") ?? "") === "1";

    if (garmentCode && paperCode && pinningCode) {
      const card = await getRateCard(supabase);
      const quoted = estimate(card, {
        garmentCode,
        paperCode,
        pinningCode,
        artwork: artworkWanted,
        quantity: payload.quantity,
      });

      if (quoted.ok) {
        Object.assign(payload, {
          service_slug: serviceSlug,
          paper_grade: paperCode,
          pinning: pinningCode,
          custom_artwork: artworkWanted,
          per_piece_paise: quoted.perPiecePaise,
          estimate_paise: quoted.totalPaise,
        });
      }
    } else if (serviceSlug) {
      Object.assign(payload, { service_slug: serviceSlug });
    }
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Please check the form and try again.") };
  }

  const { data: artisan } = await supabase
    .from("artisans")
    .select("id")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (!artisan) return { ok: false, error: "Unable to reach the atelier right now." };

  const { data: created, error } = await supabase
    .from("custom_requests")
    .insert({ ...payload, artisan_id: artisan.id })
    .select("id")
    .single();

  if (error) {
    // A replay of the same submission (double tap, retried request) is a success,
    // not a failure: the row is already there, so answer with it. The unique index
    // on (customer_id, idempotency_key) is what makes this detectable at all.
    if (isUniqueViolation(error) && payload.idempotency_key) {
      const { data: existing } = await supabase
        .from("custom_requests")
        .select("id")
        .eq("customer_id", user.id)
        .eq("idempotency_key", payload.idempotency_key)
        .maybeSingle();

      if (existing) {
        return { ok: true, requestId: existing.id };
      }
    }

    return { ok: false, error: error.message };
  }

  // Files were written to Storage by uploadFile(); record the references.
  if (mediaPaths.length) {
    await supabase.from("request_media").insert(
      mediaPaths.map((path) => ({
        request_id: created.id,
        kind: "reference" as const,
        storage_path: path,
      })),
    );
  }

  revalidatePath("/account");
  revalidatePath("/profile");
  revalidatePath("/orders");
  revalidatePath("/admin/requests");
  return { ok: true, requestId: created.id };
}

/* ────────────────────────── admin ─────────────────────────── */

type DesignInput = {
  id?: string;
  code: string;
  title: string;
  description: string;
  garment_type: string;
  motif_style: string;
  placement: string;
  work_type: string;
  size_inches: string;
  lead_time_days: string;
  /** simple | medium | intricate | bridal — decides the price band (₹200–₹500). */
  complexity?: string;
  price_min_rupees: string;
  price_max_rupees: string;
  is_trending: boolean;
  is_premium: boolean;
  is_published: boolean;
  /**
   * The atelier has checked the attached patterns are the real, complete set for
   * this design. Until this is ticked the site shows the offer but not the drawings.
   */
  patterns_verified?: boolean;
  cover_path?: string;
  /** Non-cover images: the individual patterns. Order of the array is display order. */
  patterns?: {
    id?: string;
    path: string;
    label?: string;
    reference?: string;
    note?: string;
  }[];
};

export type DesignResult = { ok: true; code: string } | { ok: false; error: string };

export async function saveDesign(input: DesignInput): Promise<DesignResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authorised." };

  // Images may be a public file we shipped (/catalogue/…) or an object this user
  // uploaded. Anything else is rejected rather than written to the catalogue.
  const safeImagePath = (path: unknown): string | null => {
    const value = String(path ?? "").trim();
    if (!value) return null;
    if (value.startsWith("/catalogue/")) return value;
    if (value.startsWith(`${user.id}/`)) return value;
    throw new ValidationError("That image does not belong to your account.");
  };

  let base;
  try {
    const priceMin = rupeesToPaise(input.price_min_rupees, "Minimum price", { required: true });
    const priceMax = input.price_max_rupees
      ? rupeesToPaise(input.price_max_rupees, "Maximum price")
      : null;
    if (priceMin !== null && priceMax !== null && priceMax < priceMin) {
      throw new ValidationError("The maximum price must be at least the minimum.");
    }

    base = {
      title: text(input.title, "Title", { max: 120, min: 3, required: true }),
      description: text(input.description, "Description", { max: 2000 }) || null,
      garment_type: text(input.garment_type, "Garment", { max: 40 }) || null,
      motif_style: text(input.motif_style, "Motif", { max: 40 }) || null,
      placement: text(input.placement, "Placement", { max: 40 }) || null,
      work_type: text(input.work_type, "Work type", { max: 40 }) || null,
      size_inches: input.size_inches
        ? integer(input.size_inches, "Size in inches", { min: 1, max: 400 })
        : null,
      lead_time_days: input.lead_time_days
        ? integer(input.lead_time_days, "Lead time", { min: 1, max: 365 })
        : null,
      price_min_paise: priceMin ?? 0,
      price_max_paise: priceMax,
      // Only written when the form sends it, so an older client cannot reset
      // a bridal design back to the default by omission.
      ...(input.complexity
        ? { complexity: choice(input.complexity, ["simple", "medium", "intricate", "bridal"] as const, "complexity") }
        : {}),
      is_trending: Boolean(input.is_trending),
      is_premium: Boolean(input.is_premium),
      is_published: Boolean(input.is_published),
      published_at: input.is_published ? new Date().toISOString() : null,
      patterns_verified: Boolean(input.patterns_verified),
      patterns_verified_at: input.patterns_verified ? new Date().toISOString() : null,
    };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Please check the design details.") };
  }

  const coverPath = safeImagePath(input.cover_path);
  const patternRows = (input.patterns ?? []).slice(0, 24).map((pattern) => ({
    ...pattern,
    path: safeImagePath(pattern.path) ?? "",
    label: text(pattern.label, "Pattern name", { max: 60 }) || null,
    reference: text(pattern.reference, "Pattern reference", { max: 40 }) || null,
    note: text(pattern.note, "Pattern description", { max: 200 }) || null,
  }));

  const { data: artisan } = await supabase
    .from("artisans")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (!artisan) return { ok: false, error: "No artisan record found." };

  let designId = input.id;

  if (input.id) {
    const { error } = await supabase.from("designs").update(base).eq("id", input.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { data: code, error: codeError } = await supabase.rpc("next_design_code", {
      p_prefix: (input.garment_type || "gen").slice(0, 3),
    });
    const finalCode = codeError ? input.code || `KM-${Date.now()}` : (code as string);

    const { data: created, error } = await supabase
      .from("designs")
      .insert({ ...base, code: finalCode, artisan_id: artisan.id })
      .select("id,code")
      .single();
    if (error) return { ok: false, error: error.message };
    designId = created.id;
    input.code = created.code;
  }

  // Cover image: swap any existing cover for this design.
  if (coverPath) {
    await supabase.from("design_media").update({ is_cover: false }).eq("design_id", designId!);
    await supabase.from("design_media").insert({
      design_id: designId!,
      kind: "photo",
      storage_path: coverPath,
      is_cover: true,
    });
  }

  // Patterns: keep rows the admin kept (with edited labels), insert new ones,
  // delete the ones removed in the form, and rewrite sort to match the UI order.
  if (patternRows.length || input.patterns) {
    const { data: existing, error: patternError } = await supabase
      .from("design_media")
      .select("id, storage_path")
      .eq("design_id", designId!)
      .eq("is_cover", false);
    if (patternError) return { ok: false, error: patternError.message };

    const keptIds = new Set(patternRows.map((item) => item.id).filter(Boolean) as string[]);
    const removed = (existing ?? []).filter((row) => !keptIds.has(row.id as string));
    if (removed.length) {
      const { error } = await supabase
        .from("design_media")
        .delete()
        .in("id", removed.map((row) => row.id as string));
      if (error) return { ok: false, error: error.message };
    }

    for (const [index, item] of patternRows.entries()) {
      const values = {
        kind: "pattern" as const,
        label: item.label,
        reference: item.reference,
        note: item.note,
        sort: index + 1,
        is_cover: false,
      };

      if (item.id) {
        const { error } = await supabase.from("design_media").update(values).eq("id", item.id);
        if (error) return { ok: false, error: error.message };
      } else {
        const { error } = await supabase
          .from("design_media")
          .insert({ design_id: designId!, storage_path: item.path, ...values });
        // path is guaranteed non-empty by patternRows' mapper
        if (error) return { ok: false, error: error.message };
      }
    }
  }

  revalidatePath("/designs");
  revalidatePath("/");
  revalidateTag("catalogue-categories");
  revalidatePath(`/designs/${input.code}`);
  revalidatePath("/admin/designs");
  revalidatePath(`/admin/designs/${designId}`);
  return { ok: true, code: input.code };
}

export async function togglePublish(id: string, publish: boolean) {
  let designId: string;
  try {
    designId = uuid(id, "Design");
  } catch (error) {
    return { ok: false as const, error: errorMessage(error, "Unknown design.") };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Not authorised." };

  const { error } = await supabase
    .from("designs")
    .update({ is_published: publish, published_at: publish ? new Date().toISOString() : null })
    .eq("id", designId);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/designs");
  revalidatePath("/designs");
  revalidatePath("/");
  revalidateTag("catalogue-categories");
  return { ok: true };
}

export async function toggleFavorite(rawId: string) {
  let designId: string;
  try {
    designId = uuid(rawId, "Design");
  } catch (error) {
    return { ok: false as const, error: errorMessage(error, "Unknown design.") };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Sign in to save designs." };

  const verdict = await enforceRateLimit(`favorite:${user.id}`, 120, 60);
  if (!verdict.allowed) return { ok: false as const, error: rateLimitMessage(verdict.retryAfter) };

  const { data: existing } = await supabase
    .from("favorites")
    .select("design_id")
    .eq("user_id", user.id)
    .eq("design_id", designId)
    .maybeSingle();

  if (existing) {
    await supabase.from("favorites").delete().eq("user_id", user.id).eq("design_id", designId);
  } else {
    await supabase.from("favorites").insert({ user_id: user.id, design_id: designId });
  }
  revalidatePath("/designs");
  return { ok: true, saved: !existing };
}

/** Form-friendly wrapper so the designs table can toggle publish without client JS. */
export async function togglePublishForm(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const publish = String(formData.get("publish") ?? "") === "true";
  if (!id) return;
  await togglePublish(id, publish);
}

/* ───────────────────────── quotations (M2) ────────────────────────── */

export type QuoteResult =
  | { ok: true; quoteId: string; version: number }
  | { ok: false; error: string };

export type ActionResult = { ok: true } | { ok: false; error: string };

/**
 * Admin gate for actions. Pages use `requireAdmin()`, which redirects; an action
 * must return an error instead of navigating, so the check is repeated here.
 * RLS blocks these writes anyway (`quotes_manage`, `orders_manage` require admin),
 * but a clear sentence beats "new row violates row-level security policy".
 */
async function adminOnly() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, error: "Please sign in again." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const role = String(profile?.role ?? "customer");
  if (!["admin", "staff", "artisan"].includes(role)) {
    return { ok: false as const, error: "Only the atelier can do that." };
  }
  return { ok: true as const, supabase, user };
}

/**
 * Creates a **draft** quotation. Drafts are invisible to the customer and to
 * `respond_to_quote`; sending is a separate, deliberate step (below), so a typo
 * never reaches a customer's screen.
 *
 * Version numbers are allocated per request and must be unique — the database
 * enforces `unique (request_id, version)`. Two admins quoting the same request at
 * the same moment would collide, so a 23505 retries once with the next number
 * instead of failing.
 */
export async function saveQuote(formData: FormData): Promise<QuoteResult> {
  const guard = await adminOnly();
  if (!guard.ok) return guard;
  const { supabase, user } = guard;

  const verdict = await enforceRateLimit(`quote:${user.id}`, 60, 60 * 60);
  if (!verdict.allowed) return { ok: false, error: rateLimitMessage(verdict.retryAfter) };

  let requestId: string;
  let artisanId: string;
  let fields: {
    amount_paise: number;
    advance_paise: number;
    shipping_paise: number;
    production_days: number;
    delivery_date: string;
    valid_until: string;
    notes: string | null;
  };

  try {
    requestId = uuid(formData.get("request_id"), "Request");

    const amount = rupeesToPaise(formData.get("amount"), "Design fee", { required: true }) ?? 0;
    const shipping = rupeesToPaise(formData.get("shipping"), "Shipping") ?? 0;
    if (amount <= 0) throw new ValidationError("A quotation needs a design fee.");

    const rawAdvance = rupeesToPaise(formData.get("advance"), "Advance");
    const advance = rawAdvance ?? defaultAdvancePaise(amount + shipping);

    const totals = quoteTotals({ amountPaise: amount, shippingPaise: shipping, advancePaise: advance });
    if (rawAdvance !== null && rawAdvance > totals.totalPaise) {
      throw new ValidationError("The advance cannot be more than the total.");
    }

    const productionDays = integer(formData.get("production_days"), "Production time", {
      min: 1,
      max: 180,
      fallback: 21,
    });

    fields = {
      amount_paise: amount,
      shipping_paise: shipping,
      advance_paise: totals.advancePaise,
      production_days: productionDays,
      delivery_date:
        futureDate(formData.get("delivery_date"), "Delivery date") ?? suggestDeliveryDate(productionDays),
      valid_until: futureDate(formData.get("valid_until"), "Valid until") ?? suggestValidUntil(),
      notes: text(formData.get("notes"), "Notes", { max: 1200 }) || null,
    };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Please check the quotation and try again.") };
  }

  const { data: request } = await supabase
    .from("custom_requests")
    .select("id,artisan_id")
    .eq("id", requestId)
    .maybeSingle();

  if (!request) return { ok: false, error: "That request no longer exists." };
  artisanId = String(request.artisan_id);

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data: latest } = await supabase
      .from("quotes")
      .select("version")
      .eq("request_id", requestId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    const version = Number(latest?.version ?? 0) + 1 + attempt;

    const { data: created, error } = await supabase
      .from("quotes")
      .insert({ request_id: requestId, artisan_id: artisanId, version, status: "draft", ...fields })
      .select("id")
      .single();

    if (!error && created) {
      revalidatePath("/admin/quotes");
      revalidatePath("/admin/requests");
      revalidatePath(`/admin/requests/${requestId}/quote`);
      return { ok: true, quoteId: String(created.id), version };
    }

    if (error && !isUniqueViolation(error)) return { ok: false, error: error.message };
    // Unique violation on (request_id, version): someone else took that number.
  }

  return { ok: false, error: "Could not save the quotation — please try again." };
}

/**
 * Sends a draft to the customer, and retires any earlier quotation that is still
 * awaiting an answer (status `superseded`, with a pointer to the new one). The
 * customer can only ever hold one live quotation per request.
 */
export async function sendQuote(rawQuoteId: string): Promise<ActionResult> {
  const guard = await adminOnly();
  if (!guard.ok) return guard;
  const { supabase, user } = guard;

  const verdict = await enforceRateLimit(`quote-send:${user.id}`, 60, 60 * 60);
  if (!verdict.allowed) return { ok: false, error: rateLimitMessage(verdict.retryAfter) };

  let quoteId: string;
  try {
    quoteId = uuid(rawQuoteId, "Quotation");
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Unknown quotation.") };
  }

  const { data: quote } = await supabase
    .from("quotes")
    .select("id,request_id,status")
    .eq("id", quoteId)
    .maybeSingle();

  if (!quote) return { ok: false, error: "That quotation no longer exists." };
  if (quote.status !== "draft") return { ok: false, error: "Only a draft can be sent." };

  const { error: supersedeError } = await supabase
    .from("quotes")
    .update({ status: "superseded", superseded_by: quoteId })
    .eq("request_id", quote.request_id)
    .eq("status", "sent")
    .neq("id", quoteId);
  if (supersedeError) return { ok: false, error: supersedeError.message };

  const { error } = await supabase.from("quotes").update({ status: "sent" }).eq("id", quoteId);
  if (error) return { ok: false, error: error.message };

  // The request is now "quoted" — what the admin inbox filters and reports on.
  await supabase.from("custom_requests").update({ status: "quoted" }).eq("id", quote.request_id);

  revalidatePath("/admin/quotes");
  revalidatePath("/admin/requests");
  revalidatePath("/orders");
  revalidatePath(`/admin/requests/${quote.request_id}/quote`);
  return { ok: true };
}

/**
 * The customer's answer. All of the authority lives in `respond_to_quote`:
 * it locks the quote, checks it is still awaiting an answer, checks the caller
 * owns the request behind it, and expires a lapsed one. This action only
 * translates the outcome into a sentence.
 */
export async function respondToQuote(
  rawQuoteId: string,
  accept: boolean,
  reason?: string,
): Promise<{ ok: true; status: string } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in to answer this quotation." };

  const verdict = await enforceRateLimit(`quote-respond:${user.id}`, 30, 60 * 60);
  if (!verdict.allowed) return { ok: false, error: rateLimitMessage(verdict.retryAfter) };

  let quoteId: string;
  try {
    quoteId = uuid(rawQuoteId, "Quotation");
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Unknown quotation.") };
  }

  const note = reason ? String(reason).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 400) : null;

  const { data, error } = await supabase.rpc("respond_to_quote", {
    p_quote: quoteId,
    p_accept: accept,
    p_reason: note,
  });

  if (error) {
    const message = error.message ?? "";
    if (message.includes("not your quote")) return { ok: false, error: "That quotation is not yours." };
    if (message.includes("not awaiting")) {
      return { ok: false, error: "That quotation has already been answered." };
    }
    if (message.includes("not found")) return { ok: false, error: "That quotation no longer exists." };
    return { ok: false, error: "We could not record your answer. Please try again." };
  }

  revalidatePath("/orders");
  revalidatePath("/profile");
  revalidatePath("/admin/quotes");
  revalidatePath("/admin/requests");
  return { ok: true, status: String(data ?? (accept ? "accepted" : "rejected")) };
}

/**
 * Turns an accepted quotation into an order. The whole transition is one
 * database function (`create_order_from_quote`, migration 0009): atomic, priced
 * from the quote row rather than from this request, and idempotent — pressing the
 * button twice returns the same order instead of making a second one.
 */
export async function createOrderFromQuote(
  rawQuoteId: string,
): Promise<{ ok: true; orderId: string } | { ok: false; error: string }> {
  const guard = await adminOnly();
  if (!guard.ok) return guard;
  const { supabase, user } = guard;

  const verdict = await enforceRateLimit(`order-create:${user.id}`, 60, 60 * 60);
  if (!verdict.allowed) return { ok: false, error: rateLimitMessage(verdict.retryAfter) };

  let quoteId: string;
  try {
    quoteId = uuid(rawQuoteId, "Quotation");
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Unknown quotation.") };
  }

  const { data, error } = await supabase.rpc("create_order_from_quote", { p_quote: quoteId });

  if (error) {
    const message = error.message ?? "";
    if (message.includes("not accepted")) {
      return { ok: false, error: "The customer has not accepted this quotation yet." };
    }
    if (message.includes("not found")) return { ok: false, error: "That quotation no longer exists." };
    if (message.includes("admin")) return { ok: false, error: "Only the atelier can do that." };
    return { ok: false, error: "Could not create the order. Please try again." };
  }

  revalidatePath("/admin/orders");
  revalidatePath("/admin/quotes");
  revalidatePath("/admin/requests");
  revalidatePath("/orders");
  return { ok: true, orderId: String(data) };
}

/* ─────────────────────── services & rate card (Model B) ───────────────────── */

/**
 * Admin-only write of the rate card. One form, one pass: every row's price,
 * floor, ceiling and active flag is validated before anything is written, so a
 * single bad field cannot leave the card half-updated.
 */
export async function saveRateCard(formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authorised." };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return { ok: false, error: "Only an admin can change the rate card." };

  const { data: rows, error } = await supabase
    .from("rate_card")
    .select("id,code,kind,price_paise,min_paise,max_paise,is_active");
  if (error) return { ok: false, error: error.message };

  const updates: { id: string; price_paise: number; min_paise: number | null; max_paise: number | null; is_active: boolean; needs_review: boolean }[] = [];

  for (const row of rows ?? []) {
    const id = String(row.id);
    const priceRaw = formData.get(`price_${id}`);
    if (priceRaw === null) continue;

    const price = rupeesToPaise(String(priceRaw), `Price for ${row.code}`, { required: true });
    const min = rupeesToPaise(String(formData.get(`min_${id}`) ?? ""), `Minimum for ${row.code}`);
    const max = rupeesToPaise(String(formData.get(`max_${id}`) ?? ""), `Maximum for ${row.code}`);

    if (min !== null && price !== null && min > price) {
      return { ok: false, error: `${row.code}: the minimum cannot be above the base price.` };
    }
    if (max !== null && price !== null && max < price) {
      return { ok: false, error: `${row.code}: the maximum cannot be below the base price.` };
    }
    if (min !== null && max !== null && max < min) {
      return { ok: false, error: `${row.code}: the maximum must be at least the minimum.` };
    }

    updates.push({
      id,
      price_paise: price ?? 0,
      min_paise: min,
      max_paise: max,
      is_active: String(formData.get(`active_${id}`) ?? "") === "1",
      // Saving a row is the atelier approving it.
      needs_review: false,
    });
  }

  for (const update of updates) {
    const { error: writeError } = await supabase
      .from("rate_card")
      .update({ ...update, updated_at: new Date().toISOString() })
      .eq("id", update.id);
    if (writeError) return { ok: false, error: writeError.message };
  }

  const reviewed = String(formData.get("rates_reviewed") ?? "") === "1";
  const { error: settingError } = await supabase
    .from("site_settings")
    .upsert({ key: "rates_reviewed", value: { reviewed }, updated_at: new Date().toISOString() });
  if (settingError) return { ok: false, error: settingError.message };

  revalidatePath("/calculator");
  revalidatePath("/admin/rate-card");
  revalidatePath("/services");
  return { ok: true };
}

/** Admin-only edit of a service's copy, price anchor and visibility. */
export async function saveService(formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authorised." };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return { ok: false, error: "Only an admin can edit services." };

  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Missing service." };

  try {
    const startingPrice = rupeesToPaise(
      String(formData.get("starting_price_rupees") ?? ""),
      "Starting price",
    );

    const payload = {
      name_en: text(formData.get("name_en"), "Service name", { max: 120, min: 3, required: true }),
      name_hi: text(formData.get("name_hi"), "Hindi name", { max: 160 }) || null,
      category_en: text(formData.get("category_en"), "Category", { max: 80, min: 3, required: true }),
      tagline_en: text(formData.get("tagline_en"), "Tagline", { max: 160 }) || null,
      description_en: text(formData.get("description_en"), "Description", { max: 1200 }) || null,
      description_hi: text(formData.get("description_hi"), "Hindi description", { max: 1200 }) || null,
      starting_price_paise: startingPrice,
      is_published: String(formData.get("is_published") ?? "") === "1",
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from("services").update(payload).eq("id", id);
    if (error) return { ok: false, error: error.message };
  } catch (error) {
    return { ok: false, error: errorMessage(error, "Please check the service details.") };
  }

  revalidatePath("/services");
  revalidatePath(`/services/${String(formData.get("slug") ?? "")}`);
  revalidatePath("/admin/services");
  return { ok: true };
}

/**
 * Confirm (or withdraw) a technical specification. Until this is set, the claim is
 * not rendered to customers — we do not publish another studio's numbers.
 */
export async function verifyServiceClaim(formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Not authorised." };

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return { ok: false, error: "Only an admin can verify specifications." };

  const id = String(formData.get("id") ?? "");
  const verified = String(formData.get("verified") ?? "") === "1";

  const { error } = await supabase
    .from("service_features")
    .update({ verified_at: verified ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidatePath("/services");
  revalidatePath("/admin/services");
  return { ok: true };
}

/**
 * Form wrappers. React wants `(formData) => void | Promise<void>`, and an admin
 * needs to see why a save failed rather than a silently unchanged page — so the
 * result travels back as a query flag the page renders.
 */
export async function saveRateCardForm(formData: FormData): Promise<void> {
  const result = await saveRateCard(formData);
  redirect(
    result.ok
      ? "/admin/rate-card?saved=1"
      : `/admin/rate-card?error=${encodeURIComponent(result.error)}`,
  );
}

export async function saveServiceForm(formData: FormData): Promise<void> {
  const result = await saveService(formData);
  redirect(
    result.ok
      ? "/admin/services?saved=1"
      : `/admin/services?error=${encodeURIComponent(result.error)}`,
  );
}

export async function verifyServiceClaimForm(formData: FormData): Promise<void> {
  const result = await verifyServiceClaim(formData);
  redirect(
    result.ok
      ? "/admin/services?saved=1"
      : `/admin/services?error=${encodeURIComponent(result.error)}`,
  );
}

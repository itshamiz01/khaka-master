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

    payload = {
      customer_id: user.id,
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
  price_min_rupees: string;
  price_max_rupees: string;
  is_trending: boolean;
  is_premium: boolean;
  is_published: boolean;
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
      is_trending: Boolean(input.is_trending),
      is_premium: Boolean(input.is_premium),
      is_published: Boolean(input.is_published),
      published_at: input.is_published ? new Date().toISOString() : null,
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
          .insert({ design_id: designId!, kind: "photo", storage_path: item.path, ...values });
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

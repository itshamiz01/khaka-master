"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/* ─────────────────────────── auth ─────────────────────────── */

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

/* ─────────────────────── customer request ─────────────────── */

export type RequestResult = { ok: true; requestId: string } | { ok: false; error: string };

export async function submitRequest(formData: FormData): Promise<RequestResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in to send a request." };

  const num = (key: string) => {
    const raw = String(formData.get(key) ?? "").replace(/[^\d]/g, "");
    return raw ? Number(raw) * 100 : null; // rupees → paise (D1)
  };

  const { data: artisan } = await supabase
    .from("artisans")
    .select("id")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (!artisan) return { ok: false, error: "Unable to reach the atelier right now." };

  const service = String(formData.get("service") ?? "");
  const serviceKind = service === "digital" || service === "physical" ? service : null;

  const payload = {
    customer_id: user.id,
    artisan_id: artisan.id,
    service_kind: serviceKind,
    delivery_pref: serviceKind === "digital" ? ("digital" as const) : null,
    title: String(formData.get("title") ?? "").slice(0, 120) || null,
    garment_type: String(formData.get("garment_type") ?? "") || null,
    fabric: String(formData.get("fabric") ?? "") || null,
    colour: String(formData.get("colour") ?? "") || null,
    size_details: String(formData.get("size_details") ?? "") || null,
    quantity: Number(formData.get("quantity") ?? 1) || 1,
    budget_min_paise: num("budget_min"),
    budget_max_paise: num("budget_max"),
    deadline: String(formData.get("deadline") ?? "") || null,
    notes: String(formData.get("notes") ?? "") || null,
    status: "submitted" as const,
  };

  const { data: created, error } = await supabase
    .from("custom_requests")
    .insert(payload)
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };

  // Uploaded files were pushed to Storage by the browser; record the references.
  const mediaPaths = String(formData.get("media_paths") ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 8);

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

  const rupeesToPaise = (v: string) => {
    const n = Number(String(v).replace(/[^\d.]/g, ""));
    return Number.isFinite(n) ? Math.round(n * 100) : 0;
  };

  const { data: artisan } = await supabase
    .from("artisans")
    .select("id")
    .limit(1)
    .maybeSingle();
  if (!artisan) return { ok: false, error: "No artisan record found." };

  const base = {
    title: input.title.trim(),
    description: input.description.trim() || null,
    garment_type: input.garment_type || null,
    motif_style: input.motif_style || null,
    placement: input.placement || null,
    work_type: input.work_type || null,
    size_inches: input.size_inches ? Number(input.size_inches) : null,
    lead_time_days: input.lead_time_days ? Number(input.lead_time_days) : null,
    price_min_paise: rupeesToPaise(input.price_min_rupees),
    price_max_paise: input.price_max_rupees ? rupeesToPaise(input.price_max_rupees) : null,
    is_trending: input.is_trending,
    is_premium: input.is_premium,
    is_published: input.is_published,
    published_at: input.is_published ? new Date().toISOString() : null,
  };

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
  if (input.cover_path) {
    await supabase.from("design_media").update({ is_cover: false }).eq("design_id", designId!);
    await supabase.from("design_media").insert({
      design_id: designId!,
      kind: "photo",
      storage_path: input.cover_path,
      is_cover: true,
    });
  }

  // Patterns: keep rows the admin kept (with edited labels), insert new ones,
  // delete the ones removed in the form, and rewrite sort to match the UI order.
  if (input.patterns) {
    const { data: existing, error: patternError } = await supabase
      .from("design_media")
      .select("id, storage_path")
      .eq("design_id", designId!)
      .eq("is_cover", false);
    if (patternError) return { ok: false, error: patternError.message };

    const keptIds = new Set(input.patterns.map((item) => item.id).filter(Boolean) as string[]);
    const removed = (existing ?? []).filter((row) => !keptIds.has(row.id as string));
    if (removed.length) {
      const { error } = await supabase
        .from("design_media")
        .delete()
        .in("id", removed.map((row) => row.id as string));
      if (error) return { ok: false, error: error.message };
    }

    for (const [index, item] of input.patterns.entries()) {
      const values = {
        label: item.label?.trim() || null,
        reference: item.reference?.trim() || null,
        note: item.note?.trim() || null,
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
        if (error) return { ok: false, error: error.message };
      }
    }
  }

  revalidatePath("/designs");
  revalidatePath("/");
  revalidatePath(`/designs/${input.code}`);
  revalidatePath("/admin/designs");
  revalidatePath(`/admin/designs/${designId}`);
  return { ok: true, code: input.code };
}

export async function togglePublish(id: string, publish: boolean) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("designs")
    .update({ is_published: publish, published_at: publish ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin/designs");
  revalidatePath("/designs");
  revalidatePath("/");
  return { ok: true };
}

export async function toggleFavorite(designId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in to save designs." };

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

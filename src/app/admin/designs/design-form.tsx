"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ImagePlus, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { saveDesign } from "@/app/actions";
import type { Category, Design } from "@/lib/types";
import { coverOf, mediaUrl } from "@/lib/media";

export function DesignForm({
  categories,
  initial,
}: {
  categories: Category[];
  initial?: Design | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(
    initial ? (coverOf(initial) ? mediaUrl(coverOf(initial)!.storage_path) : null) : null,
  );
  const [published, setPublished] = useState(initial?.is_published ?? true);
  const [trending, setTrending] = useState(initial?.is_trending ?? false);
  const [premium, setPremium] = useState(initial?.is_premium ?? false);

  const garments = categories.filter((c) => c.kind === "garment");
  const motifs = categories.filter((c) => c.kind === "motif");
  const placements = categories.filter((c) => c.kind === "placement");
  const works = categories.filter((c) => c.kind === "work");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const form = new FormData(event.currentTarget);
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Session expired — sign in again.");

      let coverPath: string | undefined;

      if (coverFile) {
        const ext = coverFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("designs")
          .upload(path, coverFile, { cacheControl: "86400", upsert: false });
        if (uploadError) throw new Error(`Image upload failed: ${uploadError.message}`);
        coverPath = path;
      }

      const result = await saveDesign({
        id: initial?.id,
        code: initial?.code ?? "",
        title: String(form.get("title") ?? ""),
        description: String(form.get("description") ?? ""),
        garment_type: String(form.get("garment_type") ?? ""),
        motif_style: String(form.get("motif_style") ?? ""),
        placement: String(form.get("placement") ?? ""),
        work_type: String(form.get("work_type") ?? ""),
        size_inches: String(form.get("size_inches") ?? ""),
        lead_time_days: String(form.get("lead_time_days") ?? ""),
        price_min_rupees: String(form.get("price_min_rupees") ?? ""),
        price_max_rupees: String(form.get("price_max_rupees") ?? ""),
        is_trending: trending,
        is_premium: premium,
        is_published: published,
        cover_path: coverPath,
      });

      if (!result.ok) throw new Error(result.error);

      router.push("/admin/designs");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this design.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <div>
          <label className="label" htmlFor="title">Design title *</label>
          <input
            id="title"
            name="title"
            required
            defaultValue={initial?.title}
            className="field"
            placeholder="Heavy Bridal Neckline"
          />
        </div>

        <div>
          <label className="label" htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            rows={4}
            defaultValue={initial?.description ?? ""}
            className="field resize-y"
            placeholder="What is included — neckline, sleeve buti, border…"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="garment_type">Garment *</label>
            <select id="garment_type" name="garment_type" required defaultValue={initial?.garment_type ?? ""} className="field">
              <option value="" disabled>Select</option>
              {garments.map((c) => <option key={c.id} value={c.slug}>{c.name_en}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="placement">Placement</label>
            <select id="placement" name="placement" defaultValue={initial?.placement ?? ""} className="field">
              <option value="">Not specific</option>
              {placements.map((c) => <option key={c.id} value={c.slug}>{c.name_en}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="motif_style">Motif style</label>
            <select id="motif_style" name="motif_style" defaultValue={initial?.motif_style ?? ""} className="field">
              <option value="">Not specific</option>
              {motifs.map((c) => <option key={c.id} value={c.slug}>{c.name_en}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="work_type">Work type</label>
            <select id="work_type" name="work_type" defaultValue={initial?.work_type ?? ""} className="field">
              <option value="">Not specific</option>
              {works.map((c) => <option key={c.id} value={c.slug}>{c.name_en}</option>)}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="label" htmlFor="size_inches">Size (in)</label>
            <input id="size_inches" name="size_inches" inputMode="decimal" defaultValue={initial?.size_inches ?? ""} className="field" placeholder="12" />
          </div>
          <div>
            <label className="label" htmlFor="lead_time_days">Lead time (days)</label>
            <input id="lead_time_days" name="lead_time_days" inputMode="numeric" defaultValue={initial?.lead_time_days ?? ""} className="field" placeholder="14" />
          </div>
          <div>
            <label className="label" htmlFor="price_min_rupees">Price from (₹)</label>
            <input
              id="price_min_rupees"
              name="price_min_rupees"
              inputMode="numeric"
              defaultValue={initial ? Math.round(initial.price_min_paise / 100) : ""}
              className="field"
              placeholder="1800"
            />
          </div>
          <div>
            <label className="label" htmlFor="price_max_rupees">Price to (₹)</label>
            <input
              id="price_max_rupees"
              name="price_max_rupees"
              inputMode="numeric"
              defaultValue={initial?.price_max_paise ? Math.round(initial.price_max_paise / 100) : ""}
              className="field"
              placeholder="3200"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4 rounded-xl2 border border-line bg-pearl p-4">
          <Toggle label="Published" checked={published} onChange={setPublished} hint="Visible on the site" />
          <Toggle label="Trending" checked={trending} onChange={setTrending} hint="Shown on home page" />
          <Toggle label="Premium" checked={premium} onChange={setPremium} hint="Premium edit section" />
        </div>
      </div>

      <aside className="space-y-4">
        <div className="card p-4">
          <p className="label mb-2">Cover photo</p>
          <label
            htmlFor="cover"
            className="flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-sand/40 text-center transition-colors hover:border-gold"
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Cover preview" className="aspect-[4/5] w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 px-4 py-12">
                <ImagePlus className="h-5 w-5 text-gold-dark" aria-hidden />
                <span className="text-sm font-medium">Upload photo</span>
                <span className="text-[11px] text-muted">Daylight, flat fabric, no flash</span>
              </span>
            )}
            <input
              id="cover"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setCoverFile(file);
                if (file) setPreview(URL.createObjectURL(file));
              }}
            />
          </label>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            A sharp phone photo beats a pretty one. Shoot in daylight, fabric flat, no flash.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-wine/20 bg-wine/5 px-3.5 py-2.5 text-xs text-wine">
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {initial ? "Save changes" : "Create design"}
        </button>
        <Link href="/admin/designs" className="btn-quiet w-full text-xs">Cancel</Link>
      </aside>
    </form>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex min-w-[130px] flex-1 cursor-pointer items-start gap-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-line text-gold focus:ring-gold"
      />
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-[11px] text-muted">{hint}</span>
      </span>
    </label>
  );
}

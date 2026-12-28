"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ImagePlus, Loader2 } from "lucide-react";
import { saveDesign, uploadFile } from "@/app/actions";
import type { Category, Design } from "@/lib/types";
import { coverOf, mediaUrl } from "@/lib/media";

type PatternDraft = {
  id?: string;
  path: string;
  label: string;
  reference: string;
  note: string;
  file?: File;
  preview?: string;
};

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
  const [patterns, setPatterns] = useState<PatternDraft[]>(
    initial
      ? (initial.design_media ?? [])
          .filter((media) => !media.is_cover)
          .slice()
          .sort((a, b) => a.sort - b.sort)
          .map((media) => ({
            id: media.id,
            path: media.storage_path,
            label: media.label ?? "",
            reference: media.reference ?? "",
            note: media.note ?? "",
          }))
      : [],
  );
  const [preview, setPreview] = useState<string | null>(
    initial ? (coverOf(initial) ? mediaUrl(coverOf(initial)!.storage_path) : null) : null,
  );
  const [published, setPublished] = useState(initial?.is_published ?? true);
  const [setVerified, setSetVerified] = useState(initial?.patterns_verified ?? false);
  const [trending, setTrending] = useState(initial?.is_trending ?? false);
  const [premium, setPremium] = useState(initial?.is_premium ?? false);

  const garments = categories.filter((c) => c.kind === "garment");
  const motifs = categories.filter((c) => c.kind === "motif");
  const placements = categories.filter((c) => c.kind === "placement");
  const works = categories.filter((c) => c.kind === "work");

  function updatePattern(index: number, patch: Partial<PatternDraft>) {
    setPatterns((current) => current.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function movePattern(index: number, delta: number) {
    setPatterns((current) => {
      const next = [...current];
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const form = new FormData(event.currentTarget);

      let coverPath: string | undefined;

      if (coverFile) {
        const payload = new FormData();
        payload.set("folder", "covers");
        payload.set("file", coverFile);
        const result = await uploadFile(payload);
        if (!result.ok) throw new Error(result.error);
        coverPath = result.path;
      }

      // New pattern files are uploaded first, then referenced by path.
      const resolvedPatterns: {
        id?: string;
        path: string;
        label: string;
        reference: string;
        note: string;
      }[] = [];

      for (const pattern of patterns) {
        let path = pattern.path;
        if (pattern.file) {
          const payload = new FormData();
          payload.set("folder", "patterns");
          payload.set("file", pattern.file);
          const result = await uploadFile(payload);
          if (!result.ok) throw new Error(result.error);
          path = result.path;
        }
        resolvedPatterns.push({
          id: pattern.id,
          path,
          label: pattern.label,
          reference: pattern.reference,
          note: pattern.note,
        });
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
        complexity: String(form.get("complexity") ?? "") || undefined,
        price_min_rupees: String(form.get("price_min_rupees") ?? ""),
        price_max_rupees: String(form.get("price_max_rupees") ?? ""),
        is_trending: trending,
        is_premium: premium,
        is_published: published,
        patterns_verified: setVerified,
        cover_path: coverPath,
        patterns: resolvedPatterns,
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
            <label className="label" htmlFor="complexity">
              Design complexity *
            </label>
            <select
              id="complexity"
              name="complexity"
              className="field"
              defaultValue={initial?.complexity ?? "medium"}
            >
              <option value="simple">Simple / light — ₹200–₹250</option>
              <option value="medium">Normal / medium detail — ₹250–₹400</option>
              <option value="intricate">Heavy — ₹400–₹450</option>
              <option value="bridal">Very heavy / bridal — ₹450–₹500</option>
            </select>
            <p className="mt-1 text-[11px] leading-snug text-muted">
              Decides the price band. Keep the price inside the band shown here — the catalogue check below
              flags it if it is outside ₹200–₹500.
            </p>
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

        <div className="rounded-xl2 border border-gold/40 bg-gold-wash/40 p-4">
          <Toggle
            label="Khaka set verified"
            checked={setVerified}
            onChange={setSetVerified}
            hint="These patterns are the real, complete set for this design"
          />
          <p className="mt-2 text-[11px] leading-relaxed text-graphite">
            Customers are shown the pattern drawings and the pattern count only when this is on. Leave it
            off and the page still sells the design, but says the set is being verified — no guessed or
            borrowed images, ever.
          </p>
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
              <img src={preview} alt="Cover preview" className="aspect-[4/5] w-full bg-[#F7F2E8] object-contain" />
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

        <div className="rounded-xl2 border border-line bg-pearl p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Individual patterns</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                The motifs inside the hero image — neckline, vines, borders, butis. Order here is the
                order customers see.
              </p>
            </div>
            <span className="rounded-full bg-sand px-2 py-0.5 text-[10px] font-medium text-graphite">
              {patterns.length}
            </span>
          </div>

          {patterns.length > 0 && (
            <ul className="mt-3 space-y-2">
              {patterns.map((pattern, index) => (
                <li key={pattern.id ?? pattern.path} className="rounded-xl border border-line bg-ivory/70 p-2.5">
                  <div className="flex items-start gap-2.5">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-sand">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={pattern.preview ?? mediaUrl(pattern.path)}
                        alt={pattern.label || `Pattern ${index + 1}`}
                        className="h-full w-full object-contain p-1"
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input
                        aria-label={`Pattern ${index + 1} name`}
                        value={pattern.label}
                        onChange={(event) => updatePattern(index, { label: event.target.value })}
                        placeholder="Neckline scallop"
                        className="field px-2.5 py-1.5 text-xs"
                      />
                      <input
                        aria-label={`Pattern ${index + 1} reference`}
                        value={pattern.reference}
                        onChange={(event) => updatePattern(index, { reference: event.target.value })}
                        placeholder="KM-XXX-0000-P01"
                        className="field px-2.5 py-1.5 text-[11px]"
                      />
                      <input
                        aria-label={`Pattern ${index + 1} description`}
                        value={pattern.note}
                        onChange={(event) => updatePattern(index, { note: event.target.value })}
                        placeholder="One line the customer will read"
                        className="field px-2.5 py-1.5 text-[11px]"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => movePattern(index, -1)}
                        disabled={index === 0}
                        aria-label="Move pattern up"
                        className="rounded border border-line px-1.5 py-0.5 text-[10px] text-graphite disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => movePattern(index, 1)}
                        disabled={index === patterns.length - 1}
                        aria-label="Move pattern down"
                        className="rounded border border-line px-1.5 py-0.5 text-[10px] text-graphite disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => setPatterns((current) => current.filter((_, i) => i !== index))}
                        aria-label={`Remove pattern ${index + 1}`}
                        className="rounded border border-line px-1.5 py-0.5 text-[10px] text-wine"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-ivory/60 px-3 py-3 text-[11px] text-graphite transition-colors hover:border-gold hover:text-ink">
            <ImagePlus className="h-4 w-4" aria-hidden />
            Add pattern images
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(event) => {
                const picked = Array.from(event.target.files ?? []);
                if (!picked.length) return;
                const files = picked.filter((file) => {
                  const okType = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
                  const okSize = file.size <= 8 * 1024 * 1024;
                  if (!okType) setError(`${file.name} is not a JPG, PNG or WebP.`);
                  else if (!okSize) setError(`${file.name} is over 8 MB — resize it first.`);
                  return okType && okSize;
                });
                if (!files.length) return;
                setPatterns((current) => [
                  ...current,
                  ...files.map((file) => ({
                    path: "",
                    label: "",
                    reference: "",
                    note: "",
                    file,
                    preview: URL.createObjectURL(file),
                  })),
                ]);
                event.target.value = "";
              }}
            />
          </label>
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

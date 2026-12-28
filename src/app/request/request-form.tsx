"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ImagePlus, Loader2, X } from "lucide-react";
import { submitRequest, uploadFile } from "@/app/actions";
import { SET_MESSAGE, setSizeLabel } from "@/lib/khaka";
import { inr } from "@/lib/format";

type Category = { slug: string; name: string; kind: string };

/** A catalogue design the customer arrived from: one price, the whole set. */
export type PresetDesign = {
  id: string;
  code: string;
  title: string;
  pricePaise: number | null;
  patternCount: number;
};

/** The calculator's itemised choice, carried into the enquiry unchanged. */
export type PresetEstimate = {
  garment: string;
  garmentLabel: string;
  paper: string;
  paperLabel: string;
  pinning: string;
  pinningLabel: string;
  artwork: boolean;
  artworkLabel: string | null;
  quantity: number;
  perPiecePaise: number;
};

const MAX_FILES = 6;
const MAX_BYTES = 20 * 1024 * 1024;

export function RequestForm({
  categories,
  preset,
  estimate,
  presetService,
  serviceSlug,
}: {
  categories: Category[];
  preset?: PresetDesign;
  estimate?: PresetEstimate;
  presetService?: "digital" | "physical";
  serviceSlug?: string;
}) {
  const [service, setService] = useState<"digital" | "physical">(presetService ?? "physical");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // Item 25: one key per submission attempt. It survives a failed attempt (so a
  // retry of the same brief cannot duplicate) and is cleared on success (so the
  // *next* brief is a new row).
  const submissionKey = useRef<string | null>(null);

  const garments = categories.filter((c) => c.kind === "garment");

  function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    const next = [...files];
    for (const file of Array.from(incoming)) {
      if (next.length >= MAX_FILES) break;
      if (file.size > MAX_BYTES) {
        setError(`${file.name} is larger than 20 MB.`);
        continue;
      }
      next.push(file);
    }
    setFiles(next);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      // Files go up through a server action: same session, rules enforced server-side.
      const uploaded: string[] = [];
      for (const [index, file] of files.entries()) {
        setProgress(`Uploading ${index + 1} of ${files.length}…`);
        const payload = new FormData();
        payload.set("folder", "requests");
        payload.set("file", file);
        const result = await uploadFile(payload);
        if (!result.ok) throw new Error(result.error);
        uploaded.push(result.path);
      }

      formData.set("media_paths", uploaded.join(","));
      submissionKey.current ??= crypto.randomUUID();
      formData.set("idempotency", submissionKey.current);
      setProgress("Sending your request…");

      const result = await submitRequest(formData);
      if (!result.ok) {
        setError(result.error);
        setBusy(false);
        setProgress(null);
        return;
      }

      setDone(result.requestId);
      submissionKey.current = null;
      form.reset();
      setFiles([]);
      setProgress(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mt-8 max-w-xl rounded-xl2 border border-emerald/25 bg-emerald-light p-6 sm:p-8">
        <CheckCircle2 className="h-6 w-6 text-emerald" aria-hidden />
        <h2 className="mt-3 text-2xl">Request received</h2>
        <p className="mt-2 text-sm leading-relaxed text-graphite">
          We&apos;ve got it. You&apos;ll receive a written quote — cost, advance, production time and
          delivery date — usually within 24 hours. You can follow it from your account.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/orders" className="btn-primary">View my orders</Link>
          <Link href="/profile" className="btn-ghost">My profile</Link>
          <Link href="/designs" className="btn-ghost">Keep browsing</Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 grid gap-8 lg:grid-cols-[1.15fr_.85fr]">
      <div className="space-y-5">
        <fieldset>
          <legend className="label">What do you need?</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {[
              { value: "digital" as const, title: "Digital khaka", hint: "A tracing file you print and work from" },
              { value: "physical" as const, title: "Physical handwork", hint: "We embroider your fabric and ship it back" },
            ].map((option) => (
              <label
                key={option.value}
                className={`cursor-pointer rounded-xl border px-4 py-3 transition-colors ${
                  service === option.value
                    ? "border-ink bg-ink text-ivory"
                    : "border-line bg-pearl text-graphite hover:border-gold"
                }`}
              >
                <input
                  type="radio"
                  name="service"
                  value={option.value}
                  checked={service === option.value}
                  onChange={() => setService(option.value)}
                  className="sr-only"
                />
                <span className="block text-[13px] font-medium">{option.title}</span>
                <span className={`mt-0.5 block text-[11px] ${service === option.value ? "text-ivory/70" : "text-muted"}`}>
                  {option.hint}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {preset && (
          <div className="rounded-xl border border-gold/30 bg-gold-wash/70 px-4 py-3">
            <input type="hidden" name="design_id" value={preset.id} />
            <p className="text-[11px] uppercase tracking-wider text-gold-dark">This request is for</p>
            <p className="mt-0.5 text-sm font-medium text-ink">
              {preset.title} <span className="font-mono text-[11px] text-muted">{preset.code}</span>
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-graphite">
              {preset.patternCount > 0
                ? `${setSizeLabel(preset.patternCount)} for this design, delivered together. `
                : "The complete set of original khaka patterns for this design. "}
              {preset.pricePaise
                ? `${inr(preset.pricePaise)} for the whole set — patterns are never sold separately.`
                : "One quoted price for the whole set — patterns are never sold separately."}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{SET_MESSAGE}</p>
          </div>
        )}

        {estimate && (
          <div className="rounded-xl border border-line bg-pearl px-4 py-3">
            <input type="hidden" name="service_slug" value={serviceSlug ?? "calculator"} />
            <input type="hidden" name="garment_code" value={estimate.garment} />
            <input type="hidden" name="paper_grade" value={estimate.paper} />
            <input type="hidden" name="pinning" value={estimate.pinning} />
            <input type="hidden" name="custom_artwork" value={estimate.artwork ? "1" : "0"} />
            <p className="text-[11px] uppercase tracking-wider text-gold-dark">Your calculator estimate</p>
            <dl className="mt-1.5 space-y-1 text-[12px] text-graphite">
              <div className="flex justify-between gap-3">
                <dt>{estimate.garmentLabel}</dt>
                <dd className="text-ink">{inr(estimate.perPiecePaise)} per piece</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{estimate.paperLabel}</dt>
                <dd className="text-muted">paper</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>{estimate.pinningLabel}</dt>
                <dd className="text-muted">pinning</dd>
              </div>
              {estimate.artworkLabel && (
                <div className="flex justify-between gap-3">
                  <dt>{estimate.artworkLabel}</dt>
                  <dd className="text-muted">artwork</dd>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-line/70 pt-1">
                <dt>Quantity</dt>
                <dd className="text-ink">{estimate.quantity}</dd>
              </div>
            </dl>
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              An estimate, not a final price — the studio confirms it in the written quotation.
            </p>
          </div>
        )}

        <div>
          <label className="label" htmlFor="title">What is this for?</label>
          <input
            id="title"
            name="title"
            className="field"
            placeholder="Bridal lehenga blouse — daughter's wedding"
            maxLength={120}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="garment_type">Garment *</label>
            <select id="garment_type" name="garment_type" required className="field" defaultValue="">
              <option value="" disabled>Select garment</option>
              {garments.map((g) => (
                <option key={g.slug} value={g.slug}>{g.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="quantity">Quantity *</label>
            <input
              id="quantity"
              name="quantity"
              type="number"
              min={1}
              max={200}
              defaultValue={1}
              required
              className="field"
            />
          </div>
          <div>
            <label className="label" htmlFor="fabric">Fabric</label>
            <input id="fabric" name="fabric" className="field" placeholder="Raw silk, georgette…" />
          </div>
          <div>
            <label className="label" htmlFor="colour">Fabric colour</label>
            <input id="colour" name="colour" className="field" placeholder="Deep maroon, ivory…" />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="size_details">Size / measurements</label>
          <textarea
            id="size_details"
            name="size_details"
            rows={2}
            className="field resize-y"
            placeholder="Blouse 38, sleeve 10 in, or your usual size"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="budget_min">Budget from (₹)</label>
            <input id="budget_min" name="budget_min" inputMode="numeric" className="field" placeholder="2500" />
          </div>
          <div>
            <label className="label" htmlFor="budget_max">Budget to (₹)</label>
            <input id="budget_max" name="budget_max" inputMode="numeric" className="field" placeholder="4000" />
          </div>
          <div>
            <label className="label" htmlFor="deadline">Need it by</label>
            <input id="deadline" name="deadline" type="date" className="field" />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="notes">Anything else we should know?</label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            className="field resize-y"
            placeholder="Occasion, work density you like, references you've seen, delivery city…"
          />
        </div>
      </div>

      <aside className="space-y-5">
        <div className="card p-5">
          <p className="label mb-2">Reference images</p>
          <label
            htmlFor="references"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-sand/40 px-4 py-8 text-center transition-colors hover:border-gold"
          >
            <ImagePlus className="h-5 w-5 text-gold-dark" aria-hidden />
            <span className="text-sm font-medium">Add photos or sketches</span>
            <span className="text-[11px] text-muted">JPG, PNG or PDF · up to 6 files, 20 MB each</span>
            <input
              id="references"
              type="file"
              multiple
              accept="image/*,application/pdf"
              className="sr-only"
              onChange={(e) => addFiles(e.target.files)}
            />
          </label>

          {files.length > 0 && (
            <ul className="mt-3 space-y-2">
              {files.map((file, index) => (
                <li
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-sand/50 px-3 py-2 text-xs"
                >
                  <span className="truncate">{file.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => setFiles(files.filter((_, i) => i !== index))}
                    className="rounded-full p-1 text-muted hover:text-wine"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl2 border border-line bg-pearl p-5 text-xs leading-relaxed text-graphite">
          <p className="font-medium text-ink">What happens next</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-muted">
            <li>We check the reference and fabric constraints.</li>
            <li>You receive a written quote with advance and delivery date.</li>
            <li>Work begins after you accept and pay the advance.</li>
          </ol>
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-wine/20 bg-wine/5 px-3.5 py-2.5 text-xs text-wine">
            {error}
          </p>
        )}
        {progress && <p role="status" className="text-xs text-muted">{progress}</p>}

        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Send request
        </button>
        <p className="text-center text-[11px] text-muted">
          No payment is taken now. You only pay after accepting a quote.
        </p>
      </aside>
    </form>
  );
}

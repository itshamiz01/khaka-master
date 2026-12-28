"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Calculator, Check, FileText, Minus, MessageCircle, Plus } from "lucide-react";
import { estimate, type RateCard, type RateRow } from "@/lib/rates";
import { inr } from "@/lib/format";
import clsx from "clsx";

/**
 * The rate calculator — Model B pricing, live.
 *
 * No request is made when a selection changes: `estimate()` is pure and the whole
 * breakdown is recomputed in the browser, so the number moves the instant a radio
 * changes. The server re-computes the same figure from the database when the enquiry
 * is submitted, so a tampered page cannot invent a price.
 */
export function RateCalculator({
  card,
  whatsapp,
  signedIn,
}: {
  card: RateCard;
  whatsapp: string | null;
  signedIn: boolean;
}) {
  const [garmentCode, setGarmentCode] = useState(card.garments[0]?.code ?? "");
  const [paperCode, setPaperCode] = useState(card.papers[0]?.code ?? "");
  const [pinningCode, setPinningCode] = useState(card.pinning[0]?.code ?? "");
  const [artwork, setArtwork] = useState(false);
  const [quantity, setQuantity] = useState(1);

  const result = useMemo(
    () => estimate(card, { garmentCode, paperCode, pinningCode, artwork, quantity }),
    [card, garmentCode, paperCode, pinningCode, artwork, quantity],
  );

  const enquiryHref = `/request?${new URLSearchParams({
    service: "calculator",
    garment: garmentCode,
    paper: paperCode,
    pinning: pinningCode,
    artwork: artwork ? "1" : "0",
    qty: String(quantity),
  }).toString()}`;

  const step = "rounded-xl2 border border-line bg-pearl p-5";
  const legend = "text-[11px] font-medium uppercase tracking-[0.12em] text-gold-dark";

  return (
    <div className="grid gap-8 lg:grid-cols-[1.05fr_.95fr] lg:items-start">
      <div className="space-y-4">
        <fieldset className={step}>
          <legend className={legend}>Step 1 — Garment / khaka type</legend>
          <div className="mt-3 grid gap-2">
            {card.garments.map((option) => (
              <Choice
                key={option.code}
                name="garment"
                checked={garmentCode === option.code}
                onChange={() => setGarmentCode(option.code)}
                title={option.label_en}
                subtitle={option.label_hi}
                trailing={inr(option.price_paise)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className={step}>
          <legend className={legend}>Step 2 — Master paper grade</legend>
          <div className="mt-3 grid gap-2">
            {card.papers.map((option) => (
              <Choice
                key={option.code}
                name="paper"
                checked={paperCode === option.code}
                onChange={() => setPaperCode(option.code)}
                title={option.label_en}
                subtitle={option.description_en}
                trailing={option.price_paise ? `+${inr(option.price_paise)}` : "Included"}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className={step}>
          <legend className={legend}>Step 3 — Micro-pinning</legend>
          <div className="mt-3 grid gap-2">
            {card.pinning.map((option) => (
              <Choice
                key={option.code}
                name="pinning"
                checked={pinningCode === option.code}
                onChange={() => setPinningCode(option.code)}
                title={option.label_en}
                subtitle={option.description_en}
                trailing={option.price_paise ? `+${inr(option.price_paise)}` : "No extra charge"}
              />
            ))}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            Pinning perforates the khaka so powder passes through. Tracing leaves a solid line and needs
            carbon or a light table instead — cheaper, but the khaka cannot be rubbed onto fabric.
          </p>
        </fieldset>

        <fieldset className={step}>
          <legend className={legend}>Step 4 — Custom artwork</legend>
          {card.artwork[0] ? (
            <label className="mt-3 flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={artwork}
                onChange={(event) => setArtwork(event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#1c1a17]"
              />
              <span>
                <span className="block text-[13px] font-medium text-ink">
                  {card.artwork[0].label_en}
                  <span className="ml-2 text-[11px] font-normal text-gold-dark">
                    +{inr(card.artwork[0].price_paise)}
                  </span>
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                  {card.artwork[0].description_en ??
                    "A new concept drawn from your brief rather than adapted from an existing design."}{" "}
                  Large or unusually detailed concepts are quoted separately.
                </span>
              </span>
            </label>
          ) : (
            <p className="mt-3 text-[12px] text-muted">Custom artwork is not available right now.</p>
          )}
        </fieldset>

        <fieldset className={step}>
          <legend className={legend}>Step 5 — Quantity</legend>
          <div className="mt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              aria-label="Decrease quantity"
              className="grid h-9 w-9 place-items-center rounded-full border border-line text-graphite transition-colors hover:border-gold disabled:opacity-40"
            >
              <Minus className="h-4 w-4" aria-hidden />
            </button>
            <input
              type="number"
              min={1}
              max={500}
              value={quantity}
              onChange={(event) => {
                const next = Number(event.target.value);
                setQuantity(Number.isFinite(next) ? Math.min(500, Math.max(1, Math.floor(next))) : 1);
              }}
              aria-label="Quantity"
              className="w-16 rounded-xl border border-line bg-ivory px-3 py-2 text-center text-sm"
            />
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(500, q + 1))}
              disabled={quantity >= 500}
              aria-label="Increase quantity"
              className="grid h-9 w-9 place-items-center rounded-full border border-line text-graphite transition-colors hover:border-gold disabled:opacity-40"
            >
              <Plus className="h-4 w-4" aria-hidden />
            </button>
            <span className="text-[11px] text-muted">pieces</span>
          </div>
        </fieldset>
      </div>

      {/* Live breakdown */}
      <div className="lg:sticky lg:top-24">
        <div className="rounded-xl2 border border-gold/30 bg-gold-wash/40 p-6">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-gold-dark" aria-hidden />
            <h2 className="font-display text-xl text-ink">Your estimate</h2>
          </div>

          <dl className="mt-4 space-y-2 text-[13px]">
            {result.ok ? (
              <>
                {result.lines.map((line) => (
                  <div key={line.kind} className="flex items-baseline justify-between gap-3">
                    <dt className="text-graphite">{line.label}</dt>
                    <dd className="shrink-0 text-ink">
                      {line.paise ? inr(line.paise) : <span className="text-muted">included</span>}
                    </dd>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-3 border-t border-gold/25 pt-2">
                  <dt className="text-graphite">Per piece × {result.quantity}</dt>
                  <dd className="shrink-0 text-ink">{inr(result.perPiecePaise)}</dd>
                </div>
              </>
            ) : (
              <p className="text-[12px] text-wine">{result.error}</p>
            )}
          </dl>

          <div className="mt-4 border-t border-gold/30 pt-4" aria-live="polite">
            <p className="text-[11px] uppercase tracking-wider text-gold-dark">Estimated total</p>
            <p className="mt-0.5 font-display text-4xl text-ink">
              {result.ok ? inr(result.totalPaise) : "—"}
            </p>
            {result.ok && result.range !== "ok" && (
              <p className="mt-2 text-[11px] leading-relaxed text-wine">
                {result.range === "below-min"
                  ? "Below our minimum ticket for this garment — the studio will confirm the final figure."
                  : "Above the listed range for this garment — this will be quoted individually."}
              </p>
            )}
            {result.needsReview && (
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                Introductory reference rates. The studio confirms the final price in writing before any
                work starts.
              </p>
            )}
          </div>

          <div className="mt-5 space-y-2">
            {whatsapp && result.ok ? (
              <a
                href={`${whatsapp.split("?")[0]}?text=${encodeURIComponent(result.whatsappMessage)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={clsx("btn-primary w-full justify-center", !result.ok && "pointer-events-none opacity-50")}
              >
                <MessageCircle className="h-4 w-4" aria-hidden /> Book this estimate on WhatsApp
              </a>
            ) : (
              <p className="rounded-xl border border-line bg-pearl px-4 py-3 text-[11px] text-muted">
                WhatsApp is not configured, so the estimate cannot be sent from here. Use the enquiry form.
              </p>
            )}

            <Link href={enquiryHref} className="btn-ghost w-full justify-center">
              <FileText className="h-4 w-4" aria-hidden />
              {signedIn ? "Submit full design enquiry" : "Sign in to submit the enquiry"}
            </Link>
          </div>

          <ul className="mt-4 space-y-1.5">
            {[
              "Estimates, not invoices — fabric, size and density can change the final quote.",
              "Paper and pinning charges are listed separately on your quotation.",
              "Ready-made designs are priced differently: one price for the complete khaka set.",
            ].map((line) => (
              <li key={line} className="flex gap-2 text-[11px] leading-relaxed text-muted">
                <Check className="mt-[2px] h-3 w-3 shrink-0 text-emerald" aria-hidden />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Choice({
  name,
  checked,
  onChange,
  title,
  subtitle,
  trailing,
}: {
  name: string;
  checked: boolean;
  onChange: () => void;
  title: string;
  subtitle?: string | null;
  trailing?: string;
}) {
  return (
    <label
      className={clsx(
        "flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors",
        checked ? "border-gold bg-ivory" : "border-line bg-ivory/60 hover:border-gold/60",
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onChange}
        className="mt-1 h-3.5 w-3.5 shrink-0 accent-[#1c1a17]"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium leading-snug text-ink">{title}</span>
        {subtitle && (
          <span className="mt-0.5 block text-[11px] leading-relaxed text-muted" lang="hi">
            {subtitle}
          </span>
        )}
      </span>
      {trailing && <span className="shrink-0 text-[12px] text-graphite">{trailing}</span>}
    </label>
  );
}

export type { RateRow };

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { respondToQuote } from "@/app/actions";
import type { PendingQuote } from "@/lib/types";
import { formatDate, inr } from "@/lib/format";

const OUTCOME: Record<string, { tone: string; headline: string; body: string }> = {
  accepted: {
    tone: "border-emerald/30 bg-emerald-light/60 text-emerald",
    headline: "Accepted.",
    body: "We have your answer. The atelier confirms the production dates and your order appears here with its own timeline.",
  },
  rejected: {
    tone: "border-line bg-sand text-graphite",
    headline: "Declined.",
    body: "Thanks for telling us — the atelier sees your note and can send a revised quotation.",
  },
  expired: {
    tone: "border-gold/40 bg-gold-wash/70 text-gold-dark",
    headline: "This quotation lapsed.",
    body: "It passed its validity date before you answered. Ask the atelier for a fresh one and they will send a new version.",
  },
};

export function QuoteResponse({ quote }: { quote: PendingQuote }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);

  const answer = (accept: boolean) => {
    setError(null);
    startTransition(async () => {
      const result = await respondToQuote(quote.id, accept, accept ? undefined : reason);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOutcome(result.status);
      router.refresh();
    });
  };

  if (outcome) {
    const copy = OUTCOME[outcome] ?? OUTCOME.accepted;
    return (
      <div className={`rounded-xl2 border px-4 py-3 ${copy.tone}`}>
        <p className="text-sm font-medium">{copy.headline}</p>
        <p className="mt-1 text-[11px] leading-relaxed">{copy.body}</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl2 border border-gold/40 bg-gold-wash/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.12em] text-gold-dark">
            Quotation v{quote.version}
            {quote.valid_until ? ` · valid until ${formatDate(quote.valid_until)}` : ""}
          </p>
          <p className="mt-1 text-sm font-medium text-ink">{quote.request_title || "Your custom request"}</p>
          <p className="mt-1 text-[12px] text-graphite">
            {inr(quote.amount_paise)} + {inr(quote.shipping_paise)} shipping ·{" "}
            <strong className="text-ink">{inr(quote.amount_paise + quote.shipping_paise)} total</strong> ·{" "}
            {inr(quote.advance_paise)} now, balance before dispatch
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            About {quote.production_days} days
            {quote.delivery_date ? `, ready by ${formatDate(quote.delivery_date)}` : ""}
          </p>
          {quote.notes && (
            <p className="mt-2 whitespace-pre-line rounded-lg bg-pearl/80 px-3 py-2 text-[11px] leading-relaxed text-graphite">
              {quote.notes}
            </p>
          )}
        </div>

        {!declining && (
          <div className="flex shrink-0 gap-2">
            <button type="button" className="btn-primary text-xs" onClick={() => answer(true)} disabled={pending}>
              <Check className="h-3.5 w-3.5" aria-hidden />
              {pending ? "Sending…" : "Accept"}
            </button>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => setDeclining(true)}
              disabled={pending}
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              Decline
            </button>
          </div>
        )}
      </div>

      {declining && (
        <div className="mt-3 rounded-lg border border-line bg-pearl p-3">
          <label className="label" htmlFor={`reason-${quote.id}`}>
            Anything we should know? (optional)
          </label>
          <textarea
            id={`reason-${quote.id}`}
            className="field min-h-16 text-xs"
            maxLength={400}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Too high for my budget, dates do not work, want a different design…"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => answer(false)}
              disabled={pending}
            >
              {pending ? "Sending…" : "Send decline"}
            </button>
            <button type="button" className="btn-ghost text-xs text-muted" onClick={() => setDeclining(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-[11px] text-wine">{error}</p>}
    </div>
  );
}

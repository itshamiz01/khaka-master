"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Calculator, Send } from "lucide-react";
import { saveQuote, sendQuote } from "@/app/actions";
import { defaultAdvancePaise, quoteTotals, suggestDeliveryDate, suggestValidUntil } from "@/lib/quote";
import { inr } from "@/lib/format";

/**
 * The quotation builder. One screen, the numbers visible as they are typed.
 *
 * The arithmetic on this screen is a *preview* of what the server will store —
 * `saveQuote` re-derives every total from the submitted rupees with
 * `quoteTotals`, so a tampered form cannot put a wrong number in the database.
 * Saving makes a **draft**; sending is a second, explicit press.
 */
export function QuoteBuilder({
  requestId,
  budgetHintPaise,
  defaultProductionDays = 21,
}: {
  requestId: string;
  budgetHintPaise: number | null;
  defaultProductionDays?: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [fee, setFee] = useState("");
  const [shipping, setShipping] = useState("0");
  const [advance, setAdvance] = useState("");
  const [days, setDays] = useState(String(defaultProductionDays));
  const [delivery, setDelivery] = useState(() => suggestDeliveryDate(defaultProductionDays));
  const [validUntil, setValidUntil] = useState(() => suggestValidUntil());
  const [notes, setNotes] = useState("");
  const [deliveryTouched, setDeliveryTouched] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ quoteId: string; version: number; sent: boolean } | null>(null);

  const rupees = (value: string) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) : 0;
  };

  const totals = useMemo(() => {
    const amountPaise = rupees(fee);
    const shippingPaise = rupees(shipping);
    const advancePaise = advance.trim() ? rupees(advance) : defaultAdvancePaise(amountPaise + shippingPaise);
    return { ...quoteTotals({ amountPaise, shippingPaise, advancePaise }), amountPaise, shippingPaise };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fee, shipping, advance]);

  const onDaysChange = (value: string) => {
    setDays(value);
    const parsed = Number(value);
    if (!deliveryTouched && Number.isFinite(parsed) && parsed > 0) {
      setDelivery(suggestDeliveryDate(parsed));
    }
  };

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);

    startTransition(async () => {
      const result = await saveQuote(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved({ quoteId: result.quoteId, version: result.version, sent: false });
      router.refresh();
    });
  };

  const onSend = () => {
    if (!saved) return;
    setError(null);
    startTransition(async () => {
      const result = await sendQuote(saved.quoteId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved({ ...saved, sent: true });
      router.refresh();
    });
  };

  if (saved?.sent) {
    return (
      <div className="rounded-xl2 border border-emerald/30 bg-emerald-light/60 p-5">
        <p className="text-sm font-medium text-emerald">Quotation v{saved.version} sent.</p>
        <p className="mt-1 text-xs leading-relaxed text-graphite">
          It sits in the customer&apos;s orders screen until {validUntil ? `it lapses` : "they answer"} — they
          accept or decline with one tap, and an accepted quotation can be turned into an order from here or
          from the quotations list.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/admin/quotes" className="btn-ghost text-xs">
            Open quotations
          </Link>
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => {
              setSaved(null);
              setFee("");
              setNotes("");
            }}
          >
            Build another version
          </button>
        </div>
      </div>
    );
  }

  if (saved) {
    return (
      <div className="rounded-xl2 border border-line bg-pearl p-5">
        <p className="text-sm font-medium text-ink">Draft v{saved.version} saved.</p>
        <p className="mt-1 text-xs leading-relaxed text-graphite">
          The customer cannot see a draft. Sending retires any earlier quotation still waiting on them, so
          they only ever hold one live price.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary text-xs" onClick={onSend} disabled={pending}>
            <Send className="h-3.5 w-3.5" aria-hidden />
            {pending ? "Sending…" : "Send to customer"}
          </button>
          <button type="button" className="btn-ghost text-xs" onClick={() => setSaved(null)} disabled={pending}>
            Edit draft
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-wine">{error}</p>}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-xl2 border border-line bg-pearl p-5">
      <input type="hidden" name="request_id" value={requestId} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="amount">
            Design fee (₹) *
          </label>
          <input
            id="amount"
            name="amount"
            className="field"
            inputMode="decimal"
            required
            value={fee}
            onChange={(event) => setFee(event.target.value)}
            placeholder={budgetHintPaise ? `their budget was around ${inr(budgetHintPaise)}` : "e.g. 12000"}
          />
          <p className="mt-1 text-[11px] text-muted">
            Handwork, khaka drawing and finishing — not shipping, which has its own line.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="shipping">
            Shipping (₹)
          </label>
          <input
            id="shipping"
            name="shipping"
            className="field"
            inputMode="decimal"
            value={shipping}
            onChange={(event) => setShipping(event.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="advance">
            Advance (₹)
          </label>
          <input
            id="advance"
            name="advance"
            className="field"
            inputMode="decimal"
            value={advance}
            onChange={(event) => setAdvance(event.target.value)}
            placeholder="leave blank for half"
          />
          <p className="mt-1 text-[11px] text-muted">
            Balance {inr(totals.balancePaise)} due before dispatch.
          </p>
        </div>

        <div>
          <label className="label" htmlFor="production_days">
            Days needed
          </label>
          <input
            id="production_days"
            name="production_days"
            className="field"
            type="number"
            min={1}
            max={180}
            value={days}
            onChange={(event) => onDaysChange(event.target.value)}
          />
        </div>

        <div>
          <label className="label" htmlFor="delivery_date">
            Delivery on
          </label>
          <input
            id="delivery_date"
            name="delivery_date"
            className="field"
            type="date"
            value={delivery}
            onChange={(event) => {
              setDeliveryTouched(true);
              setDelivery(event.target.value);
            }}
          />
        </div>

        <div>
          <label className="label" htmlFor="valid_until">
            Price valid until
          </label>
          <input
            id="valid_until"
            name="valid_until"
            className="field"
            type="date"
            value={validUntil}
            onChange={(event) => setValidUntil(event.target.value)}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="label" htmlFor="notes">
            Note to the customer
          </label>
          <textarea
            id="notes"
            name="notes"
            className="field min-h-24"
            maxLength={1200}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="What is included, what is not — fabric, lining, dupatta, rework policy."
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/30 bg-gold-wash/50 px-4 py-3">
        <div className="flex items-center gap-2 text-[11px] text-gold-dark">
          <Calculator className="h-3.5 w-3.5" aria-hidden />
          <span>
            Total <strong className="text-ink">{inr(totals.totalPaise)}</strong> · advance{" "}
            <strong className="text-ink">{inr(totals.advancePaise)}</strong> · balance{" "}
            <strong className="text-ink">{inr(totals.balancePaise)}</strong>
          </span>
        </div>
        <button type="submit" className="btn-primary text-xs" disabled={pending}>
          {pending ? "Saving…" : "Save draft"}
        </button>
      </div>

      {error && (
        <p className="mt-3 rounded-lg border border-wine/20 bg-wine/5 px-3 py-2 text-xs text-wine">{error}</p>
      )}
    </form>
  );
}

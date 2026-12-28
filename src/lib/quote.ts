/**
 * Quotation arithmetic — the only place money is added up.
 *
 * Every value here is integer paise (decision D1) and every function is pure, so
 * the builder in the admin UI, the server action that stores the quote, and the
 * tests all agree by construction. Never compute a total from rupee floats.
 *
 * The business rule encoded: a quotation is a *design fee plus shipping*, with an
 * advance taken up front and the balance due before dispatch. The advance is never
 * more than the total, and a total is never negative — both are enforced here and
 * again in the action, because a wrong number on a quote is a phone call and an
 * argument, not a bug report.
 */

export type QuoteStatus = "draft" | "sent" | "accepted" | "rejected" | "expired" | "superseded";

export type QuoteTotals = {
  /** What the customer pays in total, shipping included. */
  totalPaise: number;
  /** Taken before work begins. */
  advancePaise: number;
  /** Due before dispatch. */
  balancePaise: number;
};

export function quoteTotals({
  amountPaise,
  shippingPaise,
  advancePaise,
}: {
  amountPaise: number;
  shippingPaise: number;
  advancePaise: number;
}): QuoteTotals {
  const totalPaise = Math.max(0, Math.round(amountPaise) + Math.round(shippingPaise));
  const advance = Math.min(totalPaise, Math.max(0, Math.round(advancePaise)));
  return { totalPaise, advancePaise: advance, balancePaise: totalPaise - advance };
}

/** Half up front, rounded to a whole rupee — ₹4,050 rather than ₹4,049.99. */
export function defaultAdvancePaise(totalPaise: number): number {
  const half = Math.round(Math.max(0, totalPaise) / 2);
  return Math.round(half / 100) * 100;
}

/** ISO date (YYYY-MM-DD) for "today" in the atelier's timezone, not the server's. */
export function todayIso(from: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(from);
}

export function addDaysIso(iso: string, days: number): string {
  const [year, month, day] = iso.split("-").map(Number);
  const base = Date.UTC(year, month - 1, day);
  const next = new Date(base + Math.round(days) * 86_400_000);
  return next.toISOString().slice(0, 10);
}

/** Delivery = today + production days. */
export function suggestDeliveryDate(productionDays: number, from: Date = new Date()): string {
  return addDaysIso(todayIso(from), Math.max(1, Math.round(productionDays)));
}

/** A week to decide is the default; the admin can shorten it. */
export function suggestValidUntil(from: Date = new Date(), days = 7): string {
  return addDaysIso(todayIso(from), Math.max(1, Math.round(days)));
}

/**
 * The state a customer should be shown.
 *
 * `sent` past its `valid_until` reads as expired even before a job flips the row —
 * `respond_to_quote` does that flip when the customer tries to answer, but the list
 * must not offer "Accept" on a lapsed quote.
 */
export function quoteState(
  status: string,
  validUntil: string | null,
  today: string = todayIso(),
): "draft" | "awaiting" | "accepted" | "declined" | "expired" | "superseded" {
  switch (status) {
    case "draft":
      return "draft";
    case "sent":
      return validUntil && validUntil < today ? "expired" : "awaiting";
    case "accepted":
      return "accepted";
    case "rejected":
      return "declined";
    case "expired":
      return "expired";
    default:
      return "superseded";
  }
}

/** Percentage of the total taken up front, for a progress-style display. */
export function advanceShare(advancePaise: number, totalPaise: number): number {
  if (totalPaise <= 0) return 0;
  return Math.min(100, Math.round((advancePaise / totalPaise) * 100));
}

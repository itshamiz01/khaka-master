import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { FileText, Wallet } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listQuotes } from "@/lib/queries";
import { Pager } from "@/components/pager";
import { formatDate, inr, statusLabel } from "@/lib/format";
import { DataModeBanner } from "@/components/data-mode-banner";
import { QuoteActions } from "@/components/quote-actions";

export const metadata = { title: "Quotations" };

const TONE: Record<string, string> = {
  draft: "bg-sand text-graphite",
  sent: "bg-gold-wash text-gold-dark",
  accepted: "bg-emerald-light text-emerald",
  rejected: "bg-wine/10 text-wine",
  expired: "bg-sand text-graphite",
  superseded: "bg-sand text-muted",
};

export default async function AdminQuotesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const { rows: quotes, total, page, perPage } = await listQuotes(supabase, {
    page: Number(sp.page ?? 1) || 1,
  });

  return (
    <div className="mx-auto max-w-6xl">
      <DataModeBanner />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px]">Quotations</h1>
          <p className="mt-1 text-[13px] text-graphite">
            Every version is kept. Accepting one locks the price of that order.
          </p>
        </div>
        <span className="rounded-full border border-line bg-pearl px-3 py-1.5 text-[11px] text-muted">
          {total} {total === 1 ? "quotation" : "quotations"}
        </span>
      </div>

      {quotes.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            icon={Wallet}
            title="No quotations yet."
            body="A quotation starts from a customer's enquiry. Open the request, price it there, send it — the customer accepts or declines from their own orders screen."
            action={{ href: "/admin/requests", label: "Open enquiries" }}
            secondary={{ href: "/designs", label: "Open the catalogue" }}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {quotes.map((quote) => (
            <div
              key={quote.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl2 border border-line/80 bg-pearl px-5 py-4"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                  <FileText className="h-3.5 w-3.5 text-gold-dark" aria-hidden />
                  {quote.request_id ? (
                    <Link
                      href={`/admin/requests/${quote.request_id}/quote`}
                      className="underline decoration-line underline-offset-4 hover:decoration-gold"
                    >
                      {quote.request_title || "Quotation"}
                    </Link>
                  ) : (
                    (quote.request_title || "Quotation")
                  )}
                  <span className="rounded-full bg-sand px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-graphite">
                    v{quote.version}
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-muted">
                  {quote.customer_name || "Unknown customer"} · created {formatDate(quote.created_at)}
                  {quote.valid_until ? ` · valid until ${formatDate(quote.valid_until)}` : ""}
                </p>
              </div>

              <div className="flex items-center gap-5">
                <div className="text-right">
                  <p className="text-[13px] font-medium text-ink">{inr(quote.amount_paise)}</p>
                  <p className="text-[10px] text-muted">advance {inr(quote.advance_paise)}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-medium ${
                    TONE[quote.status] ?? "bg-sand text-graphite"
                  }`}
                >
                  {statusLabel(quote.status)}
                </span>
                <QuoteActions
                  quoteId={quote.id}
                  version={quote.version}
                  status={quote.status}
                  orderId={quote.order_id}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <Pager page={page} perPage={perPage} total={total} pathname="/admin/quotes" searchParams={sp} />

      <p className="mt-4 rounded-xl2 border border-gold/30 bg-gold-wash/60 px-4 py-3 text-[11px] leading-relaxed text-gold-dark">
        One live quotation per request: sending v3 retires v2 automatically, and every version stays in the
        history. An accepted quotation becomes an order exactly once — the price is read from the quote row by
        the database, not from this screen.
      </p>
    </div>
  );
}

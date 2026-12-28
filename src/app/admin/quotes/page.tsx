import Link from "next/link";
import { FileText, Wallet } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listQuotes } from "@/lib/queries";
import { Pager } from "@/components/pager";
import { formatDate, inr, statusLabel } from "@/lib/format";
import { DataModeBanner } from "@/components/data-mode-banner";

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
        <div className="mt-6 rounded-xl2 border border-dashed border-line bg-pearl/60 px-6 py-16 text-center">
          <Wallet className="mx-auto h-6 w-6 text-muted" aria-hidden />
          <p className="mt-3 font-display text-2xl">No quotations yet.</p>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-graphite">
            Quotations are built from a customer enquiry. The builder itself is the next thing on the
            list — until it exists, quoting happens on WhatsApp and gets recorded here.
          </p>
          <Link href="/admin/requests" className="btn-ghost mt-5 inline-flex">
            Open enquiries
          </Link>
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
                  {quote.request_title || "Quotation"}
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
              </div>
            </div>
          ))}
        </div>
      )}

      <Pager page={page} perPage={perPage} total={total} pathname="/admin/quotes" searchParams={sp} />

      <p className="mt-4 rounded-xl2 border border-gold/30 bg-gold-wash/60 px-4 py-3 text-[11px] leading-relaxed text-gold-dark">
        Sending, accepting and revising a quotation are M2 features. The versioning rules they must
        obey (one ID per version, previous versions kept, accepted price frozen, later changes recorded
        as amendments) are already enforced by the database.
      </p>
    </div>
  );
}

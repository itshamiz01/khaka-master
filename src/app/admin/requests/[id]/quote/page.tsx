import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ImageIcon } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listQuotesForRequest } from "@/lib/queries";
import { mediaUrl } from "@/lib/media";
import { formatDate, inr, inrRange, statusLabel, titleCase } from "@/lib/format";
import { QuoteBuilder } from "@/components/quote-builder";
import { QuoteActions } from "@/components/quote-actions";

export const metadata = { title: "Build a quotation" };

const TONE: Record<string, string> = {
  draft: "bg-sand text-graphite",
  sent: "bg-gold-wash text-gold-dark",
  accepted: "bg-emerald-light text-emerald",
  rejected: "bg-wine/10 text-wine",
  expired: "bg-sand text-graphite",
  superseded: "bg-sand text-muted",
};

/**
 * The quotation builder for one enquiry.
 *
 * Everything the atelier needs to price the job is on the left — including the
 * customer's own budget and deadline, so the first version usually lands close.
 * The right side is the form, then the full version history beneath it: a quote
 * that ran out, or was declined, stays on the record and can be revised into v+1
 * rather than deleted.
 */
export default async function BuildQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin(`/admin/requests/${id}/quote`);

  const { data, error } = await supabase
    .from("custom_requests")
    .select(
      "id,title,garment_type,fabric,colour,quantity,status,service_kind,budget_min_paise,budget_max_paise,deadline,notes,created_at," +
        "profiles!custom_requests_customer_id_fkey(full_name,phone,email)," +
        "request_media(id,kind,storage_path)",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) notFound();

  const request = data as unknown as {
    id: string;
    title: string | null;
    garment_type: string | null;
    fabric: string | null;
    colour: string | null;
    quantity: number;
    status: string;
    service_kind: string | null;
    budget_min_paise: number | null;
    budget_max_paise: number | null;
    deadline: string | null;
    notes: string | null;
    created_at: string;
    profiles: { full_name: string | null; phone: string | null; email: string | null } | null;
    request_media: { id: string; kind: string; storage_path: string }[];
  };

  const quotes = await listQuotesForRequest(supabase, request.id);

  const budgetHint =
    request.budget_min_paise && request.budget_max_paise
      ? Math.round((request.budget_min_paise + request.budget_max_paise) / 2)
      : (request.budget_max_paise ?? request.budget_min_paise ?? null);

  const live = quotes.find((quote) => ["draft", "sent", "accepted"].includes(quote.status));

  // Provisional: enough days to clear the customer's deadline, else three weeks.
  const suggestedDays = request.deadline
    ? Math.max(7, Math.min(90, Math.ceil((new Date(request.deadline).getTime() - Date.now()) / 86_400_000)))
    : 21;

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/admin/requests" className="inline-flex items-center gap-1.5 text-[11px] text-muted hover:text-ink">
        <ArrowLeft className="h-3 w-3" aria-hidden />
        All requests
      </Link>

      <header className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px]">{request.title || `${titleCase(request.garment_type)} request`}</h1>
          <p className="mt-1 text-[13px] text-graphite">
            {request.profiles?.full_name || "Customer"}
            {request.profiles?.phone ? ` · ${request.profiles.phone}` : ""} · asked {formatDate(request.created_at)}
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] ${TONE[request.status] ?? "bg-sand text-graphite"}`}>
          {request.status}
        </span>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        {/* ── the brief ── */}
        <section className="space-y-4">
          <div className="rounded-xl2 border border-line bg-pearl p-5">
            <h2 className="text-[11px] uppercase tracking-[0.12em] text-muted">The brief</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              <div>
                <dt className="text-muted">Garment</dt>
                <dd>{titleCase(request.garment_type)}</dd>
              </div>
              <div>
                <dt className="text-muted">Quantity</dt>
                <dd>{request.quantity}</dd>
              </div>
              <div>
                <dt className="text-muted">Fabric</dt>
                <dd>{request.fabric || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">Colour</dt>
                <dd>{request.colour || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted">Budget</dt>
                <dd>{inrRange(request.budget_min_paise, request.budget_max_paise)}</dd>
              </div>
              <div>
                <dt className="text-muted">Needed by</dt>
                <dd>{request.deadline ? formatDate(request.deadline) : "Not set"}</dd>
              </div>
              <div>
                <dt className="text-muted">Kind</dt>
                <dd>{titleCase(request.service_kind ?? "physical")}</dd>
              </div>
              <div>
                <dt className="text-muted">References</dt>
                <dd>{request.request_media?.length ?? 0}</dd>
              </div>
            </dl>

            {request.notes && (
              <p className="mt-4 whitespace-pre-line rounded-lg bg-sand/50 px-3 py-2 text-[11px] leading-relaxed text-graphite">
                {request.notes}
              </p>
            )}
          </div>

          {request.request_media?.length > 0 && (
            <div className="rounded-xl2 border border-line bg-pearl p-5">
              <h2 className="text-[11px] uppercase tracking-[0.12em] text-muted">Their pictures</h2>
              <ul className="mt-3 grid grid-cols-3 gap-2">
                {request.request_media.map((media) => (
                  <li key={media.id} className="overflow-hidden rounded-lg border border-line/70 bg-sand">
                    {media.storage_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={mediaUrl(media.storage_path, "card")}
                        alt="Customer reference"
                        className="h-24 w-full bg-[#F7F2E8] object-contain"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-24 items-center justify-center text-muted">
                        <ImageIcon className="h-4 w-4" aria-hidden />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* ── the money ── */}
        <section className="space-y-4">
          <div>
            <h2 className="text-sm font-medium text-ink">
              {live && live.status !== "draft" ? "Revise the quotation" : "Build the quotation"}
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Saving creates a draft only the atelier can see. A new version never overwrites an old one — the
              history below stays intact, and sending retires anything still awaiting an answer.
            </p>
            <div className="mt-3">
              <QuoteBuilder
                requestId={request.id}
                budgetHintPaise={budgetHint}
                defaultProductionDays={suggestedDays}
              />
            </div>
          </div>

          <div className="rounded-xl2 border border-line bg-pearl p-5">
            <h2 className="text-[11px] uppercase tracking-[0.12em] text-muted">
              History · {quotes.length} {quotes.length === 1 ? "version" : "versions"}
            </h2>
            {quotes.length === 0 ? (
              <p className="mt-3 text-[11px] leading-relaxed text-graphite">
                Nothing quoted yet. The customer sees nothing until you send a version.
              </p>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {quotes.map((quote) => (
                  <li key={quote.id} className="rounded-xl border border-line/80 bg-pearl px-3.5 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-[12px] font-medium text-ink">
                          v{quote.version}
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[9px] uppercase tracking-wide ${
                              TONE[quote.status] ?? "bg-sand text-graphite"
                            }`}
                          >
                            {statusLabel(quote.status)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {inr(quote.amount_paise)} + {inr(quote.shipping_paise)} shipping · advance{" "}
                          {inr(quote.advance_paise)} · {quote.production_days} days
                          {quote.valid_until ? ` · valid to ${formatDate(quote.valid_until)}` : ""}
                        </p>
                        {quote.notes && (
                          <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-graphite">{quote.notes}</p>
                        )}
                      </div>
                      <QuoteActions
                        quoteId={quote.id}
                        version={quote.version}
                        status={quote.status}
                        orderId={quote.order_id}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

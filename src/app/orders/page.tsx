import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { redirect } from "next/navigation";
import { Check, Download, Package, Truck } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { listOrders, listPendingQuotes } from "@/lib/queries";
import { Pager } from "@/components/pager";
import { QuoteResponse } from "@/components/quote-response";
import { formatDate, inr, statusLabel } from "@/lib/format";
import { setSizeLabel } from "@/lib/khaka";

export const metadata = { title: "My orders" };

const DIGITAL_STAGES = ["received", "design_started", "completed", "delivered"];
const PHYSICAL_STAGES = ["received", "khaka_ready", "work_in_progress", "packed", "shipped", "delivered"];

const STAGE_LABEL: Record<string, string> = {
  received: "Request received",
  design_started: "Design in progress",
  khaka_ready: "Khaka ready",
  work_in_progress: "Embroidery in progress",
  completed: "Completed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await searchParams;
  const profile = await getProfile();
  if (!profile) redirect("/login?next=/orders");

  const supabase = await createClient();
  const { rows: orders, total, page, perPage } = await listOrders(supabase, {
    customerId: profile.id,
    page: Number(sp.page ?? 1) || 1,
  });
  const pendingQuotes = await listPendingQuotes(supabase, profile.id);

  return (
    <div className="container-page py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Your orders</p>
          <h1 className="mt-2 text-3xl sm:text-4xl">Everything we are making for you.</h1>
          <p className="mt-2 max-w-[52ch] text-[13px] leading-relaxed text-graphite">
            Digital files and physical handwork are tracked separately — a khaka download never waits
            on a courier.
          </p>
        </div>
        <Link href="/request" className="btn-ghost text-xs">
          Start another request
        </Link>
      </header>

      {pendingQuotes.length > 0 && (
        <section className="mt-8" aria-labelledby="awaiting-quote">
          <h2 id="awaiting-quote" className="text-lg text-ink">
            Awaiting your answer
          </h2>
          <p className="mt-1 text-[11px] text-muted">
            A quotation is a price for your custom request. Nothing starts until you accept it.
          </p>
          <div className="mt-3 space-y-3">
            {pendingQuotes.map((quote) => (
              <QuoteResponse key={quote.id} quote={quote} />
            ))}
          </div>
        </section>
      )}

      {orders.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            icon={Package}
            title="No orders yet."
            body="When an enquiry becomes a quotation and you accept it, the order appears here with its own timeline — digital files and physical handwork tracked separately."
            action={{ href: "/designs", label: "Browse the gallery" }}
            secondary={{ href: "/request", label: "Start a custom request" }}
          />
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {orders.map((order) => {
            const stages = order.service_kind === "digital" ? DIGITAL_STAGES : PHYSICAL_STAGES;
            const currentIndex = Math.max(0, stages.indexOf(order.status));
            const due = order.total_paise - order.paid_paise;

            return (
              <li key={order.id} className="overflow-hidden rounded-xl2 border border-line bg-pearl">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/70 px-5 py-4">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-medium">
                      {order.order_no}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          order.service_kind === "digital"
                            ? "bg-emerald-light text-emerald"
                            : "bg-gold-wash text-gold-dark"
                        }`}
                      >
                        {order.service_kind === "digital" ? (
                          <Download className="h-2.5 w-2.5" aria-hidden />
                        ) : (
                          <Truck className="h-2.5 w-2.5" aria-hidden />
                        )}
                        {order.service_kind === "digital" ? "Digital" : "Physical"}
                      </span>
                    </p>
                    <p className="mt-1 text-[12px] text-muted">
                      {order.design_title || "Custom work"} · placed {formatDate(order.created_at)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-medium">{inr(order.total_paise)}</p>
                    <p className={`text-[11px] ${due > 0 ? "text-wine" : "text-emerald"}`}>
                      {due > 0 ? `${inr(due)} remaining` : "Paid in full"}
                    </p>
                  </div>
                </div>

                <ol className="flex flex-wrap items-center gap-x-2 gap-y-3 px-5 py-4">
                  {stages.map((stage, index) => {
                    const done = index <= currentIndex;
                    const active = index === currentIndex;
                    return (
                      <li key={stage} className="flex items-center gap-2">
                        <span
                          className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${
                            done ? "bg-ink text-ivory" : "border border-line bg-ivory text-muted"
                          }`}
                        >
                          {done ? <Check className="h-3 w-3" aria-hidden /> : index + 1}
                        </span>
                        <span
                          className={`text-[11px] ${
                            active ? "font-medium text-ink" : done ? "text-graphite" : "text-muted"
                          }`}
                        >
                          {STAGE_LABEL[stage] ?? statusLabel(stage)}
                        </span>
                        {index < stages.length - 1 && (
                          <span className={`h-px w-4 ${done ? "bg-ink/30" : "bg-line"}`} aria-hidden />
                        )}
                      </li>
                    );
                  })}
                </ol>

                {order.khaka_manifest && order.khaka_manifest.patterns.length > 0 && (
                  <details className="border-t border-line/70 px-5 py-3">
                    <summary className="cursor-pointer text-[11px] text-graphite marker:text-gold-dark">
                      <span className="font-medium text-ink">
                        {setSizeLabel(order.khaka_manifest.patterns.length)}
                      </span>{" "}
                      included · {order.khaka_manifest.design_code}
                    </summary>
                    <ol className="mt-2 space-y-1">
                      {order.khaka_manifest.patterns.map((pattern, index) => (
                        <li key={pattern.id} className="flex items-baseline justify-between gap-3 text-[11px]">
                          <span className="text-graphite">{pattern.label ?? `Pattern ${index + 1}`}</span>
                          <span className="shrink-0 font-mono text-[10px] text-muted">
                            {pattern.reference ?? "—"}
                          </span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-2 text-[10px] leading-relaxed text-muted">
                      Recorded at purchase on {formatDate(order.khaka_manifest.captured_at)}.
                      {order.status === "delivered"
                        ? " Files are in your account."
                        : " Files are released when the order is complete."}
                    </p>
                  </details>
                )}

                {order.tracking_no && (
                  <p className="border-t border-line/70 px-5 py-3 text-[11px] text-graphite">
                    Tracking{" "}
                    <span className="font-medium text-ink">{order.tracking_no}</span>
                    {order.expected_delivery ? ` · expected ${formatDate(order.expected_delivery)}` : ""}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Pager
        page={page}
        perPage={perPage}
        total={total}
        pathname="/orders"
        searchParams={sp}
      />
    </div>
  );
}

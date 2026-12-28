import Link from "next/link";
import { ArrowUpRight, Package, Truck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listOrders } from "@/lib/queries";
import { formatDate, inr, statusLabel } from "@/lib/format";
import { DataModeBanner } from "@/components/data-mode-banner";
import { Pager } from "@/components/pager";

export const metadata = { title: "Orders" };

const STATUS_TONE: Record<string, string> = {
  received: "bg-sand text-graphite",
  design_started: "bg-gold-wash text-gold-dark",
  khaka_ready: "bg-gold-wash text-gold-dark",
  work_in_progress: "bg-gold-wash text-gold-dark",
  completed: "bg-emerald-light text-emerald",
  packed: "bg-emerald-light text-emerald",
  shipped: "bg-emerald-light text-emerald",
  delivered: "bg-emerald-light text-emerald",
  on_hold: "bg-wine/10 text-wine",
  revision_requested: "bg-wine/10 text-wine",
  cancelled: "bg-wine/10 text-wine",
  returned: "bg-wine/10 text-wine",
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const { rows: orders, total, page, perPage } = await listOrders(supabase, {
    page: Number(sp.page ?? 1) || 1,
  });

  return (
    <div className="mx-auto max-w-6xl">
      <DataModeBanner />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px]">Orders</h1>
          <p className="mt-1 text-[13px] text-graphite">
            Digital and physical orders live in one list, separated by service type.
          </p>
        </div>
        <span className="rounded-full border border-line bg-pearl px-3 py-1.5 text-[11px] text-muted">
          {total} {total === 1 ? "order" : "orders"}
        </span>
      </div>

      {orders.length === 0 ? (
        <div className="mt-6 rounded-xl2 border border-dashed border-line bg-pearl/60 px-6 py-16 text-center">
          <Package className="mx-auto h-6 w-6 text-muted" aria-hidden />
          <p className="mt-3 font-display text-2xl">No orders yet.</p>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-graphite">
            An order is created when a customer accepts a quotation or pays for a fixed-price design.
            Both flows arrive in M2.
          </p>
          <Link href="/admin/quotes" className="btn-ghost mt-5 inline-flex">
            See quotations
          </Link>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl2 border border-line/80 bg-pearl">
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-line/70 bg-ivory/60 text-[10px] uppercase tracking-[0.12em] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-3 py-3 font-medium">Customer</th>
                <th className="hidden px-3 py-3 font-medium md:table-cell">Service</th>
                <th className="hidden px-3 py-3 font-medium sm:table-cell">Placed</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {orders.map((order) => {
                const due = order.total_paise - order.paid_paise;
                return (
                  <tr key={order.id} className="transition-colors hover:bg-ivory/60">
                    <td className="px-4 py-3">
                      <span className="block font-medium text-ink">{order.order_no}</span>
                      <span className="block text-[10px] text-muted">
                        {order.design_code || "Custom work"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span className="block text-graphite">{order.customer_name || "—"}</span>
                      <span className="block text-[10px] text-muted">{order.customer_phone || ""}</span>
                    </td>
                    <td className="hidden px-3 py-3 md:table-cell">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          order.service_kind === "digital"
                            ? "bg-emerald-light text-emerald"
                            : "bg-gold-wash text-gold-dark"
                        }`}
                      >
                        {order.service_kind === "digital" ? "Digital" : <Truck className="h-2.5 w-2.5" aria-hidden />}
                        {order.service_kind === "digital" ? " file" : " physical"}
                      </span>
                    </td>
                    <td className="hidden px-3 py-3 text-muted sm:table-cell">
                      {formatDate(order.created_at)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          STATUS_TONE[order.status] ?? "bg-sand text-graphite"
                        }`}
                      >
                        {statusLabel(order.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="block font-medium text-ink">{inr(order.total_paise)}</span>
                      <span className={`block text-[10px] ${due > 0 ? "text-wine" : "text-emerald"}`}>
                        {due > 0 ? `${inr(due)} due` : "Paid in full"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pager
        page={page}
        perPage={perPage}
        total={total}
        pathname="/admin/orders"
        searchParams={sp}
      />

      <div className="mt-4 flex items-start gap-2 rounded-xl2 border border-gold/30 bg-gold-wash/60 px-4 py-3 text-[11px] leading-relaxed text-gold-dark">
        <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <p>
          Status changes, progress photos and digital file releases are M3. This list is read-only
          until then — deliberately, so nothing can be marked shipped with a balance outstanding.
        </p>
      </div>
    </div>
  );
}

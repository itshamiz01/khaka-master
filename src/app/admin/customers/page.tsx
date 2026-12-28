import { Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listCustomers } from "@/lib/queries";
import { Pager } from "@/components/pager";
import { formatDate, inr, shortDate } from "@/lib/format";

export const metadata = { title: "Customers" };

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const { rows: customers, total, page, perPage, summary } = await listCustomers(supabase, {
    page: Number(sp.page ?? 1) || 1,
  });

  // Totals come from every customer, not just this page — see listCustomers.
  const totalPaid = summary.totalPaid;
  const repeat = summary.repeat;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px]">Customers</h1>
          <p className="mt-1 text-[13px] text-graphite">
            One row per person. History is never overwritten when a profile changes.
          </p>
        </div>
        <div className="flex gap-2 text-[11px]">
          <span className="rounded-full border border-line bg-pearl px-3 py-1.5 text-muted">
            {total} total
          </span>
          <span className="rounded-full border border-line bg-pearl px-3 py-1.5 text-muted">
            {repeat} repeat
          </span>
          <span className="rounded-full border border-line bg-pearl px-3 py-1.5 text-muted">
            {inr(totalPaid)} lifetime
          </span>
        </div>
      </div>

      {customers.length === 0 ? (
        <div className="mt-6 rounded-xl2 border border-dashed border-line bg-pearl/60 px-6 py-16 text-center">
          <Users className="mx-auto h-6 w-6 text-muted" aria-hidden />
          <p className="mt-3 font-display text-2xl">No customers yet.</p>
          <p className="mx-auto mt-2 max-w-[46ch] text-sm text-graphite">
            Everyone who signs up appears here automatically — the profile row is created by a database
            trigger, not by application code, so no signup can be missed.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl2 border border-line/80 bg-pearl">
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-line/70 bg-ivory/60 text-[10px] uppercase tracking-[0.12em] text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="hidden px-3 py-3 font-medium sm:table-cell">Contact</th>
                <th className="px-3 py-3 font-medium">Orders</th>
                <th className="hidden px-3 py-3 font-medium md:table-cell">Last activity</th>
                <th className="px-4 py-3 text-right font-medium">Lifetime value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {customers.map((customer) => (
                <tr key={customer.id} className="transition-colors hover:bg-ivory/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/90 text-[10px] font-medium text-ivory">
                        {(customer.full_name || customer.email || "?")
                          .split(" ")
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                      <span className="leading-tight">
                        <span className="block font-medium text-ink">
                          {customer.full_name || "Unnamed customer"}
                        </span>
                        <span className="block text-[10px] text-muted">
                          joined {formatDate(customer.created_at)}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="hidden px-3 py-3 sm:table-cell">
                    <span className="block text-graphite">{customer.phone || "—"}</span>
                    <span className="block text-[10px] text-muted">{customer.email || ""}</span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-full bg-sand/70 px-2 py-0.5 text-[10px] font-medium text-graphite">
                      {customer.order_count}
                    </span>
                  </td>
                  <td className="hidden px-3 py-3 text-muted md:table-cell">
                    {shortDate(customer.last_activity)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-ink">
                    {customer.paid_paise ? inr(customer.paid_paise) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 rounded-xl2 border border-line/80 bg-pearl px-4 py-3 text-[11px] leading-relaxed text-graphite">
        Row-level privacy: a customer can only read their own profile, orders and files — enforced in
        Postgres, not in the UI. Search by phone, tags and the 360° timeline follow in M2.
      </p>
      <Pager
        page={page}
        perPage={perPage}
        total={total}
        pathname="/admin/customers"
        searchParams={sp}
      />
    </div>
  );
}

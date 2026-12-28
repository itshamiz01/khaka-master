import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  FileText,
  IndianRupee,
  Package,
  Percent,
  Plus,
  Users,
  Wallet,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminOverview } from "@/lib/queries";
import { inr, shortDate } from "@/lib/format";
import { DataModeBanner } from "@/components/data-mode-banner";

export const metadata = { title: "Admin overview" };

const STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  submitted: "New",
  quoted: "Quoted",
  accepted: "Accepted",
  converted: "Converted",
  rejected: "Rejected",
  expired: "Expired",
};

function Trend({ current, previous }: { current: number; previous: number }) {
  if (!previous) {
    return <span className="text-[11px] text-muted">No comparison yet</span>;
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  const up = pct >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium ${
        up ? "bg-emerald-light text-emerald" : "bg-wine/10 text-wine"
      }`}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {Math.abs(pct)}% vs last month
    </span>
  );
}

export default async function AdminOverview() {
  const { supabase } = await requireAdmin();
  const data = await getAdminOverview(supabase);

  const current = data.monthly[data.monthly.length - 1]?.paise ?? 0;
  const previous = data.monthly[data.monthly.length - 2]?.paise ?? 0;
  const peak = Math.max(...data.monthly.map((m) => m.paise), 1);
  const hasRevenue = data.monthly.some((m) => m.paise > 0);
  const repeatRate = data.customerCount
    ? Math.round((data.repeatCustomers / data.customerCount) * 100)
    : 0;

  const kpis = [
    {
      label: "Revenue this month",
      value: inr(current),
      icon: IndianRupee,
      foot: <Trend current={current} previous={previous} />,
    },
    {
      label: "Orders in progress",
      value: String(data.inProgress),
      icon: Package,
      foot: <span className="text-[11px] text-muted">{data.orderCount} orders all time</span>,
    },
    {
      label: "New enquiries",
      value: String(data.newRequests),
      icon: FileText,
      foot: <span className="text-[11px] text-muted">Waiting for a quote</span>,
    },
    {
      label: "Pending quotations",
      value: String(data.pendingQuotes),
      icon: Wallet,
      foot: <span className="text-[11px] text-muted">Draft or sent</span>,
    },
    {
      label: "Awaiting balance",
      value: String(data.awaitingPayment),
      icon: ClipboardList,
      foot: <span className="text-[11px] text-muted">Part-paid orders</span>,
    },
    {
      label: "Repeat customers",
      value: String(data.repeatCustomers),
      icon: Percent,
      foot: <span className="text-[11px] text-muted">{repeatRate}% of {data.customerCount} customers</span>,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <DataModeBanner />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] leading-tight sm:text-[32px]">Overview</h1>
          <p className="mt-1 text-[13px] text-graphite">
            Welcome back. Here is what the studio needs today.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-line bg-pearl px-3 py-1.5 text-[11px] text-muted sm:inline-flex">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden />
            {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
          </span>
          <Link href="/admin/designs/new" className="btn-primary px-4 py-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" aria-hidden />
            New design
          </Link>
        </div>
      </div>

      {/* quick actions */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { href: "/admin/requests", label: "Answer enquiries", hint: `${data.newRequests} new`, tone: "bg-gold-wash" },
          { href: "/admin/quotes", label: "Build a quotation", hint: `${data.pendingQuotes} pending`, tone: "bg-emerald-light" },
          { href: "/admin/orders", label: "Move an order", hint: `${data.inProgress} in progress`, tone: "bg-sand/60" },
          { href: "/admin/customers", label: "Customer history", hint: `${data.customerCount} people`, tone: "bg-pearl" },
        ].map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className={`group flex items-center justify-between gap-3 rounded-xl2 border border-line/80 ${action.tone} px-4 py-3 transition-all hover:-translate-y-0.5 hover:shadow-soft`}
          >
            <span>
              <span className="block text-[12px] font-medium text-ink">{action.label}</span>
              <span className="mt-0.5 block text-[11px] text-muted">{action.hint}</span>
            </span>
            <ArrowUpRight
              className="h-3.5 w-3.5 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden
            />
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* ── left column ───────────────────────────────────────────── */}
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="rounded-xl2 border border-line/80 bg-pearl p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] uppercase tracking-[0.12em] text-muted">{kpi.label}</p>
                  <kpi.icon className="h-4 w-4 shrink-0 text-gold-dark/80" aria-hidden />
                </div>
                <p className="mt-3 font-display text-[26px] leading-none tracking-tight">{kpi.value}</p>
                <div className="mt-2.5">{kpi.foot}</div>
              </div>
            ))}
          </div>

          {/* revenue chart */}
          <section className="rounded-xl2 border border-line/80 bg-pearl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg">Revenue, last 12 months</h2>
                <p className="mt-0.5 text-[11px] text-muted">
                  Captured payments only — advances and balances, no estimates.
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-xl">{inr(data.revenueTotal)}</p>
                <p className="text-[10px] uppercase tracking-[0.14em] text-muted">All time</p>
              </div>
            </div>

            {hasRevenue ? (
              <div className="mt-6">
                <div className="flex h-40 items-end gap-1.5 sm:gap-2.5">
                  {data.monthly.map((month, index) => {
                    const height = Math.max(4, Math.round((month.paise / peak) * 100));
                    const latest = index === data.monthly.length - 1;
                    return (
                      <div key={`${month.label}-${index}`} className="group flex flex-1 flex-col items-center gap-2">
                        <span className="text-[9px] font-medium text-muted opacity-0 transition-opacity group-hover:opacity-100">
                          {inr(month.paise)}
                        </span>
                        <div
                          title={`${month.label}: ${inr(month.paise)}`}
                          style={{ height: `${height}%` }}
                          className={`w-full rounded-t-md transition-colors ${
                            latest
                              ? "bg-gradient-to-t from-gold-dark to-gold"
                              : "bg-gradient-to-t from-gold/70 to-gold/25 group-hover:from-gold group-hover:to-gold-light"
                          }`}
                        />
                        <span className={`text-[10px] ${latest ? "font-medium text-ink" : "text-muted"}`}>
                          {month.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-dashed border-line bg-ivory/60 px-5 py-10 text-center">
                <p className="text-sm text-graphite">No payments captured yet.</p>
                <p className="mx-auto mt-1 max-w-[38ch] text-[12px] text-muted">
                  The chart fills in as soon as the first advance is recorded against an order.
                </p>
              </div>
            )}
          </section>

          {/* recent enquiries */}
          <section className="overflow-hidden rounded-xl2 border border-line/80 bg-pearl">
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="font-display text-lg">Latest enquiries</h2>
              <Link
                href="/admin/requests"
                className="inline-flex items-center gap-1 text-[11px] text-muted transition-colors hover:text-ink"
              >
                Open inbox
                <ArrowRight className="h-3 w-3" aria-hidden />
              </Link>
            </div>

            {data.recentRequests.length === 0 ? (
              <div className="border-t border-line/70 px-5 py-10 text-center">
                <p className="text-sm text-graphite">No enquiries yet.</p>
                <p className="mt-1 text-[12px] text-muted">
                  Share the catalogue link and the first one will land here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[12px]">
                <thead className="border-y border-line/70 bg-ivory/50 text-[10px] uppercase tracking-[0.12em] text-muted">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Enquiry</th>
                    <th className="px-3 py-2.5 font-medium">Customer</th>
                    <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Received</th>
                    <th className="px-5 py-2.5 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {data.recentRequests.map((request) => (
                    <tr key={request.id} className="transition-colors hover:bg-ivory/60">
                      <td className="max-w-[220px] truncate px-5 py-3 font-medium text-ink">
                        {request.title || "Untitled request"}
                      </td>
                      <td className="px-3 py-3 text-graphite">{request.customer_name || "—"}</td>
                      <td className="hidden px-3 py-3 text-muted sm:table-cell">
                        {shortDate(request.created_at)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className="rounded-full bg-gold-wash px-2 py-0.5 text-[10px] font-medium text-gold-dark">
                          {STATUS_LABEL[request.status] ?? request.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </section>
        </div>

        {/* ── right rail ────────────────────────────────────────────── */}
        <aside className="space-y-5">
          <section className="rounded-xl2 border border-line/80 bg-pearl p-5">
            <h2 className="font-display text-lg">Customer insights</h2>
            <ul className="mt-4 space-y-3">
              {[
                { label: "Total customers", value: String(data.customerCount), icon: Users },
                { label: "Repeat customers", value: String(data.repeatCustomers), icon: Percent },
                { label: "Live designs", value: `${data.publishedCount}/${data.designCount}`, icon: FileText },
              ].map((row) => (
                <li key={row.label} className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-[12px] text-graphite">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-sand/50">
                      <row.icon className="h-3.5 w-3.5 text-ink/70" aria-hidden />
                    </span>
                    {row.label}
                  </span>
                  <span className="text-[13px] font-medium text-ink">{row.value}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 border-t border-line/70 pt-4">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-graphite">Retention</span>
                <span className="font-medium text-ink">{repeatRate}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-gold to-gold-dark"
                  style={{ width: `${Math.max(2, repeatRate)}%` }}
                />
              </div>
              <p className="mt-2 text-[10px] text-muted">
                Customers with more than one order.
              </p>
            </div>
          </section>

          <section className="rounded-xl2 border border-line/80 bg-pearl p-5">
            <h2 className="font-display text-lg">Top customers</h2>
            {data.topCustomers.length === 0 ? (
              <p className="mt-3 text-[12px] text-muted">No customers yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {data.topCustomers.map((customer) => (
                  <li key={customer.id} className="flex items-center justify-between gap-3">
                    <span className="inline-flex min-w-0 items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink/90 text-[10px] font-medium text-ivory">
                        {(customer.full_name || "?")
                          .split(" ")
                          .map((part) => part[0])
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                      <span className="min-w-0 leading-tight">
                        <span className="block truncate text-[12px] font-medium text-ink">
                          {customer.full_name || "Unnamed"}
                        </span>
                        <span className="block text-[10px] text-muted">
                          {customer.order_count} {customer.order_count === 1 ? "order" : "orders"}
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 text-[12px] font-medium text-gold-dark">
                      {inr(customer.paid_paise)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl2 border border-gold/30 bg-gold-wash/70 p-5">
            <h2 className="font-display text-[17px] text-gold-dark">Not built yet</h2>
            <p className="mt-1.5 text-[11px] leading-relaxed text-gold-dark/90">
              Quote builder, order pipeline, payments and digital delivery land in M2–M3. This console
              shows real database numbers, not mock figures.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

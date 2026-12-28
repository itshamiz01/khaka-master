import Link from "next/link";
import { ArrowUpRight, FileText, IndianRupee, Layers, MessageSquare } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { inr } from "@/lib/format";

export const metadata = { title: "Admin overview" };

export default async function AdminOverview() {
  const { supabase } = await requireAdmin();

  const [designs, published, requests, orders, payments] = await Promise.all([
    supabase.from("designs").select("id", { count: "exact", head: true }).is("deleted_at", null),
    supabase
      .from("designs")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true)
      .is("deleted_at", null),
    supabase
      .from("custom_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "submitted"),
    supabase.from("orders").select("id", { count: "exact", head: true }).is("deleted_at", null),
    supabase.from("payments").select("amount_paise").eq("status", "captured"),
  ]);

  const revenue = (payments.data ?? []).reduce((sum, row) => sum + Number(row.amount_paise), 0);

  const stats = [
    {
      label: "Pending requests",
      value: String(requests.count ?? 0),
      hint: "Awaiting a quote",
      href: "/admin/requests",
      icon: MessageSquare,
    },
    {
      label: "Live designs",
      value: `${published.count ?? 0}/${designs.count ?? 0}`,
      hint: "Published vs total",
      href: "/admin/designs",
      icon: Layers,
    },
    { label: "Orders", value: String(orders.count ?? 0), hint: "All time", href: "/admin", icon: FileText },
    { label: "Collected", value: inr(revenue), hint: "Captured payments", href: "/admin", icon: IndianRupee },
  ];

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="group rounded-xl2 border border-line bg-pearl p-5 transition-all hover:-translate-y-0.5 hover:shadow-soft"
          >
            <div className="flex items-start justify-between">
              <stat.icon className="h-4 w-4 text-gold-dark" aria-hidden />
              <ArrowUpRight className="h-3.5 w-3.5 text-muted opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
            </div>
            <p className="mt-4 font-display text-3xl">{stat.value}</p>
            <p className="mt-0.5 text-sm font-medium">{stat.label}</p>
            <p className="text-[11px] text-muted">{stat.hint}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl2 border border-line bg-pearl p-6">
          <h2 className="text-xl">Start here</h2>
          <p className="mt-1 text-sm text-muted">
            The three things that actually move the business forward this week.
          </p>
          <ol className="mt-4 space-y-3 text-sm">
            <li className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold-wash text-[11px] font-medium text-gold-dark">1</span>
              <span>
                <Link href="/admin/designs/new" className="font-medium underline underline-offset-4">Add your first real designs</Link>
                <span className="block text-xs text-muted">Phone photos are fine — daylight, flat fabric, no flash.</span>
              </span>
            </li>
            <li className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold-wash text-[11px] font-medium text-gold-dark">2</span>
              <span>
                <span className="font-medium">Set real prices</span>
                <span className="block text-xs text-muted">Seed prices are placeholders — replace them with your own bands.</span>
              </span>
            </li>
            <li className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold-wash text-[11px] font-medium text-gold-dark">3</span>
              <span>
                <span className="font-medium">Answer requests the same day</span>
                <span className="block text-xs text-muted">Quote speed is the single biggest conversion lever in this trade.</span>
              </span>
            </li>
          </ol>
        </div>

        <div className="rounded-xl2 border border-line bg-sand/50 p-6">
          <h2 className="text-xl">Not built yet</h2>
          <p className="mt-1 text-sm text-muted">
            Deliberately held back until the core loop is proven — in this order:
          </p>
          <ul className="mt-4 space-y-2 text-sm text-graphite">
            {[
              "Quote builder & accept/reject (M2)",
              "Order pipeline with proof photos (M3)",
              "Payments, invoices, chat (M3–M4)",
              "Measurements, collections, CRM notes (M2–M5)",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-line" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

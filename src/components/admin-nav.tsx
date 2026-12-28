"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  FileText,
  Home,
  Image as ImageIcon,
  IndianRupee,
  LayoutDashboard,
  Package,
  Settings,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";

type Item = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  soon?: boolean;
  exact?: boolean;
};

const MAIN: Item[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: Package },
  { href: "/admin/requests", label: "Enquiries", icon: FileText },
  { href: "/admin/quotes", label: "Quotations", icon: Wallet },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/designs", label: "Design gallery", icon: ImageIcon },
  { href: "/admin/services", label: "Services", icon: Sparkles },
  { href: "/admin/rate-card", label: "Rate card", icon: IndianRupee },
];

const SOON: Item[] = [
  { href: "#", label: "Payments", icon: IndianRupee, soon: true },
  { href: "#", label: "Shipping", icon: Package, soon: true },
  { href: "#", label: "Calendar", icon: CalendarClock, soon: true },
  { href: "#", label: "Settings", icon: Settings, soon: true },
];

export function AdminSidebar() {
  const pathname = usePathname() ?? "/admin";

  const isActive = (item: Item) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  const renderItem = (item: Item) => {
    const active = !item.soon && isActive(item);
    const content = (
      <>
        <item.icon className="h-[17px] w-[17px] shrink-0" aria-hidden />
        <span className="truncate">{item.label}</span>
        {item.soon && (
          <span className="ml-auto rounded-full bg-sand/70 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-muted">
            soon
          </span>
        )}
      </>
    );

    if (item.soon) {
      return (
        <li key={item.label}>
          <span
            title="Not built yet"
            className="flex cursor-not-allowed items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] text-muted/70"
          >
            {content}
          </span>
        </li>
      );
    }

    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] transition-colors ${
            active
              ? "bg-ink font-medium text-ivory shadow-soft"
              : "text-graphite hover:bg-sand/60 hover:text-ink"
          }`}
        >
          {content}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Admin" className="flex flex-col gap-6">
      <ul className="space-y-1">{MAIN.map(renderItem)}</ul>
      <div>
        <p className="mb-2 px-3 text-[10px] uppercase tracking-[0.18em] text-muted">Later</p>
        <ul className="space-y-1">{SOON.map(renderItem)}</ul>
      </div>
    </nav>
  );
}

/** Horizontal version for small screens, where a sidebar would steal the whole viewport. */
export function AdminTabs() {
  const pathname = usePathname() ?? "/admin";

  return (
    <nav aria-label="Admin" className="-mx-4 flex gap-1 overflow-x-auto px-4 no-scrollbar">
      {MAIN.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] transition-colors ${
              active ? "bg-ink text-ivory" : "bg-pearl text-graphite"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

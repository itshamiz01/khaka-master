"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Home, Plus, ShoppingBag, User } from "lucide-react";

const TABS = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
  { href: "/designs", label: "Explore", icon: Compass, match: (p: string) => p.startsWith("/designs") },
  { href: "/request", label: "Create", icon: Plus, match: (p: string) => p.startsWith("/request"), primary: true },
  { href: "/orders", label: "Orders", icon: ShoppingBag, match: (p: string) => p.startsWith("/orders") },
  { href: "/profile", label: "Profile", icon: User, match: (p: string) => p.startsWith("/profile") },
];

export function BottomNav() {
  const pathname = usePathname() ?? "/";

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-ivory/95 backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto flex max-w-lg items-end justify-around px-2 pb-1 pt-1.5">
        {TABS.map((tab) => {
          const active = tab.match(pathname);

          if (tab.primary) {
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className="-mt-6 flex flex-col items-center gap-1"
                >
                  <span
                    className={`grid h-12 w-12 place-items-center rounded-full border shadow-lift transition-colors ${
                      active
                        ? "border-ink bg-ink text-ivory"
                        : "border-gold/40 bg-gold text-white"
                    }`}
                  >
                    <tab.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="text-[10px] font-medium tracking-wide text-graphite">{tab.label}</span>
                </Link>
              </li>
            );
          }

          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-[54px] flex-col items-center gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                  active ? "text-ink" : "text-muted hover:text-graphite"
                }`}
              >
                <tab.icon className="h-[18px] w-[18px]" aria-hidden />
                <span className="text-[10px] font-medium tracking-wide">{tab.label}</span>
                <span
                  className={`h-0.5 w-4 rounded-full transition-colors ${active ? "bg-gold" : "bg-transparent"}`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

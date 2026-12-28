"use client";

import { usePathname } from "next/navigation";

/**
 * The public header, footer and mobile tab bar have no business inside the admin
 * console, which brings its own sidebar chrome. Kept as a tiny client component so
 * the root layout can stay a server component.
 */
export function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  return <>{children}</>;
}

export function ShowOnMobileOnly({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  return <>{children}</>;
}

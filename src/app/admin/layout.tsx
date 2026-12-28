import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/designs", label: "Designs" },
  { href: "/admin/requests", label: "Requests" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdmin();

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div>
          <p className="eyebrow">Atelier console</p>
          <h1 className="mt-1 font-display text-2xl">Khaka Master admin</h1>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="hidden text-muted sm:inline">
            {profile.full_name || profile.email} · {profile.role}
          </span>
          <Link href="/" className="btn-ghost px-3 py-2 text-xs">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden /> View site
          </Link>
        </div>
      </div>

      <nav className="mt-4 flex items-center gap-1 overflow-x-auto no-scrollbar" aria-label="Admin">
        {ADMIN_NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="shrink-0 rounded-full px-3.5 py-2 text-sm text-graphite transition-colors hover:bg-sand/70 hover:text-ink"
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="mt-6">{children}</div>
    </div>
  );
}

import Image from "next/image";
import Link from "next/link";
import { ExternalLink, LogOut, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { signOut } from "@/app/actions";
import { AdminSidebar, AdminTabs } from "@/components/admin-nav";

export const metadata = { title: "Console" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdmin();

  const initials = (profile.full_name || profile.email || "A")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-dvh bg-[#F5F2EC]">
      <div className="mx-auto flex max-w-[1440px]">
        {/* ── desktop sidebar ─────────────────────────────────────────── */}
        <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col justify-between border-r border-line/80 bg-pearl px-4 py-6 lg:flex">
          <div>
            <Link href="/admin" className="mb-8 flex items-center gap-2.5 px-2">
              <Image
                src="/brand/khaka-mark-96.png"
                alt=""
                width={36}
                height={36}
                className="h-9 w-9 rounded-[11px] ring-1 ring-gold/25"
              />
              <span className="leading-tight">
                <span className="block font-display text-[17px] tracking-tight">Khaka Master</span>
                <span className="text-[10px] uppercase tracking-[0.16em] text-muted">Atelier console</span>
              </span>
            </Link>

            <AdminSidebar />
          </div>

          <div className="space-y-3 border-t border-line/80 pt-4">
            <Link href="/admin/designs/new" className="btn-primary w-full justify-center py-2.5 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden />
              New design
            </Link>
            <div className="flex items-center gap-2.5 rounded-xl px-1 py-1">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-medium text-ivory">
                {initials}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[12px] font-medium text-ink">
                  {profile.full_name || "Admin"}
                </span>
                <span className="block truncate text-[10px] text-muted">{profile.email}</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-muted transition-colors hover:text-ink"
              >
                <ExternalLink className="h-3 w-3" aria-hidden />
                View site
              </Link>
              <form action={signOut}>
                <button className="inline-flex items-center gap-1 text-muted transition-colors hover:text-wine">
                  <LogOut className="h-3 w-3" aria-hidden />
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </aside>

        {/* ── content column ──────────────────────────────────────────── */}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-line/70 bg-[#F5F2EC]/90 backdrop-blur-md lg:hidden">
            <div className="flex items-center justify-between px-4 py-3">
              <Link href="/admin" className="flex items-center gap-2">
                <Image
                  src="/brand/khaka-mark-96.png"
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 rounded-[10px] ring-1 ring-gold/25"
                />
                <span className="font-display text-base">Khaka Master</span>
              </Link>
              <div className="flex items-center gap-3 text-[11px]">
                <Link href="/admin/designs/new" className="rounded-full bg-ink px-3 py-1.5 text-ivory">
                  New design
                </Link>
                <form action={signOut}>
                  <button className="text-muted">Sign out</button>
                </form>
              </div>
            </div>
            <div className="px-4 pb-2.5">
              <AdminTabs />
            </div>
          </header>

          <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
    </div>
  );
}

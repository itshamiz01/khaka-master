import Image from "next/image";
import Link from "next/link";
import { Menu, Phone, MessageCircle } from "lucide-react";
import { getProfile } from "@/lib/auth";
import { telUrl, whatsappUrl } from "@/lib/contact";
import { signOut } from "@/app/actions";

const NAV = [
  { href: "/designs", label: "Designs" },
  { href: "/services", label: "Services" },
  { href: "/calculator", label: "Rate calculator" },
  { href: "/designs?occasion=bridal", label: "Bridal" },
  { href: "/request", label: "Custom order" },
];

export async function SiteHeader() {
  const profile = await getProfile();
  const whatsapp = whatsappUrl();
  const phone = telUrl();

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ivory/85 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="group flex items-center gap-2.5">
          {/* The atelier's own mark, not a letterform standing in for it. */}
          <Image
            src="/brand/khaka-mark-96.png"
            alt=""
            width={36}
            height={36}
            priority
            className="h-9 w-9 rounded-[11px] shadow-soft ring-1 ring-gold/25 transition-transform group-hover:scale-[1.03]"
          />
          <span className="leading-none">
            <span className="block font-display text-lg tracking-tight">Khaka Master</span>
            <span className="mt-0.5 block text-[10px] uppercase tracking-[0.18em] text-muted">
              Zari · Aari · Handwork
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-2 text-sm text-graphite transition-colors hover:bg-sand/70 hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-2 rounded-full border border-line bg-pearl px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-gold sm:inline-flex"
            >
              <MessageCircle className="h-4 w-4 text-emerald" aria-hidden />
              WhatsApp
            </a>
          )}
          {phone && (
            <a
              href={phone}
              className="hidden rounded-full p-2.5 text-graphite transition-colors hover:bg-sand/70 hover:text-ink sm:inline-flex"
              aria-label="Call the atelier"
            >
              <Phone className="h-4 w-4" aria-hidden />
            </a>
          )}

          {profile ? (
            <div className="hidden items-center gap-1.5 sm:flex">
              {["admin", "staff", "artisan"].includes(profile.role) && (
                <Link href="/admin" className="chip">
                  Admin
                </Link>
              )}
              <Link href="/account" className="chip">
                {profile.full_name?.split(" ")[0] || "Account"}
              </Link>
              <form action={signOut}>
                <button className="btn-quiet px-3 py-2 text-xs" type="submit">
                  Sign out
                </button>
              </form>
            </div>
          ) : (
            <Link href="/login" className="btn-primary hidden px-4 py-2.5 text-xs sm:inline-flex">
              Sign in
            </Link>
          )}

          {/* Mobile nav: <details> keeps this fully usable without JavaScript. */}
          <details className="group relative md:hidden">
            <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full border border-line bg-pearl">
              <Menu className="h-4.5 w-4.5" aria-hidden />
              <span className="sr-only">Menu</span>
            </summary>
            <div className="absolute right-0 top-12 w-56 rounded-2xl border border-line bg-pearl p-2 shadow-lift">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block rounded-xl px-3 py-2.5 text-sm text-graphite hover:bg-sand/60"
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-1.5 h-px bg-line" />
              {profile ? (
                <>
                  {["admin", "staff", "artisan"].includes(profile.role) && (
                    <Link href="/admin" className="block rounded-xl px-3 py-2.5 text-sm hover:bg-sand/60">
                      Admin dashboard
                    </Link>
                  )}
                  <Link href="/account" className="block rounded-xl px-3 py-2.5 text-sm hover:bg-sand/60">
                    My account
                  </Link>
                  <form action={signOut}>
                    <button className="w-full rounded-xl px-3 py-2.5 text-left text-sm hover:bg-sand/60">
                      Sign out
                    </button>
                  </form>
                </>
              ) : (
                <Link href="/login" className="block rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-sand/60">
                  Sign in
                </Link>
              )}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

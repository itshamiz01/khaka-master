import Link from "next/link";
import { MessageCircle, Phone, MapPin } from "lucide-react";

export function SiteFooter() {
  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "910000000000";

  return (
    <footer className="mt-20 border-t border-line bg-sand/40">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-xl">Khaka Master</p>
          <p className="mt-2 max-w-[26ch] text-sm leading-relaxed text-muted">
            Custom khaka & hand embroidery designs, drawn by hand and finished with care. Delivered
            nationwide.
          </p>
        </div>

        <nav aria-label="Shop">
          <p className="eyebrow">Explore</p>
          <ul className="mt-3 space-y-2 text-sm text-graphite">
            <li><Link className="hover:text-ink" href="/designs">All designs</Link></li>
            <li><Link className="hover:text-ink" href="/designs?occasion=bridal">Bridal collection</Link></li>
            <li><Link className="hover:text-ink" href="/designs?placement=border">Borders</Link></li>
            <li><Link className="hover:text-ink" href="/designs?work=zari">Zari work</Link></li>
          </ul>
        </nav>

        <nav aria-label="Service">
          <p className="eyebrow">Service</p>
          <ul className="mt-3 space-y-2 text-sm text-graphite">
            <li><Link className="hover:text-ink" href="/request">Custom order</Link></li>
            <li><Link className="hover:text-ink" href="/account">Track order</Link></li>
            <li><Link className="hover:text-ink" href="/login">Sign in</Link></li>
          </ul>
        </nav>

        <div>
          <p className="eyebrow">Talk to us</p>
          <ul className="mt-3 space-y-2.5 text-sm text-graphite">
            <li>
              <a className="inline-flex items-center gap-2 hover:text-ink" href={`https://wa.me/${whatsapp}`}>
                <MessageCircle className="h-4 w-4 text-emerald" aria-hidden /> WhatsApp
              </a>
            </li>
            <li>
              <a className="inline-flex items-center gap-2 hover:text-ink" href="tel:+910000000000">
                <Phone className="h-4 w-4 text-gold-dark" aria-hidden /> +91 00000 00000
              </a>
            </li>
            <li className="inline-flex items-center gap-2 text-muted">
              <MapPin className="h-4 w-4" aria-hidden /> Surat, Gujarat
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line/70">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Khaka Master. Handwork, honestly priced.</p>
          <p>Prices shown are indicative; your quote is final.</p>
        </div>
      </div>
    </footer>
  );
}

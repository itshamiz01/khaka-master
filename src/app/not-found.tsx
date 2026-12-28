import Link from "next/link";
import { Compass, Search } from "lucide-react";
import { SiteHeader } from "@/components/site-header";

/**
 * A 404 is a dead end only if we let it be. Two real destinations and the reason
 * the design number exists: people arrive here from a mistyped or retired
 * `KM-KHK-…` link, so the search box is the honest next step, not a shrug.
 */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
        <Compass className="h-7 w-7 text-gold-dark" aria-hidden />
        <p className="mt-4 text-[10px] uppercase tracking-[0.22em] text-muted">404</p>
        <h1 className="mt-1 font-display text-2xl text-ink">This page is not here</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-graphite">
          The link may be old, or the design number may have been retired. Every design we still
          publish has a catalogue entry.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link href="/designs" className="btn-primary">
            <Search className="h-4 w-4" aria-hidden />
            Browse the catalogue
          </Link>
          <Link href="/request" className="btn-ghost">
            Ask for a custom design
          </Link>
        </div>
      </div>
    </>
  );
}

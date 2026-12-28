import { Info } from "lucide-react";
import { isDemoData } from "@/lib/queries";

/**
 * Renders only when the live database was unreachable and the page is showing
 * the seed snapshot. Never hide this — showing demo data as if it were live
 * would mislead the person testing the app.
 */
export function DataModeBanner() {
  if (!isDemoData()) return null;

  return (
    <div className="border-b border-gold/30 bg-gold-wash/80">
      <div className="container-page flex items-start gap-2.5 py-2.5 text-[11px] leading-relaxed text-gold-dark">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <p>
          <strong className="font-medium">Preview data.</strong> This sandbox can&apos;t reach the live
          database, so this page is showing the seeded catalogue. Signing in and saving work in a real
          browser; on Vercel the app reads the live database.
        </p>
      </div>
    </div>
  );
}

import type { Metadata, Viewport } from "next";
import "@fontsource/cormorant-garamond/300.css";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { BottomNav } from "@/components/bottom-nav";
import { HideOnAdmin } from "@/components/site-chrome";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "Khaka Master — Custom Khaka & Hand Embroidery Designs",
    template: "%s · Khaka Master",
  },
  description:
    "Hand-drawn khaka tracing, zari and aari embroidery for bridal and boutique collections. Browse designs, send your own reference, get a quote. Delivered nationwide.",
  openGraph: {
    type: "website",
    title: "Khaka Master — Custom Khaka & Hand Embroidery Designs",
    description:
      "Hand-drawn khaka tracing and zari-aari handwork, made to order and delivered across India.",
    siteName: "Khaka Master",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FBF8F3",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-ivory"
        >
          Skip to content
        </a>
        <HideOnAdmin>
          <SiteHeader />
        </HideOnAdmin>
        <main id="main" className="page-enter flex-1 pb-20 md:pb-0">
          {children}
        </main>
        <HideOnAdmin>
          <SiteFooter />
          <BottomNav />
        </HideOnAdmin>
        {/* Item 32: real field p75 for LCP/INP/CLS and page views, straight from
            visitors' browsers. Both are first-party, cookieless and skip admin. */}
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}

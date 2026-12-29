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
import { ServiceWorkerRegistrar } from "@/components/service-worker";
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
  // iOS ignores the manifest for the home-screen icon and the status bar, so it gets
  // its own tags. Without `apple-mobile-web-app-capable` a saved icon reopens in
  // Safari with the browser chrome, which is exactly what an installed app should not do.
  applicationName: "Khaka Master",
  appleWebApp: {
    capable: true,
    title: "Khaka",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      // 32 and 48 are what a browser tab actually asks for; without them Chrome
      // downscales the 512 and the mark turns to mush at 16 px.
      { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  formatDetection: { telephone: false },
  // Older iOS releases only honour the Apple-prefixed capability flag; Next emits the
  // standard `mobile-web-app-capable` for newer ones. Ship both, harmlessly.
  other: { "apple-mobile-web-app-capable": "yes" },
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
        <ServiceWorkerRegistrar />
        {/* Item 32: real field p75 for LCP/INP/CLS and page views, straight from
            visitors' browsers. Both are first-party, cookieless and skip admin. */}
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}

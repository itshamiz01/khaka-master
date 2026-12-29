import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowRight, Check, Download, Share, Smartphone, Sparkles, WifiOff } from "lucide-react";
import { InstallApp } from "@/components/install-app";
import { InstallAdvice } from "@/components/install-advice";

export const metadata: Metadata = {
  title: "Install the app",
  description:
    "Put Khaka Master on your home screen — full screen, one tap, works like an app. No app store, no download size.",
};

/**
 * The shareable installation link.
 *
 * The URL is derived from the request, not from an env var, so the link a customer
 * copies is always the host they are actually on (production, a preview, or localhost
 * during review) and never a stale hardcoded domain.
 */
export default async function InstallPage() {
  const h = await headers();
  const host = h.get("host") ?? "khaka-master.vercel.app";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const url = `${proto}://${host}/install`;

  const steps = [
    {
      key: "android",
      title: "Android — Chrome",
      icon: Smartphone,
      items: [
        "Open this page in Chrome.",
        "Tap the ⋮ menu, top right.",
        "Choose “Install app” or “Add to Home screen”.",
        "Tap Install. The Khaka icon appears with your other apps.",
      ],
    },
    {
      key: "ios",
      title: "iPhone & iPad — Safari",
      icon: Share,
      items: [
        "Open this page in Safari (not Chrome — iOS only installs from Safari).",
        "Tap the Share button at the bottom.",
        "Scroll down and choose “Add to Home Screen”.",
        "Tap Add. It behaves like an app from then on.",
      ],
    },
    {
      key: "desktop",
      title: "Desktop — Chrome or Edge",
      icon: Download,
      items: [
        "Look for the install icon at the right of the address bar.",
        "Click it, then Install.",
        "Khaka opens in its own window, with its own taskbar icon.",
      ],
    },
  ];

  return (
    <div className="container-page py-10 sm:py-14">
      <div className="grid gap-10 lg:grid-cols-[1.05fr_.95fr] lg:items-start">
        <div>
          <p className="eyebrow">The app</p>
          <h1 className="mt-2 font-display text-4xl leading-[1.08] text-ink sm:text-[46px]">
            Khaka Master, on your home screen
          </h1>
          <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-graphite">
            Same designs, same atelier, one tap away. Installing puts the app icon beside your other
            apps, opens it full screen without a browser bar, and keeps the last pages you visited
            reachable when the signal drops.
          </p>

          {/* Said before the button, not after it: most people who arrive here came from
              a message, and the browser inside a message app cannot install anything. */}
          <InstallAdvice />

          <div className="mt-4">
            <InstallApp url={url} />
          </div>

          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {[
              { icon: Sparkles, text: "One tap from the home screen — no store, no download size" },
              { icon: Check, text: "Your account, orders and quotations stay signed in" },
              { icon: WifiOff, text: "A proper offline screen instead of a browser error" },
              { icon: Smartphone, text: "Full screen: no address bar over the designs" },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-2.5 rounded-xl border border-line bg-pearl px-3.5 py-3 text-[12.5px] leading-relaxed text-graphite">
                <Icon className="mt-[2px] h-3.5 w-3.5 shrink-0 text-gold-dark" aria-hidden />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3">
          <div className="rounded-xl2 border border-line bg-pearl p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-512.png"
              alt="Khaka Master app icon"
              width={512}
              height={512}
              className="mx-auto w-32 rounded-[28px] shadow-lift sm:w-40"
            />
            <p className="py-3 text-center text-[11px] uppercase tracking-[0.14em] text-muted">
              Khaka Master · 100% web, 0 MB store download
            </p>
          </div>

          {steps.map((step) => (
            <section key={step.key} className="rounded-xl2 border border-line bg-pearl p-5">
              <h2 className="flex items-center gap-2 font-display text-lg text-ink">
                <step.icon className="h-4 w-4 text-gold-dark" aria-hidden />
                {step.title}
              </h2>
              <ol className="mt-2.5 space-y-1.5">
                {step.items.map((item, index) => (
                  <li key={item} className="flex gap-2 text-[12.5px] leading-relaxed text-graphite">
                    <span className="mt-[1px] grid h-4 w-4 shrink-0 place-items-center rounded-full bg-sand text-[10px] text-ink">
                      {index + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          <p className="px-1 text-[11px] leading-relaxed text-muted">
            This is a web app, not an App Store listing — nothing to download, nothing to update
            manually. Uninstall it the same way you remove any home-screen icon.
          </p>
        </div>
      </div>

      <div className="mt-12 rounded-xl2 border border-gold/30 bg-gold-wash/40 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-[54ch]">
            <h2 className="font-display text-2xl text-ink">Send it to a friend</h2>
            <p className="mt-1.5 text-[13px] leading-relaxed text-graphite">
              Share this page — {url} — and they can install it themselves in two taps. No account is
              needed to browse the designs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/designs" className="btn-primary text-xs">
              Browse designs <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
            <Link href="/calculator" className="btn-ghost text-xs">
              Rate calculator
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, ExternalLink, RefreshCw } from "lucide-react";
import { detectInstallSituation, type InstallAdvice as Advice } from "@/lib/install-context";

/**
 * The reason the install is not working, said out loud at the top of the page.
 *
 * Most people who reach this link meet it inside WhatsApp, and WhatsApp's browser has no
 * install option at all — no amount of tapping the page will produce one. So the page
 * names the trap, gives the exact way out of it, and offers the link ready to copy.
 * Everything is decided after mount because the user agent only exists in the browser.
 */
export function InstallAdvice() {
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setAdvice(
      detectInstallSituation(navigator.userAgent, {
        maxTouchPoints: navigator.maxTouchPoints,
        standalone:
          window.matchMedia("(display-mode: standalone)").matches ||
          (navigator as unknown as { standalone?: boolean }).standalone === true,
      }),
    );
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function reload() {
    window.location.reload();
  }

  if (!advice) return null;

  if (advice.situation === "installed") {
    return (
      <p className="mt-6 flex items-center gap-2 rounded-xl2 border border-emerald/30 bg-emerald/5 px-4 py-3 text-sm font-medium text-emerald">
        <Check className="h-4 w-4" aria-hidden /> Installed. This page is running inside the app.
      </p>
    );
  }

  const blocked = advice.situation === "in-app" || advice.situation === "ios-other-browser";

  return (
    <section
      className={
        blocked
          ? "mt-6 rounded-xl2 border border-wine/40 bg-wine/5 p-5"
          : "mt-6 rounded-xl2 border border-gold/30 bg-gold-wash/40 p-5"
      }
      aria-live="polite"
    >
      <p className="flex items-start gap-2 text-[15px] font-medium text-ink">
        {blocked ? (
          <AlertTriangle className="mt-[3px] h-4 w-4 shrink-0 text-wine" aria-hidden />
        ) : (
          <Check className="mt-[3px] h-4 w-4 shrink-0 text-emerald" aria-hidden />
        )}
        <span>{advice.headline}</span>
      </p>

      <ol className="mt-3 space-y-2 text-[13px] leading-relaxed text-graphite">
        {advice.steps.map((step, index) => (
          <li key={step} className="flex gap-2.5">
            <span className="mt-[1px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gold/40 font-mono text-[11px] text-gold-dark">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="btn-ghost text-xs">
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald" aria-hidden />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden />
          )}
          {copied ? "Link copied" : "Copy the link"}
        </button>

        {blocked ? (
          <a href="/" className="btn-ghost text-xs">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Back to the site
          </a>
        ) : null}

        {advice.situation === "android" ? (
          <button type="button" onClick={reload} className="btn-ghost text-xs">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Reload if “Install app” is missing
          </button>
        ) : null}
      </div>

      {advice.situation === "android" ? (
        <p className="mt-3 text-[12px] leading-relaxed text-muted">
          Chrome only offers “Install app” once the page has started its offline worker. That
          happens a second after the page loads, so the option sometimes appears only on a second
          visit — reloading is enough, nothing needs to be downloaded.
        </p>
      ) : null}
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, X } from "lucide-react";

/**
 * Why the install button is or is not there, read from the browser itself.
 *
 * Installing a web app fails silently by design: the browser shows no error, it simply
 * offers "Add to Home screen" — a bookmark that opens in a tab — instead of "Install
 * app". The reasons are almost always one of five things, and every one of them can be
 * checked from inside the page. So the page checks them and says which one it is,
 * instead of leaving a customer to guess.
 */

type Status = "ok" | "warn" | "fail";

type Check = { label: string; status: Status; detail: string };

const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|MicroMessenger|Snapchat|Twitter|LinkedInApp|GSA\//i;

function browserName(ua: string): string {
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\//.test(ua)) return "Opera";
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
  if (/Firefox|FxiOS/.test(ua)) return "Firefox";
  if (/CriOS|Chrome/.test(ua)) return "Chrome";
  if (/Safari/.test(ua)) return "Safari";
  return "your browser";
}

export function InstallDiagnostics({ promptReady }: { promptReady: boolean }) {
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [verdict, setVerdict] = useState<{ status: Status; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function inspect() {
      const ua = navigator.userAgent;
      const host = location.hostname;
      const isLocalhost = host === "localhost" || host === "127.0.0.1";
      const secure = location.protocol === "https:" || isLocalhost;
      const inApp = IN_APP.test(ua);
      const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      const iosNonSafari = ios && /CriOS|FxiOS|Edgios|OPiOS/.test(ua);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;

      const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');

      let registration: ServiceWorkerRegistration | null = null;
      if ("serviceWorker" in navigator) {
        try {
          registration = (await navigator.serviceWorker.getRegistration("/")) ?? null;
        } catch {
          registration = null;
        }
      }

      const rows: Check[] = [
        {
          label: "Secure connection",
          status: secure ? "ok" : "fail",
          detail: secure
            ? "Served over HTTPS, which every browser requires before it will install."
            : "A web app can only be installed over HTTPS.",
        },
        {
          label: "Install manifest",
          status: manifest ? "ok" : "fail",
          detail: manifest
            ? `Found at ${manifest.href.replace(location.origin, "")} — name, icons and start page are declared.`
            : "No manifest link on the page, so the browser sees a website, not an app.",
        },
        {
          label: "Offline worker",
          status: registration?.active ? "ok" : registration ? "warn" : "warn",
          detail: registration?.active
            ? "Registered and running, so the app opens offline too."
            : registration
              ? "Registered but not active yet — reload once and it will take over."
              : "Not started yet. It registers a moment after the first page load; reload if this stays empty.",
        },
        {
          label: "Browser",
          status: inApp ? "fail" : iosNonSafari ? "warn" : "ok",
          detail: inApp
            ? "You are inside another app's built-in browser. Install is blocked there — copy the link and open it in Chrome or Safari itself."
            : iosNonSafari
              ? `On iPhone and iPad only Safari can install. You are in ${browserName(ua)} — open this page in Safari.`
              : `${browserName(ua)} can install this. ${
                  /Android/.test(ua) ? "Menu ⋮ → Install app." : "Look for the install icon in the address bar."
                }`,
        },
      ];

      if (standalone) {
        rows.push({
          label: "Running as an app",
          status: "ok",
          detail: "You are already inside the installed app — nothing left to do.",
        });
      }

      if (!cancelled) {
        setChecks(rows);

        if (standalone) {
          setVerdict({ status: "ok", text: "Installed and running full screen." });
        } else if (inApp) {
          setVerdict({
            status: "fail",
            text: "This page is inside another app's browser. Copy the link below, open it in Chrome or Safari, then install from there.",
          });
        } else if (iosNonSafari) {
          setVerdict({ status: "warn", text: "Open this page in Safari to install it on an iPhone or iPad." });
        } else if (!secure) {
          setVerdict({ status: "fail", text: "Install needs the HTTPS address, not a local one." });
        } else if (!registration?.active) {
          setVerdict({ status: "warn", text: "Reload the page once — the offline worker has to start before a browser offers install." });
        } else if (promptReady) {
          setVerdict({ status: "ok", text: "This browser is ready to install — use the install button above." });
        } else {
          setVerdict({
            status: "warn",
            text: /Android/.test(ua)
              ? "The browser has not offered the install prompt yet. Try Menu ⋮ → Install app. If it only says “Add to Home screen”, an older copy of the app is probably still installed — uninstall it first, then reload."
              : "If the menu only offers a bookmark, uninstall any older copy of the app first, then reload this page.",
          });
        }
      }
    }

    void inspect();
    return () => {
      cancelled = true;
    };
  }, [promptReady]);

  if (!checks) return null;

  const tone =
    verdict?.status === "ok" ? "text-emerald" : verdict?.status === "warn" ? "text-ink" : "text-wine";

  return (
    <div className="mt-4 rounded-xl border border-line bg-white/70 p-4">
      <p className="eyebrow">Install check</p>
      {verdict ? (
        <p className={`mt-1.5 flex gap-2 text-[13px] leading-relaxed font-medium ${tone}`}>
          {verdict.status === "fail" ? (
            <X className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden />
          ) : verdict.status === "warn" ? (
            <AlertTriangle className="mt-[3px] h-3.5 w-3.5 shrink-0 text-gold-dark" aria-hidden />
          ) : (
            <Check className="mt-[3px] h-3.5 w-3.5 shrink-0" aria-hidden />
          )}
          <span className="font-normal text-graphite">{verdict.text}</span>
        </p>
      ) : null}

      <ul className="mt-3 space-y-2">
        {checks.map((check) => (
          <li key={check.label} className="flex gap-2 text-[12px] leading-relaxed">
            {check.status === "ok" ? (
              <Check className="mt-[2px] h-3.5 w-3.5 shrink-0 text-emerald" aria-hidden />
            ) : check.status === "warn" ? (
              <AlertTriangle className="mt-[2px] h-3.5 w-3.5 shrink-0 text-gold-dark" aria-hidden />
            ) : (
              <X className="mt-[2px] h-3.5 w-3.5 shrink-0 text-wine" aria-hidden />
            )}
            <span>
              <span className="font-medium text-ink">{check.label}</span>
              <span className="text-muted"> — {check.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

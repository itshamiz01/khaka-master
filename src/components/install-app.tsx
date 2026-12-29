"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, Share2, Smartphone } from "lucide-react";
import { InstallDiagnostics } from "@/components/install-diagnostics";

type Platform = "android" | "ios" | "desktop" | "other";

/**
 * The install button, and the honest instructions underneath it.
 *
 * Android/Chrome fires `beforeinstallprompt`; holding onto that event lets one button
 * open the real install dialog. iOS has no such API — Apple requires the Share menu —
 * so there the button cannot exist and the steps must carry the whole job. Everything
 * is decided in the browser because the server has no idea what device is asking.
 */
export function InstallApp({ url }: { url: string }) {
  const [platform, setPlatform] = useState<Platform>("other");
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<{ prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/.test(ua);
    setPlatform(isIOS ? "ios" : isAndroid ? "android" : "desktop");

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);

    function onPrompt(event: Event) {
      // Stop Chrome's own mini-infobar so the page keeps control of the moment.
      event.preventDefault();
      setPrompt(event as unknown as typeof prompt);
    }
    function onInstalled() {
      setInstalled(true);
      setPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    setPrompt(null);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Khaka Master",
          text: "Khaka designs, custom studio work and order tracking.",
          url,
        });
      } catch {
        /* the user dismissed the sheet — nothing to do */
      }
    } else {
      void copy();
    }
  }

  return (
    <div className="rounded-xl2 border border-gold/30 bg-gold-wash/40 p-5 sm:p-6">
      {installed ? (
        <p className="flex items-center gap-2 text-sm font-medium text-emerald">
          <Check className="h-4 w-4" aria-hidden /> Installed — open Khaka from your home screen.
        </p>
      ) : (
        <>
          {prompt ? (
            <button type="button" onClick={install} className="btn-primary w-full justify-center sm:w-auto">
              <Download className="h-4 w-4" aria-hidden /> Install Khaka Master
            </button>
          ) : (
            <p className="flex items-start gap-2 text-[13px] leading-relaxed text-graphite">
              <Smartphone className="mt-[2px] h-4 w-4 shrink-0 text-gold-dark" aria-hidden />
              <span>
                {prompt
                  ? "Tap the button to install."
                  : platform === "ios"
                    ? "On iPhone, installing is done from Safari’s Share menu — the steps are above."
                    : platform === "android"
                      ? "If an install button does not appear here, the steps above say what your browser needs."
                      : "Open this page on your phone to install it, or use the install icon in the address bar."}
              </span>
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={share} className="btn-ghost text-xs">
              <Share2 className="h-3.5 w-3.5" aria-hidden /> Share the link
            </button>
            <button type="button" onClick={copy} className="btn-ghost text-xs">
              {copied ? <Check className="h-3.5 w-3.5 text-emerald" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
              {copied ? "Link copied" : "Copy link"}
            </button>
          </div>
        </>
      )}

      <p className="mt-3 break-all font-mono text-[11px] text-muted">{url}</p>

      {/* The browser's own answer to "why is there no install button?", so a stuck
          customer can be helped without guessing which device or which menu they saw. */}
      <InstallDiagnostics promptReady={Boolean(prompt)} />
    </div>
  );
}

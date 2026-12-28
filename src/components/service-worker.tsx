"use client";

import { useEffect } from "react";

/**
 * Registers the service worker — once, in production only.
 *
 * In development a worker fights hot reload and caches assets that no longer exist,
 * so it is skipped there. Failures are swallowed on purpose: an app that cannot
 * register a worker is still a working app, and a thrown error here would surface as
 * a broken page for no reason the customer can act on.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}

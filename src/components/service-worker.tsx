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

    // Register at once rather than after `load`. Chrome will not offer "Install app"
    // until a worker with a fetch handler is active, and a first-time visitor who
    // arrives from a shared link used to have to reload before the option appeared.
    // Registering early makes the install offer show on that first visit.
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    };

    register();

    // A phone that was asleep in a background tab can miss the first attempt; asking
    // again when the page is shown costs nothing and closes that gap.
    const onVisible = () => {
      if (document.visibilityState === "visible") register();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  return null;
}

/**
 * Fire-and-forget error reporting from the browser.
 *
 * Runs from an error boundary, which means the page may be about to be replaced —
 * so `sendBeacon` is used where available: the browser keeps the request alive
 * even if the tab navigates away, which `fetch` without `keepalive` does not.
 *
 * The report is intentionally small and anonymous: a message, the first few stack
 * frames, the path, and the digest Next already put on the error. No cookies are
 * read, no ids are attached, and nothing about the person is included.
 */

const SEEN = new Set<string>();
const MAX_UNIQUE = 5;

export type ClientError = Error & { digest?: string };

export function reportClientError(error: ClientError, source: "boundary" | "global" | "route"): void {
  if (typeof window === "undefined") return;

  const message = String(error?.message ?? "Unknown error").slice(0, 500);
  const digest = error?.digest;
  const fingerprint = `${source}:${digest ?? ""}:${message}`;

  // A boundary that re-renders in a loop must not become a request loop.
  if (SEEN.has(fingerprint) || SEEN.size >= MAX_UNIQUE) return;
  SEEN.add(fingerprint);

  const body = JSON.stringify({
    message,
    stack: typeof error?.stack === "string" ? error.stack.slice(0, 4000) : undefined,
    digest,
    path: window.location.pathname,
    source,
  });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/client-log", blob)) return;
    }
    void fetch("/api/client-log", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Reporting must never itself throw.
  }
}

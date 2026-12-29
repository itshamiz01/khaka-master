/**
 * Khaka Master service worker.
 *
 * Deliberately conservative. Every screen in this app is authenticated and personal
 * (orders, quotes, measurements), so cached HTML is a data-leak waiting to happen the
 * first time one session changes to another on a shared phone.
 *
 * The rules:
 *   • Never cache a navigation response. Ask the network; if it fails, show the
 *     offline page. A cached "My orders" page is worse than an honest error.
 *   • Cache only immutable build assets and icons — things whose URL changes when
 *     the content does (/_next/static/…) or that are static files.
 *   • Bump CACHE_VERSION on a deploy; old caches are deleted on activate.
 */

const CACHE_VERSION = "khaka-v2-53";
const SHELL = [
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/catalogue/")
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations: network only, offline page on failure. No HTML is ever stored.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(CACHE_VERSION);
        return (await cache.match("/offline.html")) ?? Response.error();
      }),
    );
    return;
  }

  // Immutable assets: cache-first, then fill the cache.
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});

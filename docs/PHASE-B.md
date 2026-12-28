# Phase B — fast

_Completed 2026-12-28 · commit `298b58a` · items 1, 2, 3, 4, 5, 6, 7_

Every number below was produced by running the code, not estimated. Where a number
could not be measured in this environment it says so, with the reason.

## 6 — N+1 / duplicate queries

Measurement tool: `DEBUG_QUERIES=1 npm run dev` logs every `.from()`, `.rpc()` and
`auth.getUser()` call. It is silent and free unless that env var is set, so it stays in
the codebase as a permanent diagnostic.

**`/designs/[code]`, one request, before → after**

| | Before | After |
| --- | --- | --- |
| `auth.getUser` | 2 | **1** |
| `from designs` | 3 | **2** |
| **Total round trips** | **5** | **3** |

Two fixes, both one-liners in spirit:

1. `loadDesign` wrapped in React's `cache()` — `generateMetadata` and the page component
   each fetched the same design row. Now the second call reuses the first. Per-request
   only; nothing is shared between visitors.
2. `getProfile()` wrapped in `cache()` — the site header in the layout and the page both
   asked for the profile.

The rest of the query layer was already sound: admin joins are batched `.in()` lookups,
not loops.

## 1 — caching (no Redis)

Measured hot path: `categories` — 43 rows, identical for every visitor, needed by the
header on every page. Cached with `unstable_cache`:

- TTL 3600 s, tag `catalogue-categories`
- invalidated by `revalidateTag()` on every catalogue write (`saveDesign`, `togglePublish`)
- served through `src/lib/supabase/public.ts` — an anon, cookie-free client, because a
  cache shared by two visitors must never contain one visitor's session

Verified the safety property that matters: **failures are not cached.** With the database
unreachable, two consecutive requests both attempted the query (`[query] from categories
(public)` twice) and both fell back to the demo snapshot — a transient outage cannot be
baked into the menu for an hour.

Not verified here: that a *successful* read is served from cache on the second request.
That needs a live database; the code path only caches a resolved value.

Redis: **still not added.** One indexed query per cold render does not justify a service.
Revisit when production traces show a hot read (Phase D will produce those traces).

## 2 — search debounce + stale responses

`src/components/design-search.tsx`: 300 ms debounce, then a single `router.replace`
inside `useTransition`.

Stale responses are solved by construction rather than with `AbortController`: a newer
`router.replace` supersedes the in-flight navigation, so a slow result for "peac" can
never land after "peacock". The input also keeps a normal `<form action="/designs">`, so
search still works with JavaScript disabled.

Side effects: the query is cleared from page 1 (a new search never lands on page 4), and
the clear button + spinner both have accessible labels.

## 3 — images

Already correct, now documented and pinned:

- `next/image` everywhere in customer-facing pages; hero is `priority`, everything below
  the fold is lazy by default.
- All images sit in fixed aspect-ratio boxes, so they reserve their space before they
  load (no cumulative layout shift from images).
- Pattern cards already carry a `.skeleton` shimmer until decoded.

## 4 — modern formats, measured

`next.config.ts` already asked for AVIF/WebP; this is what is actually delivered:

| | Bytes |
| --- | --- |
| Source JPEG (`khk-1013-p1.jpg`, 640 px) | 7,769 |
| Delivered AVIF at 640 px | **3,612** (−53%) |
| Delivered JPEG to a client that cannot do AVIF | 7,769 |

Also fixed: the optimizer was caching variants for **60 seconds**, so the same file was
being re-encoded constantly. `minimumCacheTTL` is now 31 days — measured response header
went from `max-age=60` to `max-age=2678400`. Catalogue images are immutable (a re-crop
gets a new path), so this is safe.

Originals are kept in two places: the repo (`public/catalogue/*.jpg`, both card and `-lg`
sizes) and the Supabase `designs` bucket for anything uploaded through the admin.

## 5 — pagination

| Surface | Before | After |
| --- | --- | --- |
| `/designs` (catalogue) | paginated, `perPage` caller-controlled | paginated, **clamped to 48** |
| `/admin/orders` | all rows | 50/page + `Pager`, `count: "exact"` |
| `/admin/quotes` | all rows | 50/page + `Pager` |
| `/admin/customers` | all rows | 50/page + `Pager`; totals still computed over **all** customers so the tiles stay true on page 3 |
| `/orders` (customer) | all rows | 50/page + `Pager` |

`MAX_PER_PAGE = 100` and every page value is clamped server-side — a crafted
`?page=-5&perPage=100000` cannot ask for the table. `src/components/pager.tsx` is
server-rendered: two links, no client JS, preserves filters across page changes.

## 7 — compression, measured

On the production build (`npm run build && npm run start`):

| Asset | Uncompressed | gzip | brotli |
| --- | --- | --- | --- |
| `/designs` HTML (132,714 B) | 132,714 | **15,163** (−88.6%) | **10,782** (−91.9%) |
| `/designs/KM-KHK-1013` HTML (88,913 B) | 88,913 | served with `Content-Encoding: gzip` | — |

`next start` negotiates gzip (`Content-Encoding: gzip` confirmed on the wire); Vercel's
edge serves brotli to browsers that ask for it. `compress: true` is now explicit in
`next.config.ts` so it cannot be switched off by accident.

## Verified / not verified

Verified: `tsc --noEmit` clean · `npm run build` green · schema validator **22/22** ·
all routes 200 including `?q=` · query counts before/after · AVIF negotiation + cache TTL
on real responses · gzip on the wire · gzip/brotli byte counts.

Not verifiable here: the pagination UI on admin/customer pages (needs a signed-in session,
and this sandbox cannot reach Supabase), and cache-hit behaviour for categories (needs a
live database). Both are type-checked and follow code paths already proven on public pages.

## Deferred

| Thing | Why |
| --- | --- |
| Redis | one indexed query does not justify a service at this traffic; Phase D traces will say if that changes |
| Streaming Suspense boundaries | `loading.tsx` per route is Phase C item 8 — better done with the skeleton pass |
| Pre-generating AVIF files in the repo | the edge already does it on demand and caches for 31 days; duplicating 18 files × 2 formats is maintenance with no measurable gain |
| Caching `listDesigns` | every query string is its own cache entry; the hit rate is near zero and invalidation would be wrong |

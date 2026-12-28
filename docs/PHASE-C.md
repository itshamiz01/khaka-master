# Phase C — Looks & Feel (items 8–13)

Scope agreed: **8** no blank screens / skeletons · **9** optimistic save with rollback · **10** no layout
shift (CLS) · **11** responsive at 360 / 768 / 1440 · **12** empty states with a next action · **13**
elegant loading/transitions honouring reduced-motion.

Two honesty notes that apply to this whole page:

- There is **no browser in this build sandbox**. Everything below was verified by reading code, by
  compiling, and by curling the production server. Item 11 (responsive) and the *appearance* of the
  skeletons are therefore **reasoned, not seen**. They are labelled that way in the table. Please open
  the deployed site on a 360 px phone before signing this phase off.
- The sandbox has **no network route to Supabase**, so every page falls back to the bundled snapshot
  after a failed fetch. That is a sandbox artifact, not app latency, and no number here is quoted as a
  latency measurement.

---

## 8. No blank screens — skeleton per route

`src/components/skeletons.tsx` (new) holds the primitives — `Bar`, `PageHeaderSkeleton`,
`DesignGridSkeleton`, `FiltersSkeleton`, `DesignDetailSkeleton`, `TableSkeleton`, `ListSkeleton`,
`StatsSkeleton`, `LoadingAnnouncement`. Each one mirrors the real layout it stands in for, so the jump
from skeleton to content is small. All of them are `aria-hidden`, with a single visually hidden
"Loading…" line in `role="status"` so screen readers hear one announcement instead of a wall of boxes.

Seven `loading.tsx` files render them at the segment root of each slow route:

| Route | Skeleton |
|---|---|
| `/` | page header + design grid |
| `/designs` | header + filter bar + grid |
| `/designs/[code]` | two-column detail: image left, specs right |
| `/orders` | header + order list |
| `/profile` | header + stats + saved-design strip |
| `/request` | header + form column |
| `/admin` | stats row + table |

Evidence: `find .next/static/chunks/app -name "loading*.js"` returns **7** chunks, one per segment
(`/`, `/admin`, `/designs`, `/designs/[code]`, `/orders`, `/profile`, `/request`).

**Before:** every navigation to those routes was a blank screen until the server finished — worst on
the design detail page, which does three round trips before it can render anything.

## 9. Optimistic save, with rollback and a real message

`src/components/save-button.tsx` is a client component around the existing `toggleFavorite` server
action, wired into `/designs/[code]`.

- `useOptimistic` flips the heart the instant it is tapped; the confirmed `{ ok, saved }` answer from
  the server replaces the guess when it lands.
- On failure nothing is committed to state, so React discards the optimistic value — **the heart rolls
  back by itself**. The reason (`{ ok:false, error }`) is printed under the button: "Sign in to save
  designs." for a guest, the rate-limit sentence when the 120/min allowance is spent, or a plain
  "check your connection" otherwise.
- `aria-pressed` carries the saved state; `aria-busy` carries the in-flight state; the message lives in
  a reserved-height `aria-live="polite"` line so nothing jumps when it appears.

The contract was verified before wiring: `toggleFavorite` returns `{ ok: true, saved }` or
`{ ok: false, error }` (`src/app/actions.ts`), unchanged.

## 10. No layout shift

- Skeleton blocks reserve the same height as the content that replaces them (fixed `aspect-*` ratios
  and fixed bar heights, never "empty for a moment").
- `html { scrollbar-gutter: stable }` — the scrollbar's width is reserved at all times, so a page that
  grows from short to tall does not shunt 8 px sideways.
- Every customer-facing `<Image>` already carries `fill` or explicit width/height (checked file by
  file), and the save message uses a `min-h-4` line instead of inserting a new row.
- Fonts self-host with `font-display: swap` and metric-compatible fallbacks (Phase B), so text does not
  reflow when the display face lands.

CLS was **not measured in a browser** — no Lighthouse here. The mechanisms above are the ones that
cause it, and each is closed off; treat the "good CLS" claim as reasoned until a real device pass.

## 11. Responsive at 360 / 768 / 1440

Fixed for the narrow end, where the old markup actually broke:

- **`/admin/orders`** and **`/admin/customers`**: the table wrapper was `overflow-hidden`, which
  clipped six of the eight columns with no way to reach them. Now `overflow-x-auto` with a
  `min-w-[560px]` table — the table scrolls inside its card, the page does not.
- **`/admin`** (overview): the recent-orders table had **no** wrapper at all, so its columns pushed the
  whole page wide. Now wrapped in `overflow-x-auto`, `min-w-[520px]`.
- Verified no `w-screen` or `100vw` anywhere; the admin sidebar is `hidden … lg:flex` behind a mobile
  drawer; grids step 2 → 3 → 6 columns; the bottom tab bar is `md:hidden` and `<main>` carries
  `pb-20 md:pb-0` so the bar never covers the last row.

**Not verified visually.** `curl` cannot see a 360 px viewport. Ask for a phone check before sign-off.

## 12. Empty states with a next action

`src/components/empty-state.tsx` (new) is one shared component: icon, title, one explanatory line, a
primary action and an optional secondary action. Every list surface now uses it, and — this was the
real gap — **every one of them offers somewhere to go**:

| Surface | Was | Now |
|---|---|---|
| `/orders` | "No orders yet" text only | + "Browse designs" and "Request a custom design" |
| `/profile` saved designs | "Tap the heart…" text only | + "Find something to save" |
| `/designs` no matches | "Nothing matches" | + "Clear filters" and "Request a custom design" |
| `/admin/orders` | text only | + "View all designs" / reset |
| `/admin/quotes` | text only | + link to requests |
| `/admin/requests` | text only, **no action** | + "View designs" |
| `/admin/customers` | text only, **no action** | + "View orders" |

Evidence: `curl "/designs?q=zzzznotfound"` → 200 and the rendered HTML contains "Nothing matches that
yet.", "Clear filters" and "Request a custom design".

## 13. Transitions that respect the setting

- `.page-enter` (260 ms, `cubic-bezier(.22,1,.36,1)`, `both`) runs on `<main>`: content settles rather
  than snaps. Restrained by design — one transform, no blur, no stagger.
- `@keyframes page-enter` is declared once, **outside** `@layer utilities`, so it never depends on layer
  flattening.
- The existing `prefers-reduced-motion: reduce` block zeroes animation and transition durations
  globally, so for anyone who asks their OS for less motion the page simply appears.
- Skeleton shimmer sits on the same reduced-motion override — it stops pulsing too.

Compiled CSS evidence (grepped from `.next/static/css`):

```
.page-enter{animation:page-enter .26s cubic-bezier(.22,1,.36,1) both}
@keyframes page-enter            × 1
prefers-reduced-motion:reduce){*,:after,:before{animation-duration:.001ms!important;…}}
scrollbar-gutter:stable          × 1
```

---

## Verification run

| Check | Result |
|---|---|
| `npx tsc --noEmit` (excluding TS6053) | clean |
| `rm -rf .next && npm run build` | green, 17/17 static pages |
| Route `loading.tsx` chunks emitted | 7 |
| `/`, `/designs`, `/designs/KM-KHK-1013`, `/login`, `/orders`, `/profile`, `/request`, `/designs?q=…` | all **200** |
| Empty-state copy present in HTML | yes |
| `w-screen` / `100vw` occurrences | 0 |
| Customer `<Image>` without `fill`/`width` | 0 |

## Deferred (deliberately)

- **Lighthouse / real-device CLS and 360 px screenshots** — needs a browser; please check on a phone.
- **Dark mode** — parked by your brief ("later").
- **View Transitions API** for route changes — appealing, but Safari support is uneven and it would
  fight the existing `page-enter`; revisit after launch.
- **Skeleton for `/admin/*` sub-routes** — the `/admin` skeleton covers the segment; sub-pages are
  fast because they are one query each.

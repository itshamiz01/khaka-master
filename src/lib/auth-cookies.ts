import type { CookieOptions } from "@supabase/ssr";

/**
 * Cookie policy for the Supabase session, shared by the server client and the
 * middleware so a refresh never silently downgrades what sign-in set.
 *
 * httpOnly  — JavaScript cannot read the session; an XSS bug can no longer steal it.
 * secure    — https only in production (local dev is http, so it would break login).
 * sameSite  — lax: survives top-level navigation back from email links, blocks CSRF POSTs.
 * maxAge    — 30 days of sliding refresh. Access tokens stay 1 hour (jwt_exp 3600)
 *             with rotation enabled, so a stolen access token ages out fast.
 */
export const AUTH_COOKIE_OPTIONS: CookieOptions & { httpOnly: boolean; secure: boolean } = {
  path: "/",
  sameSite: "lax",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  maxAge: 60 * 60 * 24 * 30,
};

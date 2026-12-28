import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieBatch = { name: string; value: string; options?: CookieOptions }[];
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_OPTIONS } from "@/lib/auth-cookies";
import { checkRateLimitEdge } from "@/lib/rate-limit-edge";

/**
 * Two jobs, in this order:
 *   1. Throttle abusive traffic and answer with a real 429 + Retry-After.
 *   2. Refresh the Supabase session and keep /admin behind a login.
 *
 * Role checks (admin vs customer) also happen server-side in the admin layout —
 * this is the cheap gate, not the only one.
 */

type Rule = { name: string; limit: number; window: number };

/**
 * Kept deliberately small: only the endpoints where abuse actually costs money,
 * time, or CPU. Everything else stays unthrottled at the edge so ordinary use
 * never pays a database round trip for a request it was going to be allowed.
 */
const RULES = {
  auth: { name: "auth", limit: 10, window: 15 * 60 }, // sign in / sign up
  request: { name: "request", limit: 20, window: 60 * 60 }, // custom request submit
  upload: { name: "upload", limit: 30, window: 60 }, // admin image uploads
  search: { name: "search", limit: 40, window: 60 }, // /designs?q=…
} satisfies Record<string, Rule>;

function ruleFor(method: string, pathname: string, query: string | null): Rule | null {
  if (method === "POST") {
    if (pathname === "/login" || pathname === "/signup") return RULES.auth;
    if (pathname === "/request") return RULES.request;
    if (pathname.startsWith("/admin/designs")) return RULES.upload;
    return null;
  }
  if (pathname === "/designs" && (query ?? "").trim().length > 1) return RULES.search;
  return null;
}

function clientIp(request: NextRequest): string {
  // x-real-ip / x-vercel-forwarded-for are set by the platform and cannot be
  // spoofed by the client. A caller-supplied x-forwarded-for can, so it is used
  // only as a fallback and only its last hop.
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();

  const vercel = request.headers.get("x-vercel-forwarded-for");
  if (vercel) return vercel.split(",")[0].trim();

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded.split(",").map((hop) => hop.trim()).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }

  return "unknown";
}

function tooManyRequests(rule: Rule, retryAfter: number): NextResponse {
  const seconds = Math.max(1, Math.ceil(retryAfter));
  const body = `Too many requests. Please try again in ${seconds} second${seconds === 1 ? "" : "s"}.`;
  return new NextResponse(body, {
    status: 429,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "retry-after": String(seconds),
      "cache-control": "no-store",
      "x-ratelimit-limit": String(rule.limit),
      "x-ratelimit-window": String(rule.window),
    },
  });
}

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const ip = clientIp(request);

  // ---- 1. Rate limiting -------------------------------------------------
  const rule = ruleFor(request.method.toUpperCase(), pathname, searchParams.get("q"));

  if (rule) {
    const verdict = await checkRateLimitEdge(`${rule.name}:${ip}`, rule.limit, rule.window);
    if (!verdict.allowed) return tooManyRequests(rule, verdict.retryAfter);
  }

  // ---- 2. Session refresh + /admin gate ---------------------------------
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: AUTH_COOKIE_OPTIONS,
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieBatch) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, { ...AUTH_COOKIE_OPTIONS, ...options }),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (pathname.startsWith("/admin") && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and public images.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|catalogue/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js)$).*)",
  ],
};

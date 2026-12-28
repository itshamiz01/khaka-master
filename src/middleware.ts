import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieBatch = { name: string; value: string; options?: CookieOptions }[];
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_OPTIONS } from "@/lib/auth-cookies";
import { checkRateLimitEdge } from "@/lib/rate-limit-edge";
import { log, requestIdFrom } from "@/lib/log";

/**
 * Three jobs, in this order:
 *   1. Stamp a request id so every log line from this request can be joined up.
 *   2. Throttle abusive traffic and answer with a real 429 + Retry-After.
 *   3. Refresh the Supabase session and keep /admin behind a login.
 *
 * Role checks (admin vs customer) also happen server-side in the admin layout —
 * this is the cheap gate, not the only one.
 *
 * The id is forwarded on the *request* as well as the response, so a server
 * action's log line carries the same `rid` as the page view that triggered it.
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

async function handle(request: NextRequest, requestHeaders: Headers) {
  const { pathname, searchParams } = request.nextUrl;
  const ip = clientIp(request);

  // The health probe answers from the database only — no session refresh, no
  // rate-limit round trip. A monitor should cost one query, not three.
  if (pathname === "/api/health") return NextResponse.next({ request: { headers: requestHeaders } });

  // ---- 1. Rate limiting -------------------------------------------------
  const rule = ruleFor(request.method.toUpperCase(), pathname, searchParams.get("q"));

  if (rule) {
    const verdict = await checkRateLimitEdge(`${rule.name}:${ip}`, rule.limit, rule.window);
    if (!verdict.allowed) return tooManyRequests(rule, verdict.retryAfter);
  }

  // ---- 2. Session refresh + /admin gate ---------------------------------
  let response = NextResponse.next({ request: { headers: requestHeaders } });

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
          response = NextResponse.next({ request: { headers: requestHeaders } });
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

/**
 * One JSON line per request. Deliberately no IP address and no query string:
 * a search term is somebody's intent, and it is not our business to keep it.
 */
export async function middleware(request: NextRequest) {
  const started = Date.now();
  const rid = requestIdFrom(request.headers);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", rid);

  // What the middleware *decided*, never a fake HTTP status: `NextResponse.next()`
  // reports 200 even when the page it forwards to will answer 404 or 500. The real
  // status belongs to the platform's own request log; inventing one here would
  // quietly poison any error rate computed from these lines.
  let decision: "pass" | "redirect" | "throttled" | "error" = "pass";
  let response: NextResponse;
  try {
    response = await handle(request, requestHeaders);
    if (response.status === 429) decision = "throttled";
    else if (response.status >= 300 && response.status < 400) decision = "redirect";
  } catch (error) {
    // Never let middleware take the site down: a broken auth refresh should
    // still serve the page, and the failure must be visible in the logs.
    log.error("middleware.failed", { rid, path: request.nextUrl.pathname, err: String(error) });
    response = NextResponse.next({ request: { headers: requestHeaders } });
    decision = "error";
  }

  response.headers.set("x-request-id", rid);
  log.info("request", {
    rid,
    method: request.method,
    path: request.nextUrl.pathname,
    decision,
    ms: Date.now() - started,
  });

  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and public images.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|catalogue/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js)$).*)",
  ],
};

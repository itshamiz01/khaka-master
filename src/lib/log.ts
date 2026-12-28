/**
 * One log line, one JSON object.
 *
 * Why not `console.log("something happened")`: on Vercel, logs are queryable only
 * if they are structured. A line you can `jq` is a line you can count, filter by
 * route, and set a threshold on — which is what items 27 and 32 are about.
 *
 * Rules this module enforces, so nobody has to remember them at the call site:
 *   • every entry has `ts`, `level`, `event`, and — when inside a request — `rid`
 *   • secrets are redacted by key name, emails are masked, strings are truncated
 *   • the level threshold comes from `LOG_LEVEL`, defaulting to `info` in
 *     production and `debug` elsewhere
 *
 * Deliberately dependency-free and runtime-agnostic: it runs unchanged in the
 * edge middleware, in server actions, and in route handlers.
 */

export type Level = "debug" | "info" | "warn" | "error";

const LEVELS: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

/** Anything whose key looks like one of these is replaced before printing. */
const SECRET_KEY =
  /(pass(word|phrase)?|secret|token|authorization|cookie|session|apikey|api_key|dsn|private_key|service_role)/i;

const MAX_STRING = 400;
const MAX_DEPTH = 4;
const REDACTED = "[redacted]";

function threshold(): number {
  const raw = (process.env.LOG_LEVEL ?? "").toLowerCase();
  if (raw in LEVELS) return LEVELS[raw as Level];
  return process.env.NODE_ENV === "production" ? LEVELS.info : LEVELS.debug;
}

/** `hamid@example.com` → `h***@example.com`. Enough to debug, not enough to harvest. */
export function maskEmail(value: string): string {
  const at = value.indexOf("@");
  if (at < 1) return value;
  return `${value[0]}***${value.slice(at)}`;
}

function scrubString(value: string): string {
  const masked = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? maskEmail(value) : value;
  return masked.length > MAX_STRING ? `${masked.slice(0, MAX_STRING)}…` : masked;
}

/**
 * Deep-copies a value into something safe to print. Never throws — a logger that
 * breaks the request it was describing is worse than no logger.
 */
export function scrub(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return scrubString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "function" || typeof value === "symbol") return "[fn]";

  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubString(value.message),
      // Postgres/PostgREST errors carry the useful bit in `code`.
      code: (value as { code?: string }).code,
    };
  }

  if (depth >= MAX_DEPTH) return "[deep]";

  if (Array.isArray(value)) {
    const out = value.slice(0, 20).map((item) => scrub(item, depth + 1, seen));
    if (value.length > 20) out.push(`[+${value.length - 20} more]`);
    return out;
  }

  if (typeof value === "object") {
    if (seen.has(value as object)) return "[circular]";
    seen.add(value as object);
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEY.test(key) ? REDACTED : scrub(item, depth + 1, seen);
    }
    return out;
  }

  return String(value);
}

/** A short, safe description of a thrown value — used by every catch block. */
export function errInfo(error: unknown): unknown {
  return scrub(error);
}

export function newRequestId(): string {
  try {
    return globalThis.crypto.randomUUID();
  } catch {
    return `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}

/**
 * The correlation id for the current request.
 *
 * Vercel always sets `x-vercel-id`, so a log line can be matched to a deployment
 * and region without us inventing anything. `x-request-id` wins when present so
 * the middleware can hand the same id to the render pass.
 */
export function requestIdFrom(headers: Headers): string {
  return (
    headers.get("x-request-id")?.trim() ||
    headers.get("x-vercel-id")?.trim() ||
    newRequestId()
  );
}

export type Fields = Record<string, unknown>;

/** Writes one JSON line. Returns silently when the level is below the threshold. */
export function logEvent(level: Level, event: string, fields: Fields = {}): void {
  if (LEVELS[level] < threshold()) return;

  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(scrub(fields) as Fields),
  };

  let line: string;
  try {
    line = JSON.stringify(entry);
  } catch {
    line = JSON.stringify({ ts: entry.ts, level, event, note: "unserialisable fields" });
  }

  // error/warn to stderr, the rest to stdout — both are captured by Vercel, and
  // this keeps `npm run dev | grep error` useful locally.
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const log = {
  debug: (event: string, fields?: Fields) => logEvent("debug", event, fields),
  info: (event: string, fields?: Fields) => logEvent("info", event, fields),
  warn: (event: string, fields?: Fields) => logEvent("warn", event, fields),
  error: (event: string, fields?: Fields) => logEvent("error", event, fields),
};

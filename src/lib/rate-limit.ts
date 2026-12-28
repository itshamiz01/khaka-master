import { createClient } from "@/lib/supabase/server";
import { errInfo, log } from "@/lib/log";

export type RateLimitVerdict = { allowed: boolean; retryAfter: number };

/**
 * Rate limit for server actions and server components.
 *
 * Uses the Postgres fixed-window counter (see 0007_rate_limits.sql) so the budget
 * is shared across every serverless instance. Fails **open**: if the database is
 * unreachable we let the request through rather than locking the whole site —
 * availability beats a throttle, and the action's own authorization still applies.
 */
export async function enforceRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitVerdict> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("check_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });

    if (error) throw error;
    const row = (Array.isArray(data) ? data[0] : data) as
      | { allowed: boolean; retry_after: number }
      | undefined;
    if (!row) return { allowed: true, retryAfter: 0 };
    return { allowed: Boolean(row.allowed), retryAfter: Number(row.retry_after) || 0 };
  } catch (error) {
    // Failing open is a decision, not an accident — say so, at warn level,
    // with enough detail to notice the database is in trouble.
    log.warn("rate_limit.skipped", { key: key.split(":")[0], err: errInfo(error) });
    return { allowed: true, retryAfter: 0 };
  }
}

/** Message shown to a throttled customer. One sentence, with the wait spelled out. */
export function rateLimitMessage(retryAfter: number): string {
  const seconds = Math.max(1, Math.ceil(retryAfter));
  const wait =
    seconds >= 120
      ? `${Math.ceil(seconds / 60)} minutes`
      : seconds >= 60
        ? "a minute"
        : `${seconds} seconds`;
  return `Too many attempts. Please try again in ${wait}.`;
}

/**
 * Best-effort client identity. Vercel sets x-real-ip / x-vercel-forwarded-for;
 * the plain x-forwarded-for list is used only as a last resort and we take the
 * *last* hop, which is the one appended by our own infrastructure.
 */
export function clientIpKey(headers: Headers): string {
  const real = headers.get("x-real-ip");
  if (real) return real.trim();

  const vercel = headers.get("x-vercel-forwarded-for");
  if (vercel) return vercel.split(",")[0].trim();

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded.split(",").map((hop) => hop.trim()).filter(Boolean);
    if (hops.length) return hops[hops.length - 1];
  }

  return "unknown";
}

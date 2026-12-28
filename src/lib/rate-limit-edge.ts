/**
 * Edge-safe rate limit check for middleware.
 *
 * Talks to PostgREST directly with the anon key — no supabase-js, no Node APIs —
 * because middleware runs on the edge runtime. Fails open with a short timeout:
 * a throttle must never be the reason the site is down.
 */
export type EdgeVerdict = { allowed: boolean; retryAfter: number };

const TIMEOUT_MS = 900;

export async function checkRateLimitEdge(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<EdgeVerdict> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { allowed: true, retryAfter: 0 };

  try {
    const response = await fetch(`${url}/rest/v1/rpc/check_rate_limit`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        apikey: anon,
        authorization: `Bearer ${anon}`,
      },
      body: JSON.stringify({ p_key: key, p_limit: limit, p_window_seconds: windowSeconds }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) return { allowed: true, retryAfter: 0 };

    const payload = (await response.json()) as
      | { allowed?: boolean; retry_after?: number }
      | { allowed?: boolean; retry_after?: number }[]
      | null;

    const row = Array.isArray(payload) ? payload[0] : payload;
    if (!row) return { allowed: true, retryAfter: 0 };
    return { allowed: Boolean(row.allowed), retryAfter: Number(row.retry_after) || 0 };
  } catch {
    // Offline, timeout, DNS, cold PostgREST — all the same answer: don't block.
    return { allowed: true, retryAfter: 0 };
  }
}

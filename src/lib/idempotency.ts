/**
 * Item 25's application half.
 *
 * The database holds the real guarantee (a unique index on
 * `(customer_id, idempotency_key)`), but two smaller questions belong in code and
 * are worth isolating: is this key well formed, and was that insert error a
 * duplicate rather than a failure?
 *
 * Both are pure, both are tested, and neither can be forgotten at a call site
 * because the only way to use them is to call them.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Returns the key when it is a plausible client uuid, otherwise `null`.
 *
 * A missing key is not an error — an old client, a disabled script, or a form
 * posted without JavaScript should still create a request. It just loses the
 * duplicate protection for that one submission, which is the correct trade.
 */
export function normaliseIdempotencyKey(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!UUID.test(value)) return null;
  return value.toLowerCase();
}

/** Postgres unique-violation. PostgREST passes the SQLSTATE through as `code`. */
export function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return code === "23505";
}

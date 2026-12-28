/**
 * Input validation for server actions.
 *
 * Principle: every value that reaches the database has been parsed into a known
 * shape first. Supabase's query builder already prevents SQL injection; this file
 * prevents the other failure modes — absurd prices, 2 MB "names", half-valid
 * enums, and passwords weaker than the UI claims.
 *
 * Style: throw a ValidationError for the first bad field; the action catches it
 * and returns the message verbatim to the person who typed it.
 */

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const fail = (message: string): never => {
  throw new ValidationError(message);
};

/** Collapse whitespace and strip control characters. */
function normalise(raw: unknown): string {
  return String(raw ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function text(
  raw: unknown,
  label: string,
  options: { max?: number; min?: number; required?: boolean } = {},
): string {
  const { max = 500, min = 0, required = false } = options;
  const value = normalise(raw);

  if (!value) {
    if (required) fail(`${label} is required.`);
    return "";
  }
  if (value.length < min) fail(`${label} is too short.`);
  if (value.length > max) fail(`${label} must be ${max} characters or fewer.`);
  return value;
}

export function email(raw: unknown): string {
  const value = normalise(raw).toLowerCase();
  if (!value) fail("Email is required.");
  if (value.length > 254) fail("That email address is too long.");
  // Deliberately conservative: one @, no spaces, a dot in the domain.
  if (!/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value)) fail("Enter a valid email address.");
  return value;
}

const WEAK_PASSWORDS = [
  "password", "password1", "password123", "12345678", "123456789", "1234567890",
  "qwertyuiop", "iloveyou", "admin123", "welcome123", "letmein123", "khakamaster",
  "khaka12345", "changeme123", "abcd123456",
];

/**
 * Supabase's own minimum is 6 characters and the dashboard setting is not
 * reachable from the API, so the real floor is enforced here, before sign-up.
 */
export function password(raw: unknown): string {
  const value = String(raw ?? "");
  if (value.length < 10) fail("Use at least 10 characters for your password.");
  if (value.length > 128) fail("That password is too long (128 characters maximum).");
  const lower = value.toLowerCase();
  if (WEAK_PASSWORDS.some((weak) => lower.includes(weak))) {
    fail("That password is too easy to guess. Try a short phrase instead.");
  }
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((re) => re.test(value)).length;
  if (classes < 2) fail("Mix letters with numbers or a symbol.");
  return value;
}

/** Indian mobile: 10 digits starting 6–9. `+91` and spacing are stripped. */
export function phone(raw: unknown, options: { required?: boolean } = {}): string {
  const digits = String(raw ?? "").replace(/[^\d]/g, "");
  const local = digits.startsWith("91") && digits.length > 10 ? digits.slice(2) : digits;
  if (!local) {
    if (options.required) fail("Mobile number is required.");
    return "";
  }
  if (!/^[6-9]\d{9}$/.test(local)) fail("Enter a 10-digit Indian mobile number.");
  return local;
}

export function integer(
  raw: unknown,
  label: string,
  options: { min?: number; max?: number; fallback?: number } = {},
): number {
  const { min = 1, max = 10_000, fallback } = options;
  const rawText = String(raw ?? "").trim();
  // "4.5" used to be stripped to "45" — a silent tenfold error on a quantity.
  // Commas stay welcome (they are grouping in "1,200"); a decimal point does not.
  if (/\d\.\d|^\.\d/.test(rawText)) fail(`${label} must be a whole number.`);
  const cleaned = rawText.replace(/[^\d-]/g, "");
  if (!cleaned) {
    if (fallback !== undefined) return fallback;
    return fail(`${label} is required.`) as never;
  }
  const value = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(value)) fail(`${label} must be a number.`);
  if (value < min) fail(`${label} must be at least ${min}.`);
  if (value > max) fail(`${label} must be ${max} or less.`);
  return value;
}

/** Rupees typed by a human → paise stored in an integer (decision D1). */
export function rupeesToPaise(
  raw: unknown,
  label: string,
  options: { maxRupees?: number; required?: boolean } = {},
): number | null {
  const { maxRupees = 10_00_00_000, required = false } = options;
  const cleaned = String(raw ?? "").replace(/[^\d.]/g, "");
  if (!cleaned) {
    if (required) fail(`${label} is required.`);
    return null;
  }
  const rupees = Number.parseFloat(cleaned);
  if (!Number.isFinite(rupees)) fail(`${label} must be a number.`);
  if (rupees < 0) fail(`${label} cannot be negative.`);
  if (rupees > maxRupees) fail(`${label} looks too large — check the amount.`);
  return Math.round(rupees * 100);
}

export function choice<T extends string>(raw: unknown, allowed: readonly T[], label: string): T {
  const value = normalise(raw) as T;
  if (!allowed.includes(value)) fail(`Choose a valid ${label}.`);
  return value;
}

/** Optional ISO date (YYYY-MM-DD) that must not be in the past. */
export function futureDate(raw: unknown, label: string): string | null {
  const value = normalise(raw);
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(`${label} must be a date.`);
  const parsed = new Date(`${value}T23:59:59`);
  if (Number.isNaN(parsed.getTime())) fail(`${label} must be a date.`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (parsed.getTime() < today.getTime()) fail(`${label} cannot be in the past.`);
  return value;
}

export function uuid(raw: unknown, label: string): string {
  const value = normalise(raw);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    fail(`${label} is not valid.`);
  }
  return value;
}

/** Turn a caught error into a customer-safe sentence. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ValidationError) return error.message;
  return fallback;
}

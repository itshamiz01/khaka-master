/**
 * The atelier's public contact details — one place.
 *
 * These used to be copy-pasted into the header, the footer, the home page and
 * every design page, each with its own `|| "910000000000"` fallback. That
 * placeholder then shipped to production, and every WhatsApp link on the site
 * pointed at a number that does not exist — a dead CTA on the one channel this
 * business actually sells through.
 *
 * So the rule is now: no number, no link. A missing or placeholder value hides
 * the button instead of rendering one that goes nowhere.
 */

/** The old default. Never a real number, so it means "not configured". */
const PLACEHOLDER = "910000000000";

function digits(raw: string | undefined | null): string | null {
  const value = String(raw ?? "").replace(/\D/g, "");
  if (value.length < 10 || value === PLACEHOLDER) return null;
  return value;
}

/** WhatsApp number, digits only, international format (e.g. 919068397010). */
export function whatsappNumber(): string | null {
  return digits(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
}

/** The phone to call. Falls back to the WhatsApp number — usually the same SIM. */
export function supportPhone(): string | null {
  return digits(process.env.NEXT_PUBLIC_SUPPORT_PHONE) ?? whatsappNumber();
}

/** `https://wa.me/…`, optionally pre-filled. Null when no number is configured. */
export function whatsappUrl(message?: string): string | null {
  const number = whatsappNumber();
  if (!number) return null;
  return message ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : `https://wa.me/${number}`;
}

/** `tel:+…` for the header and footer. Null when no number is configured. */
export function telUrl(): string | null {
  const number = supportPhone();
  return number ? `tel:+${number}` : null;
}

/** `919068397010` → `+91 90683 97010`, for text that a person reads. */
export function formatPhone(number: string): string {
  const value = number.replace(/\D/g, "");
  if (value.length === 12 && value.startsWith("91")) {
    return `+91 ${value.slice(2, 7)} ${value.slice(7)}`;
  }
  if (value.length === 10) return `+91 ${value.slice(0, 5)} ${value.slice(5)}`;
  return `+${value}`;
}

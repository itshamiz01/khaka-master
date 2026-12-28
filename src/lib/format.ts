/**
 * Money is stored as integer paise everywhere (D1). Never do arithmetic on
 * rupees-as-float; convert only at the point of display.
 */

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function inr(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return "—";
  return inrFormatter.format(Math.round(paise) / 100);
}

export function inrRange(minPaise?: number | null, maxPaise?: number | null): string {
  const min = minPaise ?? 0;
  const max = maxPaise ?? 0;
  if (!min && !max) return "On request";
  if (!max || max === min) return inr(min);
  return `${inr(min)} – ${inr(max)}`;
}

export function leadTime(days: number | null | undefined): string {
  if (!days) return "On request";
  if (days <= 7) return `${days} days`;
  if (days <= 14) return `${days} days`;
  return `${Math.round(days / 7)} weeks`;
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function titleCase(slug: string | null | undefined): string {
  if (!slug) return "—";
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function shortDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(d);
}

export function statusLabel(value: string): string {
  return value
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

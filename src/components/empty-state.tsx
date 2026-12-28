import Link from "next/link";
import type { LucideIcon } from "lucide-react";

/**
 * One empty state shape for every list screen: an icon, a sentence that says what
 * is missing, and at least one thing the person can actually do next.
 *
 * Rule of thumb applied here: if there is genuinely nothing to do (waiting on the
 * other party), the action points at the nearest useful screen rather than being
 * invented — an empty state that ends in a dead end is worse than none.
 */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  secondary,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: { href: string; label: string };
  secondary?: { href: string; label: string };
  compact?: boolean;
}) {
  return (
    <div
      className={`rounded-xl2 border border-dashed border-line bg-pearl/60 text-center ${
        compact ? "px-5 py-10" : "px-6 py-16"
      }`}
    >
      <Icon className="mx-auto h-6 w-6 text-gold-dark" aria-hidden />
      <p className={`mt-3 font-display ${compact ? "text-xl" : "text-2xl"}`}>{title}</p>
      <p className="mx-auto mt-2 max-w-[46ch] text-sm leading-relaxed text-graphite">{body}</p>

      {(action || secondary) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {action && (
            <Link href={action.href} className="btn-primary">
              {action.label}
            </Link>
          )}
          {secondary && (
            <Link href={secondary.href} className="btn-ghost">
              {secondary.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

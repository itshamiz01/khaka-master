import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Server-rendered pagination. No client JS: two links and a count.
 * Every other query parameter is preserved so filters survive a page change.
 */
export function Pager({
  page,
  perPage,
  total,
  pathname,
  searchParams = {},
}: {
  page: number;
  perPage: number;
  total: number;
  pathname: string;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1) return null;

  const hrefFor = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === "page" || value === undefined) continue;
      const flat = Array.isArray(value) ? value[0] : value;
      if (flat) params.set(key, flat);
    }
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const from = (page - 1) * perPage + 1;
  const to = Math.min(total, page * perPage);
  const previous = Math.max(1, page - 1);
  const next = Math.min(pages, page + 1);

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"
    >
      <p className="text-[12px] text-muted">
        Showing <span className="text-ink">{from}</span>–<span className="text-ink">{to}</span> of{" "}
        <span className="text-ink">{total}</span>
        <span className="hidden sm:inline"> · page {page} of {pages}</span>
      </p>

      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={hrefFor(previous)} className="btn-quiet px-3 py-1.5 text-xs" rel="prev">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
            Previous
          </Link>
        ) : (
          <span className="btn-quiet pointer-events-none px-3 py-1.5 text-xs opacity-40">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden />
            Previous
          </span>
        )}

        {page < pages ? (
          <Link href={hrefFor(next)} className="btn-quiet px-3 py-1.5 text-xs" rel="next">
            Next
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        ) : (
          <span className="btn-quiet pointer-events-none px-3 py-1.5 text-xs opacity-40">
            Next
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        )}
      </div>
    </nav>
  );
}

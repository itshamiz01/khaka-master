"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";

const DEBOUNCE_MS = 300;

/**
 * Search box for the catalogue.
 *
 * Typing does not fire a request per keystroke: input is held for 300 ms, then a
 * single navigation is issued. `router.replace` supersedes any in-flight
 * navigation, so a slow response for "peac" can never land after "peacock" and
 * overwrite it — that is the stale-request problem, solved by construction
 * rather than with an AbortController.
 *
 * The form still submits normally (Enter, or JS disabled), so search works
 * without JavaScript at all.
 */
export function DesignSearch({ initialValue }: { initialValue: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(initialValue);
  const [isPending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep the box in step when the URL changes from elsewhere (back button,
  // filter chip clearing the query).
  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const push = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const trimmed = next.trim();
    if (trimmed) params.set("q", trimmed);
    else params.delete("q");
    params.delete("page"); // a new search always starts at page 1
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  };

  const onChange = (next: string) => {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => push(next), DEBOUNCE_MS);
  };

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    setValue("");
    push("");
  };

  return (
    <form
      action="/designs"
      className="relative w-full sm:max-w-sm"
      onSubmit={(event) => {
        event.preventDefault();
        if (timer.current) clearTimeout(timer.current);
        push(value);
      }}
    >
      {Array.from(searchParams.entries()).map(([key, entry]) =>
        key !== "q" && key !== "page" ? (
          <input key={key} type="hidden" name={key} value={entry} />
        ) : null,
      )}

      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden
      />

      <input
        type="search"
        name="q"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search design number, style, occasion…"
        aria-label="Search designs"
        autoComplete="off"
        className="field pl-10 pr-10"
      />

      <span className="absolute right-3 top-1/2 -translate-y-1/2">
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin text-muted" aria-label="Searching" />
        ) : value ? (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="text-muted transition-colors hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </span>

      <span aria-live="polite" className="sr-only">
        {isPending ? "Updating results" : ""}
      </span>
    </form>
  );
}

/**
 * Page arithmetic for every list surface, in one place — so a crafted
 * `?page=99999&perPage=100000` URL cannot ask the database for the whole table.
 *
 * Pulled out of `queries.ts` specifically so it can be unit tested without
 * dragging Next's cache and the Supabase client into the test.
 */

/** Hard ceiling on any page size a caller (or a crafted URL) can ask for. */
export const MAX_PER_PAGE = 100;

export type Window = { page: number; perPage: number; from: number; to: number };

export function clampWindow(page?: number | string, perPage?: number | string): Window {
  const safePage = Math.max(1, Math.trunc(Number(page) || 1));
  const safePerPage = Math.min(MAX_PER_PAGE, Math.max(1, Math.trunc(Number(perPage) || 50)));
  const from = (safePage - 1) * safePerPage;
  return { page: safePage, perPage: safePerPage, from, to: from + safePerPage - 1 };
}

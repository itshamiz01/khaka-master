import { createClient } from "@supabase/supabase-js";
import { supabaseFetch } from "@/lib/fetch-timeout";

/**
 * Anon, cookie-free Supabase client for data that is identical for every visitor
 * (categories, public catalogue rows).
 *
 * Why a separate client: `next/cache`'s unstable_cache cannot read request
 * cookies, and must not — a cached response shared by two visitors would leak
 * one of them into the other. Anything personal keeps using the cookie client.
 *
 * Uses the anon key, so RLS still decides what is readable (D9). Never import
 * this into a client component: it would ship the key to the browser bundle
 * without any of the request-scoped protections.
 */
export function createPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Supabase env vars are missing — cannot build the public client.");
  }

  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: supabaseFetch, headers: { "x-khaka-client": "public-cache" } },
  });

  if (process.env.DEBUG_QUERIES === "1") {
    const from = client.from.bind(client);
    client.from = ((table: string) => {
      console.log(`[query] from ${table} (public)`);
      return from(table as never);
    }) as typeof client.from;
  }

  return client;
}

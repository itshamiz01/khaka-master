import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { AUTH_COOKIE_OPTIONS } from "@/lib/auth-cookies";
import { supabaseFetch } from "@/lib/fetch-timeout";

type CookieBatch = { name: string; value: string; options?: CookieOptions }[];

/**
 * Server-side Supabase client bound to the request cookies.
 * Uses the anon key: every query is subject to RLS (D9).
 */
export async function createClient() {
  const cookieStore = await cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase env vars are missing. Copy .env.example to .env.local and fill it in.",
    );
  }

  const client = createServerClient(url, key, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    // Every query gets a deadline and, for reads, a bounded retry (item 29).
    global: { fetch: supabaseFetch },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieBatch) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, { ...AUTH_COOKIE_OPTIONS, ...options }),
          );
        } catch {
          // Called from a Server Component: safe to ignore, middleware refreshes.
        }
      },
    },
  });

  // Set DEBUG_QUERIES=1 to log every database round trip. Used to prove query
  // counts during performance work; silent (and zero-cost) otherwise.
  if (process.env.DEBUG_QUERIES === "1") {
    const from = client.from.bind(client);
    const rpc = client.rpc.bind(client);
    client.from = ((table: string) => {
      console.log(`[query] from ${table}`);
      return from(table as never);
    }) as typeof client.from;
    client.rpc = ((fn: string, args?: never) => {
      console.log(`[query] rpc ${fn}`);
      return rpc(fn as never, args);
    }) as typeof client.rpc;

    const getUser = client.auth.getUser.bind(client.auth);
    client.auth.getUser = ((...args: never[]) => {
      console.log("[query] auth.getUser");
      return getUser(...(args as []));
    }) as typeof client.auth.getUser;
  }

  return client;
}

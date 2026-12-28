import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieBatch = { name: string; value: string; options?: CookieOptions }[];
import { cookies } from "next/headers";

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

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieBatch) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Called from a Server Component: safe to ignore, middleware refreshes.
        }
      },
    },
  });
}
